package dao;

import java.sql.*;
import java.util.*;

import util.Config;

/**
 * MySQLへの接続とPreparedStatement実行を集約する。起動時の接続は行わない。
 */
public final class Database {
	private Database() {
	}

	/**
	 * 既存プロジェクトと同じjdbc/jspを参照する。CLIのみ環境変数接続を使用する。
	 */
	public static Connection open() throws SQLException {
		// 通常のTomcat実行はMETA-INF/context.xmlのDataSourceを利用する。
		// 明示的なURL指定がある検証・管理CLIでは従来の接続方法を維持する。
		String jndi = Config.get("HUB_DB_JNDI", "");
		if (!jndi.isEmpty() || Config.get("HUB_DB_URL", "").isEmpty()) {
			javax.naming.InitialContext context = null;
			try {
				context = new javax.naming.InitialContext();
				javax.sql.DataSource source = (javax.sql.DataSource) context
						.lookup("java:comp/env/" + (jndi.isEmpty() ? "jdbc/jsp" : jndi));
				Connection connection = source.getConnection();
				// 前の利用者のトランザクション状態をDAOへ引き継がない。
				try {
					connection.setAutoCommit(true);
					return connection;
				} catch (SQLException e) {
					connection.close();
					throw e;
				}
			} catch (javax.naming.NamingException e) {
				throw new SQLException("WorkHubのcontext.xmlにjdbc/jspを設定してください。", e);
			} finally {
				if (context != null) {
					try {
						context.close();
					} catch (javax.naming.NamingException ignored) {
						// 接続取得後の名前解決リソース解放失敗で、取得済み接続を破棄しない。
					}
				}
			}
		}
		try {
			Class.forName("com.mysql.cj.jdbc.Driver");
		} catch (ClassNotFoundException e) {
			throw new SQLException("MySQL JDBCドライバーがありません。", e);
		}
		return DriverManager.getConnection(Config.required("HUB_DB_URL"), Config.required("HUB_DB_USER"),
				Config.required("HUB_DB_PASSWORD"));
	}

	/**
	 * SELECTの値をバインドし、JSPへ渡せるカラム名付きの行を返す。
	 * 
	 * @param c    呼び出し元で管理する接続。メソッド内では接続自体を閉じない
	 * @param sql  DAOで定義したSQL。入力値は?で指定する
	 * @param args プレースホルダーへ順番に設定する値
	 * @return 取得順の行一覧。該当なしは空リスト、SQLのNULLはnullのまま保持する
	 */
	public static List<Map<String, Object>> query(Connection c, String sql, Object... args) throws SQLException {
		try (PreparedStatement p = c.prepareStatement(sql)) {
			bind(p, args);
			try (ResultSet r = p.executeQuery()) {
				List<Map<String, Object>> rows = new ArrayList<>();
				// カラム名は行ごとに変わらないため、メタ情報の参照を検索結果ごとに一度へまとめる。
				ResultSetMetaData metadata = r.getMetaData();
				String[] columns = new String[metadata.getColumnCount()];
				for (int i = 0; i < columns.length; i++) {
					columns[i] = metadata.getColumnLabel(i + 1);
				}
				while (r.next()) {
					Map<String, Object> row = new LinkedHashMap<>();
					for (int i = 0; i < columns.length; i++) {
						row.put(columns[i], r.getObject(i + 1));
					}
					rows.add(row);
				}
				return rows;
			}
		}
	}

	/**
	 * 更新SQLをバインドして実行し、採番されたIDを返す。採番なしは0。
	 */
	public static long update(Connection c, String sql, Object... args) throws SQLException {
		try (PreparedStatement p = c.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
			bind(p, args);
			p.executeUpdate();
			try (ResultSet keys = p.getGeneratedKeys()) {
				return keys.next() ? keys.getLong(1) : 0;
			}
		}
	}

	/**
	 * 採番値が不要な更新を実行する。INSERTのIDが必要な場合だけupdateを使用する。
	 */
	public static int execute(Connection c, String sql, Object... args) throws SQLException {
		try (PreparedStatement p = c.prepareStatement(sql)) {
			bind(p, args);
			return p.executeUpdate();
		}
	}

	/**
	 * 更新・削除の対象が消えていた場合に、成功と表示しないため対象行数を検証する。
	 */
	public static void changeOne(Connection c, String sql, Object... args) throws SQLException {
		if (execute(c, sql, args) != 1) {
			throw new IllegalArgumentException("対象が見つからないか、他の操作で変更されています。一覧を更新してください。");
		}
	}

	/**
	 * SQL文字列へ入力を連結せず、プレースホルダーへ型付きの値を設定する。
	 */
	private static void bind(PreparedStatement p, Object[] args) throws SQLException {
		for (int i = 0; i < args.length; i++)
			p.setObject(i + 1, args[i]);
	}
}
