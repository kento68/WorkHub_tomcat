package servlet;

import java.io.*;
import java.sql.SQLException;
import java.util.*;

import javax.servlet.*;
import javax.servlet.http.*;

import dao.HubDao;
import dao.CharacterSettings;
import dao.TomcatBond;
import dao.UserDAO;
import model.Application;
import service.*;
import util.*;

/**
 * 一般公開画面と管理画面を振り分ける。DB処理・認証・URL検証は専用クラスへ委譲する。
 * web.xmlの既存Servlet名から直接呼び出し、処理を持たない入口クラスの重複を避ける。
 * 各Servlet定義のURL・添付上限はそのまま使用し、getServletPathで従来どおり振り分ける。
 */
public class BaseServlet extends HttpServlet {
	private static final long serialVersionUID = 1L;
	private final HubDao dao = new HubDao();
	private final dao.UserDAO userDao = new dao.UserDAO();
	// エラー時に保持する通常項目。ファイルとPINはブラウザー・sessionへ保持しない。
	private static final List<String> APP_FORM_FIELDS = List.of("id", "name", "name_ja", "name_reading", "description",
			"category_id", "launch_url", "launch_url_tomcat", "version", "department", "developer", "usage_text",
			"changes", "display_order", "color", "app_kind", "device_target", "maintenance_start", "maintenance_end",
			"maintenance_message");

	/**
	 * parameterのIDを検証し、未入力・範囲外ならDB検索前に拒否する。
	 */
	private long id(HttpServletRequest r) {
		return Input.number(r.getParameter("id"), "ID", 1, Integer.MAX_VALUE);
	}

	/**
	 * ログイン済み管理者に限り非公開アプリの画像表示を許可する。
	 */
	private boolean admin(HttpServletRequest r) {
		return r.getSession().getAttribute("admin") != null;
	}

	/**
	 * request属性を維持してJSPへ渡す。ホームだけはwebapp直下のindex.jspを使用する。
	 */
	private void page(HttpServletRequest r, HttpServletResponse s, String view) throws ServletException, IOException {
		r.setAttribute("page", r.getServletPath());
		r.getRequestDispatcher("home".equals(view) ? "/index.jsp" : "/WEB-INF/view/" + view + ".jsp").forward(r, s);
	}

	/**
	 * コンテキストパスを付け、別名で配置した環境でも正しい画面へ戻す。
	 */
	private void redirect(HttpServletRequest r, HttpServletResponse s, String path) throws IOException {
		s.sendRedirect(r.getContextPath() + path);
	}

	/** 成功通知は実処理の完了後だけ保存し、次の画面で一度だけ表示する。 */
	private void redirectWithNotice(HttpServletRequest r, HttpServletResponse s, String path, String message)
			throws IOException {
		r.getSession().setAttribute("operationNotice", message);
		redirect(r, s, path);
	}

	/**
	 * 初回表示・認証失敗時とも同じ候補を再取得し、選択値を保持する。
	 */
	private void loginPage(HttpServletRequest r, HttpServletResponse s)
			throws SQLException, ServletException, IOException {
		r.setAttribute("loginUserList", userDao.findLoginCandidates());
		page(r, s, "admin/login");
	}

	/**
	 * 公開一覧・検索・詳細、およびログイン済み管理者の編集フォームを表示する。
	 */
	@Override
	protected void doGet(HttpServletRequest r, HttpServletResponse s) throws IOException, ServletException {
		try {
			render(r, s);
		} catch (IllegalArgumentException e) {
			r.setAttribute("error", e.getMessage());
			s.setStatus(400);
			page(r, s, "error");
		} catch (SQLException | IllegalStateException e) {
			failure(r, s, e);
		}
	}

