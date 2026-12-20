package dao;

import java.sql.Connection;
import java.sql.SQLException;
import java.util.List;
import java.util.StringJoiner;

/** 個人別の遊び記録を管理するDAO。利用者IDは認証済みセッションから取得し、ポイントはサーバー側で決定する。 */
public final class TomcatBond {
    private TomcatBond() {
    }
    // played_mask のビット順。既存記録との互換性のため順序を変更しない。
    public static final List<String> MODES = List.of("free","feather","laser","ball","mouse","feed","pet","leash","hide","course","nap");
    private record Reward(String mode, int friend, int energy, int full, int found, int course) {}
    // 受け付けるイベントを限定し、得点・元気・満腹度の増減を決定する。
    private static Reward reward(String event) {
        return switch (event) {
            case "free" -> new Reward("free",1,0,0,0,0);
            case "jump" -> new Reward("free",1,-1,0,0,0);
            case "feather", "laser", "ball", "mouse" -> new Reward(event,3,-2,0,0,0);
            case "feed" -> new Reward("feed",3,3,12,0,0);
            case "pet" -> new Reward("pet",3,0,0,0,0);
            case "leash" -> new Reward("leash",4,-1,0,0,0);
            case "hide" -> new Reward("hide",1,0,0,0,0);
            case "found" -> new Reward("hide",5,-1,0,1,0);
            case "course" -> new Reward("course",6,-2,0,0,1);
            case "nap" -> new Reward("nap",1,15,0,0,0);
            default -> throw new IllegalArgumentException("unknown event");
        };
    }
    /** 共通ユーザーマスタでアカウントが有効か再確認する。 */
    public static boolean active(long id) throws SQLException {
        try (Connection c = Database.open()) {
            return !Database.query(c, "SELECT id FROM user_master.users WHERE id=? AND `condition`='有効'", id).isEmpty();
        }
    }
    /** 現在の記録を返す。イベント指定時は本人の記録だけ更新し、resetでは本人の記録だけ初期化する。 */
    public static String state(long id, String event) throws SQLException {
        try (Connection c = Database.open()) {
            if (event != null) {
                if (event.equals("reset")) {
                    Database.execute(c, "DELETE FROM tomcat_bond WHERE user_id=?", id);
                } else {
                    Reward r = reward(event);
                    Database.execute(c,"INSERT INTO tomcat_bond(user_id) VALUES (?) ON DUPLICATE KEY UPDATE user_id=user_id",id);
                    // 全タブ共通で800msに1回の報酬に制限。単一UPDATEで同時更新による加算漏れを防ぐ。
                    Database.execute(c, "UPDATE tomcat_bond SET friend=LEAST(100,friend+?),"
                            + "energy=GREATEST(0,LEAST(100,energy+?)),fullness=LEAST(100,fullness+?),"
                            + "play_count=LEAST(999999,play_count+1),played_mask=played_mask | ?,"
                            + "found_count=LEAST(999999,found_count+?),course_count=LEAST(999999,course_count+?),"
                            + "last_reward=CURRENT_TIMESTAMP(3) WHERE user_id=? "
                            + "AND (last_reward IS NULL OR TIMESTAMPDIFF(MICROSECOND,last_reward,CURRENT_TIMESTAMP(3))>=800000)",
                            r.friend, r.energy, r.full, 1 << MODES.indexOf(r.mode), r.found, r.course, id);
                }
            }
            var rows=Database.query(c,"SELECT friend,energy,fullness,play_count,played_mask,found_count,course_count FROM tomcat_bond WHERE user_id=?",id);
            if(rows.isEmpty())return "{\"friend\":0,\"energy\":100,\"full\":60,\"count\":0,\"found\":0,\"course\":0,\"played\":[]}";
            var m = rows.get(0);
            int mask = ((Number) m.get("played_mask")).intValue();
            var modes = new StringJoiner(",", "[", "]");
            for (int i = 0; i < MODES.size(); i++) {
                if ((mask & (1 << i)) != 0) modes.add("\"" + MODES.get(i) + "\"");
            }
            return "{\"friend\":"+m.get("friend")+",\"energy\":"+m.get("energy")+",\"full\":"+m.get("fullness")+",\"count\":"+m.get("play_count")+",\"found\":"+m.get("found_count")+",\"course\":"+m.get("course_count")+",\"played\":"+modes+"}";
        }
    }
}
