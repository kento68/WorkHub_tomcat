package service;

import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.locks.ReentrantLock;
import java.util.regex.Pattern;

import javax.servlet.ServletContext;

import dao.AppUpdateDao;
import dao.HubDao;
import util.Config;
import util.View;

/** 同じサーバーの公開アプリのfooterを確認する。外部URLへの通信や起動時のDB接続は行わない。 */
public final class AppUpdateService {
	private static final ReentrantLock LOCK = new ReentrantLock();
	private static volatile long nextCheck;
	private static final Pattern VERSION = Pattern
			.compile("(?i)\\bver(?:sion)?\\s*[.:：]?\\s*([0-9]+(?:\\.[0-9A-Za-z_-]+){1,4})");
	private static final List<String> FOOTERS = List.of("src/main/webapp/footer.jsp", "src/main/webapp/foot.jsp",
			"src/main/webapp/WEB-INF/view/footer.jsp", "WebContent/footer.jsp", "footer.jsp", "foot.jsp",
			"WEB-INF/view/footer.jsp");

	private AppUpdateService() {
	}

	/** ブラウザーからの定期確認を最大1分に1回へまとめ、同時アクセスによる走査の重複を防ぐ。 */
	public static void check(ServletContext context) throws SQLException {
		if (nextCheck != 0 && System.nanoTime() - nextCheck < 0 || !LOCK.tryLock())
			return;
		try {
			if (nextCheck != 0 && System.nanoTime() - nextCheck < 0)
				return;
			nextCheck = System.nanoTime() + java.util.concurrent.TimeUnit.MINUTES.toNanos(1);
			List<Path> roots = new ArrayList<>();
			String configured = Config.get("HUB_PROJECT_ROOT", "");
			if (configured.isBlank())
				configured = context.getInitParameter("workhub.projectRoot");
			if (configured != null && !configured.isBlank())
				roots.add(Path.of(configured.trim()).toAbsolutePath().normalize());
			String real = context.getRealPath("/");
			if (real != null) {
				Path parent = Path.of(real).toAbsolutePath().normalize().getParent();
				if (parent != null && !roots.contains(parent))
					roots.add(parent);
			}
			AppUpdateDao updates = new AppUpdateDao();
			for (var app : new HubDao().apps(false, "", 0, "name")) {
				// 起動URLから単一のコンテキスト名だけを取り出す。任意のパスや別サーバーは読み取らない。
				String target = View.launchUrl(app, context.getContextPath());
				String project = projectName(target);
				if (project == null)
					continue;
				try {
					String version = findVersion(roots, project);
					if (version != null)
						updates.observe(((Number) app.get("id")).longValue(),
								project.endsWith("_tomcat") ? "tomcat" : "normal", version);
				} catch (IOException e) {
					// 1アプリの読み取り失敗で、ほかのアプリのお知らせ取得を停止しない。
					context.log("WorkHub：アプリのfooterを確認できませんでした。ID=" + app.get("id"), e);
				}
			}
		} finally {
			LOCK.unlock();
		}
	}

	/** 相対URLだけを対象にする。%符号化・..・スラッシュの混入をコンテキスト名として受け付けない。 */
	private static String projectName(String target) {
		try {
			URI uri = URI.create(target);
			if (uri.isAbsolute() || uri.getRawAuthority() != null || !target.startsWith("/"))
				return null;
			String[] parts = uri.getRawPath().split("/");
			return parts.length > 1 && parts[1].matches("[A-Za-z0-9_-]{1,100}") ? parts[1] : null;
		} catch (IllegalArgumentException e) {
			return null;
		}
	}

	/** 明示したfooter候補だけを読む。プロジェクト全体の再帰走査・バックアップの誤検知を避ける。 */
	private static String findVersion(List<Path> roots, String project) throws IOException {
		for (Path root : roots) {
			if (!Files.isDirectory(root))
				continue;
			Path realRoot = root.toRealPath();
			for (String relative : FOOTERS) {
				Path file = realRoot.resolve(project).resolve(relative).normalize();
				if (!file.startsWith(realRoot) || !Files.isRegularFile(file))
					continue;
				if (!file.toRealPath().startsWith(realRoot) || Files.size(file) > 65536)
					continue;
				String text = Files.readString(file, StandardCharsets.UTF_8).replaceAll("(?s)<%--.*?--%>", "")
						.replaceAll("(?s)<[^>]*>", " ");
				var matcher = VERSION.matcher(text);
				if (matcher.find() && matcher.group(1).length() <= 30)
					return matcher.group(1);
			}
		}
		return null;
	}
}
