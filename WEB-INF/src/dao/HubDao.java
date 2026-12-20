package dao;

import java.sql.*;
import java.util.*;

import model.Application;

/**
 * アプリ、カテゴリ、更新履歴、お知らせ、画像、起動履歴の永続化を担当する。
 */
public final class HubDao {
	private static final String APP_SELECT = "SELECT a.*, c.name category_name, m.maintenance_enabled,m.maintenance_start,m.maintenance_end,m.maintenance_message, "
			+ "CASE WHEN m.maintenance_enabled=1 AND (m.maintenance_start IS NULL OR m.maintenance_start<=CURRENT_TIMESTAMP) "
			+ "AND (m.maintenance_end IS NULL OR m.maintenance_end>CURRENT_TIMESTAMP) THEN 1 ELSE 0 END maintenance_active, "
			+ "(SELECT MIN(i.id) FROM application_images i " + "WHERE i.application_id=a.id AND i.kind='icon') icon_id "
			+ "FROM applications a JOIN categories c ON c.id=a.category_id LEFT JOIN application_maintenance m ON m.application_id=a.id ";

	// 英字で始まる題名を先にし、日本語は登録された読みで並べる。未登録は表示名へ戻す。
	private static final String SORT_READING = "COALESCE(NULLIF(a.name_reading,''),NULLIF(a.name_ja,''),a.name)";
	private static final String NAME_ORDER = "ORDER BY CASE WHEN " + SORT_READING
			+ " REGEXP '^[A-Za-z]' THEN 0 ELSE 1 END," + SORT_READING + " COLLATE utf8mb4_unicode_ci,a.id";

	/**
	 * 公開状態・部分一致・カテゴリのAND条件で一覧を取得する。カテゴリ0は指定なし。
	 */
	public List<Map<String, Object>> apps(boolean admin, String search, long category, String sort)
			throws SQLException {
		return apps(admin, search, category, sort, "all", "all");
	}

	/** 対象端末・公開状態を固定コードで検証し、検索条件をANDで追加する。一般画面では公開のみ。 */
	public List<Map<String, Object>> apps(boolean admin, String search, long category, String sort, String device,
			String publication) throws SQLException {
		if (!model.Application.DEVICES.contains(device) || !Set.of("all", "published", "unpublished").contains(publication))
			throw new IllegalArgumentException("検索条件を選択してください。");
		StringBuilder sql = new StringBuilder(APP_SELECT + "WHERE 1=1 ");
		List<Object> args = new ArrayList<>();
		if (!admin)
			sql.append("AND a.published=1 ");
		else if (!"all".equals(publication)) {
			sql.append("AND a.published=? ");
			args.add("published".equals(publication));
		}
		if (!"all".equals(device)) {
			sql.append("AND (a.device_target='all' OR a.device_target=?) ");
			args.add(device);
		}
		// 空欄検索は条件なし。%と_を文字として扱う部分一致検索を日本語名・footer名・説明・カテゴリの4項目に適用する。
		if (!search.isEmpty()) {
			sql.append(
					"AND (a.name LIKE ? ESCAPE '!' OR a.name_ja LIKE ? ESCAPE '!' OR a.description LIKE ? ESCAPE '!' OR c.name LIKE ? ESCAPE '!') ");
			String like = "%" + search.replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
			args.add(like);
			args.add(like);
			args.add(like);
			args.add(like);
		}
		if (category > 0) {
			sql.append("AND a.category_id=? ");
			args.add(category);
		}
		// ORDER BYは固定候補から選び、パラメータをSQLへ直接連結しない。
		sql.append(switch (sort) {
		case "manual" -> "ORDER BY a.display_order,a.id";
		case "updated" -> "ORDER BY a.updated_at DESC,a.id";
		default -> NAME_ORDER;
		});
		try (Connection c = Database.open()) {
			return Database.query(c, sql.toString(), args.toArray());
		}
	}

