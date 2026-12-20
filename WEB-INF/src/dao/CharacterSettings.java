package dao;

import java.sql.SQLException;
import java.sql.Connection;
import java.util.Set;

/** WorkHub全体の表示設定。許容された4種類のみ保存する。 */
public final class CharacterSettings {
    public static final String DEFAULT = "both";
    private static final Set<String> MODES = Set.of("robo", "cat", "both", "none");
    private CharacterSettings() {}
    public static boolean valid(String mode) { return mode != null && MODES.contains(mode); }
    public static String load() throws SQLException {
        try (Connection c = Database.open()) {
            var rows = Database.query(c, "SELECT setting_value FROM workhub_settings WHERE setting_key=?", "character_mode");
            if (rows.isEmpty()) return DEFAULT;
            String mode = String.valueOf(rows.get(0).get("setting_value"));
            // 不正な保存値から表示を推測せず、両キャラクターを停止する。
            return valid(mode) ? mode : "none";
        }
    }
    public static void save(String mode) throws SQLException {
        if (!valid(mode)) throw new IllegalArgumentException("キャラクターの表示方法を選択してください。");
        try (Connection c = Database.open()) {
            Database.execute(c, "INSERT INTO workhub_settings(setting_key,setting_value) VALUES (?,?) ON DUPLICATE KEY UPDATE setting_value=?", "character_mode", mode, mode);
        }
    }
}
