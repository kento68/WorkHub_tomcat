package dao;

import java.sql.Connection;
import java.sql.SQLException;

import service.UpdateNotice;
import util.View;

/** footerで確認した版数の比較と、公開アプリの更新通知を同一トランザクションで保存する。 */
public final class AppUpdateDao {
	/**
	 * 同じアプリを先にロックし、複数のWorkHub・ブラウザーから同時確認しても通知を重複させない。 初回は現行の登録版数を基準とし、既存データと同じ版数ならお知らせを追加しない。
	 */
	public void observe(long appId, String channel, String version) throws SQLException {
		try (Connection connection = Database.open()) {
			connection.setAutoCommit(false);
			try {
				var apps = Database.query(connection,
						"SELECT * FROM applications WHERE id=? AND published=1 FOR UPDATE", appId);
				if (apps.isEmpty()) {
					connection.rollback();
					return;
				}
				var app = apps.get(0);
				var states = Database.query(connection,
						"SELECT version FROM application_update_state WHERE application_id=? AND channel=? FOR UPDATE",
						appId, channel);
				String previous = states.isEmpty() ? View.s(app, "version") : View.s(states.get(0), "version");
				// 初回は基準の記録だけにし、過去の更新を新着として大量通知しない。
				if (!states.isEmpty() && !version.equals(previous) && !version.equals(View.s(app, "version"))) {
					String changes = "footerの版数変更を確認しました（" + ("tomcat".equals(channel) ? "Tomcat版" : "通常版") + "）。";
					Database.execute(connection,
							"UPDATE applications SET version=?,updated_at=CURRENT_TIMESTAMP WHERE id=?", version,
							appId);
					Database.execute(connection,
							"INSERT INTO app_versions(application_id,version,changes) VALUES(?,?,?)", appId, version,
							changes);
					publish(connection, appId, View.title(app), previous, version, changes,
							UpdateNotice.digest(appId + ":version:" + version));
				}
				Database.execute(connection,
						"INSERT INTO application_update_state(application_id,channel,version) VALUES(?,?,?) "
								+ "ON DUPLICATE KEY UPDATE version=VALUES(version)",
						appId, channel, version);
				connection.commit();
			} catch (SQLException | RuntimeException e) {
				try {
					connection.rollback();
				} catch (SQLException rollbackError) {
					e.addSuppressed(rollbackError);
				}
				throw e;
			}
		}
	}

	/** 手動更新とfooter検知で同じ版数の通知を二重登録しない。失敗時は元の保存も確定させない。 */
	public static void publish(Connection connection, long appId, String name, String previous, String version,
			String changes, String key) throws SQLException {
		String title = name + "を更新しました";
		String body = "版数：" + View.versionLabel(previous) + " → " + View.versionLabel(version) + "\n"
				+ (changes.isBlank() ? "更新内容はアプリの詳細画面をご確認ください。" : changes);
		Database.execute(connection,
				"INSERT INTO announcements(title,body,publish_date,published,application_id,update_key) VALUES(?,?,CURRENT_DATE,1,?,?) "
						+ "ON DUPLICATE KEY UPDATE update_key=VALUES(update_key)",
				title, body, appId, key);
	}
}