	/**
	 * IDの完全一致で取得し、該当なしはnullを返す。一般画面では非公開を除外する。
	 */
	public Map<String, Object> app(long id, boolean admin) throws SQLException {
		try (Connection c = Database.open()) {
			var rows = Database.query(c, APP_SELECT + "WHERE a.id=?" + (admin ? "" : " AND a.published=1"), id);
			return rows.isEmpty() ? null : rows.get(0);
		}
	}

	/**
	 * カテゴリを表示順・ID順に取得し、検索欄と登録フォームで共用する。
	 */
	public List<Map<String, Object>> categories() throws SQLException {
		try (Connection c = Database.open()) {
			return Database.query(c, "SELECT * FROM categories ORDER BY display_order,id");
		}
	}

	/**
	 * 一般画面では公開済みかつ公開日が当日以前のお知らせだけ取得する。
	 */
	public List<Map<String, Object>> announcements(boolean admin) throws SQLException {
		try (Connection c = Database.open()) {
			return Database.query(c,
					"SELECT n.* FROM announcements n LEFT JOIN applications a ON a.id=n.application_id " + (admin ? ""
							: "WHERE n.published=1 AND n.publish_date<=CURRENT_DATE AND (n.application_id IS NULL OR a.published=1) ")
							+ "ORDER BY n.publish_date DESC,n.id DESC");
		}
	}

	/**
	 * 指定アプリの更新履歴を新しい登録順で取得する。
	 */
	public List<Map<String, Object>> versions(long id) throws SQLException {
		try (Connection c = Database.open()) {
			return Database.query(c, "SELECT * FROM app_versions WHERE application_id=? ORDER BY id DESC", id);
		}
	}

	/**
	 * 指定アプリの画像IDと種別を取得し、画像本体は個別リクエストで取得する。
	 */
	public List<Map<String, Object>> images(long id) throws SQLException {
		try (Connection c = Database.open()) {
			return Database.query(c, "SELECT id,kind FROM application_images WHERE application_id=? ORDER BY id", id);
		}
	}

	/**
	 * 画像の所有アプリの公開状態も検証し、該当なしはnullを返す。
	 */
	public byte[] image(long id, boolean admin) throws SQLException {
		try (Connection c = Database.open()) {
			var rows = Database.query(c,
					"SELECT i.content FROM application_images i JOIN applications a ON a.id=i.application_id WHERE i.id=?"
							+ (admin ? "" : " AND a.published=1"),
					id);
			return rows.isEmpty() ? null : (byte[]) rows.get(0).get("content");
		}
	}