	/**
	 * URLに対応するDAOを呼び、JSPが参照するrequest属性を準備する。
	 */
	private void render(HttpServletRequest r, HttpServletResponse s)
			throws SQLException, IOException, ServletException {
		String path = r.getServletPath();
		if (path.equals("/tomcat-play")) {
            String mode;
            try { mode = CharacterSettings.load(); }
            catch (SQLException | RuntimeException e) { redirect(r, s, "/home"); return; }
            if (!"cat".equals(mode) && !"both".equals(mode)) { redirect(r, s, "/home"); return; }
            if (!(r.getSession().getAttribute("tomcatUser") instanceof UserDAO.Identity player) || !TomcatBond.active(player.id())) { r.getSession().removeAttribute("tomcatUser"); redirect(r, s, "/tomcat-login"); return; }
            page(r, s, "tomcat-play");
            return;
        }
        if (path.equals("/guide")) {
			page(r, s, "guide");
			return;
		}
		if (path.equals("/image")) {
			byte[] data = dao.image(id(r), admin(r));
			if (data == null) {
				s.sendError(404);
				return;
			}
			s.setContentType("image/png");
			s.setContentLength(data.length);
			s.getOutputStream().write(data);
			return;
		}
		if (path.equals("/shortcut")) {
			Map<String, Object> app = dao.app(id(r), false);
			if (app == null) {
				s.sendError(404);
				return;
			}
			if (View.yes(app.get("maintenance_active"))) {
				r.setAttribute("app", app);
				s.setStatus(503);
				page(r, s, "maintenance");
				return;
			}
			String url = UrlPolicy.resolve(View.launchUrl(app, r.getContextPath()));
			byte[] image = app.get("icon_id") == null ? null
					: dao.image(((Number) app.get("icon_id")).longValue(), false);
			// ZIPはブラウザーで組み立て、相対URLを現在の接続先で補完する。
			// アイコンは公開アプリに紐づく登録画像だけを使い、任意ファイルを読み込まない。
			String key = "app-" + app.get("id") + (r.getContextPath().endsWith("_tomcat") ? "-tomcat" : "-normal");
			s.setContentType("application/json; charset=UTF-8");
			s.getWriter().write("{\"name\":" + UpdateNotice.json(View.title(app))
					+ ",\"key\":" + UpdateNotice.json(key) + ",\"url\":" + UpdateNotice.json(url)
					+ ",\"icon\":" + UpdateNotice.json(Base64.getEncoder().encodeToString(DesktopShortcut.icon(image)))
					+ ",\"installer\":" + UpdateNotice.json(DesktopShortcut.installer()) + "}");
			return;
		}
		if (path.equals("/launch") || path.equals("/admin/logout") || path.equals("/admin/connection-check")) {
			s.sendError(405);
			return;
		}
		if (path.equals("/admin/login")) {
			loginPage(r, s);
			return;
		}
		if (path.equals("/admin/characters")) {
			page(r, s, "admin/characters");
			return;
		}
        if (path.equals("/admin/deployment")) {
            r.setAttribute("deployment", service.DeploymentStatus.inspect());
            page(r, s, "admin/deployment");
            return;
        }
		if (path.equals("/admin/dashboard")) {
			r.setAttribute("stats", dao.stats());
			page(r, s, "admin/dashboard");
			return;
		}
		if (path.equals("/admin/categories")) {
			r.setAttribute("categories", dao.categories());
			page(r, s, "admin/categories");
			return;
		}
		if (path.equals("/admin/announcements") || path.equals("/announcements")) {
			if (path.equals("/announcements")) {
				try {
					AppUpdateService.check(getServletContext());
				} catch (SQLException | RuntimeException e) {
					// footer監視の失敗があっても、保存済みのお知らせは引き続き表示する。
					getServletContext().log("WorkHub：footer更新確認を完了できませんでした。", e);
				}
			}
			r.setAttribute("announcements", dao.announcements(path.startsWith("/admin/")));
			page(r, s, path.startsWith("/admin/") ? "admin/announcements" : "announcements");
			return;
		}
		if (path.equals("/admin/app-edit")) {
			Map<String, Object> app = new LinkedHashMap<>();
			if (r.getParameter("id") != null && !r.getParameter("id").equals("0")) {
				long appId = id(r);
				app = dao.app(appId, true);
				if (app == null) {
					s.sendError(404);
					return;
				}
				r.setAttribute("images", dao.images(appId));
			}
			if ("POST".equals(r.getMethod())) {
				// エラー時に入力値を保持する。ファイル選択のみブラウザの制約により再選択が必要。
				app = new LinkedHashMap<>(app);
				for (String key : APP_FORM_FIELDS)
					app.put(key, r.getParameter(key));
				app.put("published", "1".equals(r.getParameter("published")));
				app.put("maintenance_enabled", "1".equals(r.getParameter("maintenance_enabled")));
			}
			r.setAttribute("app", app);
			r.setAttribute("categories", dao.categories());
			page(r, s, "admin/app-edit");
			return;
		}
		if (path.equals("/app")) {
			long appId = id(r);
			Map<String, Object> app = dao.app(appId, false);
			if (app == null) {
				s.sendError(404);
				return;
			}
			// 同じIDを画像・履歴へ引き継ぎ、parameterの解析・検証を繰り返さない。
			r.setAttribute("app", app);
			r.setAttribute("images", dao.images(appId));
			r.setAttribute("versions", dao.versions(appId));
			page(r, s, "app-detail");
			return;
		}
		String q = Input.freeText(r.getParameter("q"), "検索条件", 100, false);
		long category = r.getParameter("category") == null || r.getParameter("category").isBlank() ? 0
				: Input.number(r.getParameter("category"), "カテゴリ", 0, Integer.MAX_VALUE);
		String sort = Optional.ofNullable(r.getParameter("sort")).orElse("name");
		// 旧「おすすめ順」のブックマークも、新しい標準の名称順として扱う。
		if ("order".equals(sort) || !Set.of("name", "manual", "updated").contains(sort)) {
			sort = "name";
		}
		// 作業目的は固定候補で検証し、公開一覧だけに適用する。SQLや起動URLへ直接連結しない。
		String taskId = path.equals("/home") || path.equals("/apps")
				? Input.text(r.getParameter("task"), "作業目的", 30, false)
				: "";
		var task = model.WorkTasks.find(taskId);
		r.setAttribute("workTask", task);
		r.setAttribute("task", taskId);
		r.setAttribute("q", q);
		r.setAttribute("category", category);
		r.setAttribute("sort", sort);
		// 固定候補をDAOでも再検証する。一般画面では非公開指定を受け付けない。
		String device = Optional.ofNullable(r.getParameter("device")).orElse("all");
		String publication = path.equals("/admin/apps")
				? Optional.ofNullable(r.getParameter("publication")).orElse("all") : "all";
		r.setAttribute("device", device);
		r.setAttribute("publication", publication);
		var apps = dao.apps(path.equals("/admin/apps"), q, category, sort, device, publication);
		r.setAttribute("apps", model.WorkTasks.filter(apps, task));
		if (path.equals("/home")) {
			// 検索中でも最近の公開アプリを表示する。絞り込みなしなら取得済み一覧を再利用する。
			var allPublicApps = q.isEmpty() && category == 0 ? apps : dao.apps(false, "", 0, "name");
			r.setAttribute("recentApps", allPublicApps);
			r.setAttribute("taskMenuApps", allPublicApps);
		}
		r.setAttribute("categories", dao.categories());
		page(r, s, path.equals("/admin/apps") ? "admin/app-list"
				: path.equals("/favorites") ? "favorites" : path.equals("/home") ? "home" : "apps");
	}

