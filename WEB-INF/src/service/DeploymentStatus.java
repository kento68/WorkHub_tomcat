package service;

import dao.Database;
import java.sql.SQLException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** 管理者向けに、現在の配備先で使用している接続から読み取り可否を確認する。 */
public final class DeploymentStatus {
    public static final String VERSION = "1.8.2";
    private static final List<String> TABLES = List.of("applications", "categories", "announcements",
            "application_images", "app_versions", "application_maintenance", "application_update_state",
            "launch_logs", "workhub_settings", "tomcat_bond", "user_master.users");

    private DeploymentStatus() {
    }

    /** 例外の詳細や接続設定を画面に出さず、状態だけを渡す。 */
    public record Result(boolean connected, Map<String, String> tables) {
    }

    public static Result inspect() {
        Map<String, String> results = new LinkedHashMap<>();
        TABLES.forEach(table -> results.put(table, "未確認"));
        boolean connected = false;
        try (var connection = Database.open(); var statement = connection.createStatement()) {
            statement.setQueryTimeout(3);
            try (var result = statement.executeQuery("SELECT 1")) {
                connected = result.next();
            }
            if (connected) {
                for (String table : TABLES) {
                    // 固定の識別子に限り、行データを取得せずSELECT権限とﾃｰﾌﾞﾙの存在を確認する。
                    try (var ignored = statement.executeQuery("SELECT 1 FROM " + table + " WHERE 1=0")) {
                        results.put(table, "参照可能");
                    } catch (SQLException e) {
                        results.put(table, "42S02".equals(e.getSQLState()) ? "未作成" : "参照失敗");
                    }
                }
            }
        } catch (SQLException | IllegalStateException e) {
            // プールが利用できない場合も設定値を返さず、画面を表示する。
        }
        return new Result(connected, java.util.Collections.unmodifiableMap(results));
    }
}