	/**
	 * 本体、履歴、画像を同一トランザクションで保存し、途中失敗時には全体を戻す。
	 */
	public long save(Application a, byte[] icon, List<byte[]> screenshots, List<Long> removed) throws SQLException {
		try (Connection c = Database.open()) {
			c.setAutoCommit(false);
			try {
				// ① 更新対象をロックしてから本体・履歴・画像を順に保存する。
				long id = a.getId();
				String oldVersion = "";
				if (id > 0) {
					var rows = Database.query(c, "SELECT version FROM applications WHERE id=? FOR UPDATE", id);
					if (rows.isEmpty())
						throw new IllegalArgumentException("アプリが見つかりません。");
					oldVersion = rows.get(0).get("version").toString();
				}
				// ② 新規登録だけ採番IDを受け取り、更新時は既存IDを維持する。
				Object[] data = { a.getName(), a.getNameJa(), a.getNameReading(), a.getDescription(), a.getCategoryId(),
						a.getLaunchUrl(), a.getLaunchUrlTomcat(), a.getVersion(), a.getDepartment(), a.getDeveloper(),
						a.getUsageText(), a.getDisplayOrder(), a.isPublished(), a.getColor(), a.getAppKind(), a.getDeviceTarget() };
				if (id == 0)
					id = Database.update(c,
							"INSERT INTO applications(name,name_ja,name_reading,description,category_id,launch_url,launch_url_tomcat,version,department,"
									+ "developer,usage_text,display_order,published,color,app_kind,device_target) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
							data);
				else {
					List<Object> values = new ArrayList<>(Arrays.asList(data));
					values.add(id);
					Database.execute(c,
							"UPDATE applications SET name=?,name_ja=?,name_reading=?,description=?,category_id=?,launch_url=?,launch_url_tomcat=?,version=?,"
									+ "department=?,developer=?,usage_text=?,display_order=?,published=?,color=?,app_kind=?,device_target=?,"
									+ "updated_at=CURRENT_TIMESTAMP WHERE id=?",
							values.toArray());
				}
				// ③ バージョン変更または更新内容がある場合だけ履歴を追加する。
				if (!oldVersion.equals(a.getVersion()) || !a.getChanges().isEmpty())
					Database.execute(c, "INSERT INTO app_versions(application_id,version,changes) VALUES(?,?,?)", id,
							a.getVersion(), a.getChanges().isEmpty() ? "初回登録・バージョン更新" : a.getChanges());
				// 公開アプリの版数・更新内容が変わった場合だけ、自動お知らせも同時に確定する。
				if (a.isPublished() && (!oldVersion.equals(a.getVersion()) || !a.getChanges().isEmpty())) {
					String key = service.UpdateNotice.digest(id + ":version:" + a.getVersion()
							+ (oldVersion.equals(a.getVersion()) ? ":changes:" + a.getChanges() : ""));
					AppUpdateDao.publish(c, id, a.getNameJa().isBlank() ? a.getName() : a.getNameJa(), oldVersion,
							a.getVersion(), a.getChanges(), key);
					// footerの検知基準は維持する。未変更の古いfooterで手動登録版数を戻さないため。
				}
				// ④ 自分のアプリに属する画像だけを削除し、新しい画像へ差し替える。
				for (long imageId : removed)
					Database.execute(c, "DELETE FROM application_images WHERE id=? AND application_id=?", imageId, id);
				if (icon != null) {
					Database.execute(c, "DELETE FROM application_images WHERE application_id=? AND kind='icon'", id);
					putImage(c, id, "icon", icon);
				}
				// 追加がなければ枚数上限は変わらないため、COUNT検索を省略する。
				if (!screenshots.isEmpty()) {
					long count = ((Number) Database.query(c,
							"SELECT COUNT(*) n FROM application_images WHERE application_id=? AND kind='screenshot'",
							id).get(0).get("n")).longValue();
					if (count + screenshots.size() > 6) {
						throw new IllegalArgumentException("スクリーンショットは最大6枚です。");
					}
					for (byte[] bytes : screenshots) {
						putImage(c, id, "screenshot", bytes);
					}
				}
				// 停止予定も同じトランザクションで保存し、本体だけ更新される状態を防ぐ。
				var maintenance = a.getMaintenance();
				Database.execute(c,
						"INSERT INTO application_maintenance(application_id,maintenance_enabled,maintenance_start,maintenance_end,maintenance_message) VALUES(?,?,?,?,?) "
								+ "ON DUPLICATE KEY UPDATE maintenance_enabled=VALUES(maintenance_enabled),maintenance_start=VALUES(maintenance_start),maintenance_end=VALUES(maintenance_end),maintenance_message=VALUES(maintenance_message)",
						id, maintenance.enabled(), maintenance.start(), maintenance.end(), maintenance.message());
				// 全項目の検証・保存が終わってから確定し、途中のデータを公開しない。
				c.commit();
				return id;
			} catch (SQLException | RuntimeException e) {
				// ロールバック自体が失敗しても、元の保存失敗を原因として残す。
				rollback(c, e);
				throw e;
			}
		}
	}

	/**
	 * トランザクションを戻す。後続の復旧失敗はsuppressed例外としてログへ引き継ぐ。
	 */
	private void rollback(Connection c, Exception original) {
		try {
			c.rollback();
		} catch (SQLException rollbackError) {
			original.addSuppressed(rollbackError);
		}
	}

	/**
	 * 呼び出し元のトランザクション内で検証済みPNGを保存する。
	 */
	private void putImage(Connection c, long id, String kind, byte[] data) throws SQLException {
		Database.execute(c, "INSERT INTO application_images(application_id,kind,content) VALUES(?,?,?)", id, kind,
				data);
	}