	/**
	 * CSRF検証済みPOSTのみ更新する。成功後はリダイレクトして再送信を防ぐ。
	 */
	@Override
	protected void doPost(HttpServletRequest r, HttpServletResponse s) throws IOException, ServletException {
		String path = r.getServletPath();
		try {
			switch (path) {
			case "/admin/characters" -> {
				try {
					CharacterSettings.save(r.getParameter("character_mode"));
					redirectWithNotice(r, s, "/admin/characters", "キャラクター設定を保存しました。");
				} catch (SQLException e) {
					getServletContext().log("WorkHub: character settings save failed", e);
					s.setStatus(503);
					r.setAttribute("error", "キャラクター設定を保存できませんでした。DB接続と更新権限を確認してください。");
					page(r, s, "admin/characters");
				}
			}
			case "/admin/connection-check" -> {
				// 管理者認証・CSRF検証後の読み取り専用処理。入力URLは既存の許可先ポリシーで再検証する。
				s.setContentType("application/json; charset=UTF-8");
				try {
					String report = ConnectionCheck.report(r.getParameter("launch_url"),
							r.getParameter("launch_url_tomcat"));
					s.getWriter().write("{\"message\":" + UpdateNotice.json(report) + "}");
				} catch (IllegalArgumentException e) {
					s.setStatus(400);
					s.getWriter().write("{\"message\":" + UpdateNotice.json(e.getMessage()) + "}");
				}
			}
			case "/admin/login" -> {
				String user = Input.text(r.getParameter("username"), "ユーザー", 100, true);
				// userMasterのPINをAuthServiceで正規化・検証する。
				UserDAO.Identity identity = AuthService.loginIdentity(user, r.getParameter("password"), r.getRemoteAddr(), true);
				if (identity == null) {
					s.setStatus(401);
					r.setAttribute("error", "ユーザーまたはPINが正しくないか、有効な管理者ではありません。試行制限時は15分後にお試しください。");
					loginPage(r, s);
					return;
				}
				r.changeSessionId();
				r.getSession().setAttribute("admin", identity.name());
                r.getSession().setAttribute("tomcatUser", identity);
				r.getSession().removeAttribute("csrf");
				redirectWithNotice(r, s, "/admin/dashboard", "ログインしました。");
			}
			case "/admin/logout" -> {
				r.getSession().invalidate();
				redirectWithNotice(r, s, "/home", "ログアウトしました。");
			}
			case "/launch" -> {
				long appId = id(r);
				Map<String, Object> app = dao.app(appId, false);
				if (app == null) {
					s.sendError(404);
					return;
				}
				// URL検証に成功した操作だけを集計し、対象アプリへ遷移する。
				if (View.yes(app.get("maintenance_active"))) {
					r.setAttribute("app", app);
					s.setStatus(503);
					page(r, s, "maintenance");
					return;
				}
				String target = UrlPolicy.resolve(View.launchUrl(app, r.getContextPath()));
				dao.log(appId);
				// URL検証と起動記録が成功してから、同じオリジンの中継画面でブラウザー履歴を更新する。
				r.setAttribute("launchAppId", appId);
				r.setAttribute("launchTarget", target);
				page(r, s, "launch");
			}
			case "/admin/app-edit" -> {
				Application app = Application.from(r);
				ConnectionCheck.requirePublish(app.isPublished(), app.getLaunchUrl(), app.getLaunchUrlTomcat(),
						app.getId() == 0 ? null : dao.app(app.getId(), true));
				byte[] icon = Images.read(r.getPart("icon"));
				List<byte[]> screenshots = new ArrayList<>();
				for (Part p : r.getParts())
					if (p.getName().equals("screenshots") && p.getSize() > 0)
						screenshots.add(Images.read(p));
				List<Long> removed = new ArrayList<>();
				String[] ids = r.getParameterValues("remove_image");
				if (ids != null)
					for (String value : ids)
						removed.add(Input.number(value, "画像ID", 1, Integer.MAX_VALUE));
				dao.save(app, icon, screenshots, removed);
				redirectWithNotice(r, s, "/admin/apps", "アプリ情報を保存しました。");
			}
			case "/admin/apps" -> {
				if ("delete".equals(r.getParameter("op")))
					dao.deleteApp(id(r));
				else if ("publish".equals(r.getParameter("op"))) {
					String published = r.getParameter("published");
					if (!"0".equals(published) && !"1".equals(published))
						throw new IllegalArgumentException("公開状態を選択してください。");
					var target = dao.app(id(r), true);
					if (target == null)
						throw new IllegalArgumentException("アプリが見つかりません。");
					ConnectionCheck.requirePublish("1".equals(published), View.s(target, "launch_url"),
							View.s(target, "launch_url_tomcat"), target);
					dao.publish(id(r), "1".equals(published));
				} else
					throw new IllegalArgumentException("操作が不正です。");
				redirectWithNotice(r, s, "/admin/apps", "delete".equals(r.getParameter("op")) ? "アプリを削除しました。"
						: "1".equals(r.getParameter("published")) ? "アプリを公開しました。" : "アプリを非公開にしました。");
			}
			case "/admin/categories" -> {
				boolean delete = "delete".equals(r.getParameter("op"));
				dao.category(Input.number(r.getParameter("id"), "ID", 0, Integer.MAX_VALUE),
						delete ? "" : Input.freeText(r.getParameter("name"), "カテゴリ名", 50, true),
						delete ? 0 : (int) Input.number(r.getParameter("display_order"), "表示順", 0, 99999), delete);
				redirectWithNotice(r, s, "/admin/categories", delete ? "カテゴリを削除しました。" : "カテゴリを保存しました。");
			}
			case "/admin/announcements" -> {
				boolean delete = "delete".equals(r.getParameter("op"));
				dao.announcement(Input.number(r.getParameter("id"), "ID", 0, Integer.MAX_VALUE),
						delete ? "" : Input.freeText(r.getParameter("title"), "タイトル", 150, true),
						delete ? "" : Input.multiline(r.getParameter("body"), "本文", 3000),
						delete ? "" : Input.date(r.getParameter("publish_date")),
						"1".equals(r.getParameter("published")), delete);
				redirectWithNotice(r, s, "/admin/announcements", delete ? "お知らせを削除しました。" : "お知らせを保存しました。");
			}
			default -> s.sendError(405);
			}
		} catch (IllegalArgumentException e) {
			s.setStatus(400);
			r.setAttribute("error", e.getMessage() + (path.equals("/admin/app-edit") ? " 画像は再選択してください。" : ""));
            // 起動URLの検証エラーを405に置き換えず、元の理由を400画面へ渡す。
            if ("/launch".equals(path)) {
                page(r, s, "error");
                return;
            }
			redisplay(r, s);
		} catch (java.sql.SQLIntegrityConstraintViolationException e) {
			s.setStatus(409);
			r.setAttribute("error", "同じ名称が登録済み、または使用中のカテゴリです。内容を確認してください。");
			redisplay(r, s);
		} catch (SQLException | IllegalStateException e) {
			failure(r, s, e);
		}
	}

	/**
	 * 不正なID等で再表示も失敗した場合は、二重例外にせず入力エラー画面へ戻す。
	 */
	private void redisplay(HttpServletRequest r, HttpServletResponse s) throws IOException, ServletException {
		try {
			render(r, s);
		} catch (IllegalArgumentException e) {
			page(r, s, "error");
		} catch (SQLException | IllegalStateException e) {
			failure(r, s, e);
		}
	}

	/**
	 * 接続失敗の詳細はログへ保存し、接続情報を利用者の画面へ露出させない。
	 */
	private void failure(HttpServletRequest r, HttpServletResponse s, Exception e)
			throws IOException, ServletException {
		getServletContext().log("WorkHubの処理に失敗しました", e);
		s.setStatus(503);
		r.setAttribute("error", "現在処理を完了できません。管理者に接続設定・サーバーログの確認を依頼してください。");
		page(r, s, "error");
	}
}
