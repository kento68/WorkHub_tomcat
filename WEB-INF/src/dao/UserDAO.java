package dao;

import java.sql.Connection;
import java.sql.SQLException;
import java.util.List;
import java.util.Map;

/**
 * userMasterのユーザー情報を読み取る。WorkHubからユーザーやPINは変更しない。
 */
public final class UserDAO {

    /** 有効な利用者のIDと氏名を、管理者ログインと同じ所属・氏名順で選択肢に表示する。 */
    public List<Map<String, Object>> findPlayUsers() throws SQLException {
        try (Connection c = Database.open()) {
            return Database.query(c, "SELECT userid,name FROM user_master.users "
                    + "WHERE `condition`=? AND userid IS NOT NULL AND TRIM(userid)<>'' "
                    + "ORDER BY department,authority,name,userid,id", "有効");
        }
    }

	/**
	 * 管理画面の候補は有効な管理者のみ。PINは一覧取得・画面出力しない。
	 */
	public List<Map<String, Object>> findLoginCandidates() throws SQLException {
		try (Connection c = Database.open()) {
			return Database.query(c,
					"SELECT userid,name FROM user_master.users "
							+ "WHERE `condition`=? AND authority=? ORDER BY department,authority,name,userid,id",
					"有効", "管理者");
		}
	}

    /** セッションに保存する本人情報。PINは保持しない。 */
    public record Identity(long id, String name) implements java.io.Serializable {}

    /** 個人アカウントを照合し、該当者が一人の場合だけ認証成功とする。 */
    public Identity findIdentity(String user, String pin, boolean adminOnly) throws SQLException {
        try (Connection c = Database.open()) {
            var rows = Database.query(c, "SELECT id,name FROM user_master.users WHERE (userid=? OR name=?) "
                    + "AND BINARY pin=BINARY ? AND `condition`=?" + (adminOnly ? " AND authority='管理者'" : ""),
                    user, user, pin, "有効");
            return rows.size() == 1 ? new Identity(((Number) rows.get(0).get("id")).longValue(), String.valueOf(rows.get(0).get("name"))) : null;
        }
    }
    public String findLoginUser(String user, String pin) throws SQLException {
        Identity identity = findIdentity(user, pin, true);
        return identity == null ? null : identity.name();
    }
}