	/**
	 * 指定IDだけを削除する。関連画像・履歴はDBの外部キー設定で削除する。
	 */
	public void deleteApp(long id) throws SQLException {
		try (Connection c = Database.open()) {
			Database.changeOne(c, "DELETE FROM applications WHERE id=?", id);
		}
	}

	/**
	 * 指定IDの公開状態と更新日時だけを更新する。
	 */
	public void publish(long id, boolean published) throws SQLException {
		// 検証と更新で同じ接続・行ロックを使い、接続取得の重複と検証後のURL変更を防ぐ。
		try (Connection c = Database.open()) {
			c.setAutoCommit(false);
			try {
				var rows = Database.query(c,
						"SELECT launch_url,launch_url_tomcat FROM applications WHERE id=? FOR UPDATE", id);
				if (rows.isEmpty()) {
					throw new IllegalArgumentException("アプリが見つかりません。");
				}
				// 公開停止はURL設定に問題があっても実行できるようにする。
				if (published) {
					for (String field : List.of("launch_url", "launch_url_tomcat")) {
						String target = util.View.s(rows.get(0), field);
						if (!target.isBlank())
							service.UrlPolicy.resolve(target);
					}
				}
				Database.changeOne(c, "UPDATE applications SET published=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",
						published, id);
				c.commit();
			} catch (SQLException | RuntimeException e) {
				rollback(c, e);
				throw e;
			}
		}
	}

	/**
	 * カテゴリIDが0なら追加、それ以外は更新。削除時は外部キーで使用中の削除を防ぐ。
	 */
	public void category(long id, String name, int order, boolean delete) throws SQLException {
		try (Connection c = Database.open()) {
			if (delete)
				Database.changeOne(c, "DELETE FROM categories WHERE id=?", id);
			else if (id == 0)
				Database.execute(c, "INSERT INTO categories(name,display_order) VALUES(?,?)", name, order);
			else
				Database.changeOne(c, "UPDATE categories SET name=?,display_order=? WHERE id=?", name, order, id);
		}
	}

	/**
	 * IDが0なら追加、それ以外は更新・削除する。公開日はServletで検証済み。
	 */
	public void announcement(long id, String title, String body, String date, boolean published, boolean delete)
			throws SQLException {
		try (Connection c = Database.open()) {
			if (delete)
				Database.changeOne(c, "DELETE FROM announcements WHERE id=?", id);
			else if (id == 0)
				Database.execute(c, "INSERT INTO announcements(title,body,publish_date,published) VALUES(?,?,?,?)",
						title, body, date, published);
			else
				Database.changeOne(c, "UPDATE announcements SET title=?,body=?,publish_date=?,published=? WHERE id=?",
						title, body, date, published, id);
		}
	}

	/**
	 * 公開アプリのみ起動を記録する。利用者の氏名・IPアドレスは保存しない。
	 */
	public void log(long id) throws SQLException {
		try (Connection c = Database.open()) {
			Database.execute(c,
					"INSERT INTO launch_logs(application_id) SELECT id FROM applications WHERE id=? AND published=1",
					id);
		}
	}

	/**
	 * 起動履歴がないアプリも含め、累計・本日件数・最終起動日時を集計する。
	 */
	public List<Map<String, Object>> stats() throws SQLException {
		try (Connection c = Database.open()) {
			return Database.query(c,
					"SELECT a.id,COALESCE(NULLIF(a.name_ja,''),a.name) name,a.published,COUNT(l.id) total,"
							+ "SUM(CASE WHEN l.launched_at>=CURRENT_DATE THEN 1 ELSE 0 END) today,"
							+ "MAX(l.launched_at) last_launch "
							+ "FROM applications a LEFT JOIN launch_logs l ON l.application_id=a.id "
							+ "GROUP BY a.id,a.name,a.name_ja,a.published ORDER BY total DESC,a.id");
		}
	}
}
