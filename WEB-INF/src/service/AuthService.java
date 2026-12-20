package service;

import java.sql.SQLException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import dao.UserDAO;
import util.Input;

/**
 * userMasterの有効な管理者をPINで認証する。独自administratorsテーブルは使用しない。
 */
public final class AuthService {
	// 同時ログインでも上限判定がずれないよう、後続処理では同じMapを同期して扱う。
	private static final long ATTEMPT_WINDOW_MILLIS = 15 * 60 * 1000L;
	private static final int MAX_ATTEMPTS_PER_IP = 20;
	private static final int MAX_TRACKED_IPS = 10000;
	private static final Map<String, long[]> IP_ATTEMPTS = new ConcurrentHashMap<>();

	private AuthService() {
	}

	/**
	 * 認証成功時は表示名、失敗時はnull。資格情報をログやsessionへ保存しない。
	 */
	public static UserDAO.Identity loginIdentity(String user, String password, String ip, boolean adminOnly) throws SQLException {
		// ------------------------------------------------------------
		// 処理概要：既存ログインと同様にユーザー名とPINを照合前に正規化する
		// 目的 ：全角入力・前後空白による認証不一致を防止する
		// 処理内容：半角変換、前後スペース除去、必須・不正文字チェック
		// ------------------------------------------------------------
		String name = Input.text(user, "ユーザー", 100, true);
		String pin = Input.text(password, "PIN", 128, true);
		long now = System.currentTimeMillis();
		// 共通マスタの値は変更せず、WorkHub内でIP単位に15分間20回まで試行を許可する。
		synchronized (IP_ATTEMPTS) {
			IP_ATTEMPTS.entrySet().removeIf(e -> now - e.getValue()[0] > ATTEMPT_WINDOW_MILLIS);
			if (IP_ATTEMPTS.size() >= MAX_TRACKED_IPS && !IP_ATTEMPTS.containsKey(ip))
				return null;
			long[] attempts = IP_ATTEMPTS.computeIfAbsent(ip, key -> new long[] { now, 0 });
			if (++attempts[1] > MAX_ATTEMPTS_PER_IP)
				return null;
		}
		return new UserDAO().findIdentity(name, pin, adminOnly);
	}
}
