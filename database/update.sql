-- WorkHub 1.8.2 / 2026-11-26
-- 対象: 提供された work_hub.sql (MariaDB 10.4.28)。
-- 冷却水見える化のTomcat版URL以外の既存業務データ、画像、設定値は維持する。
-- 既存DB専用。新規構築用 schema.sql や旧seedは実行しない。
-- 実行前にバックアップ。DDLは暗黙コミットされる。
-- tomcatの個人別遊び記録を追加し、対象アプリの接続先を更新する。
USE work_hub;

-- 1.8.1など、表示設定のテーブルがまだない環境でも更新できるようにする。
-- 既存の表示設定行は維持し、未設定時はDAOの既定値を使用する。
CREATE TABLE IF NOT EXISTS workhub_settings (
 setting_key VARCHAR(64) PRIMARY KEY,
 setting_value VARCHAR(64) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tomcat_bond (
 user_id BIGINT NOT NULL PRIMARY KEY COMMENT 'user_master.users.id',
 friend INT NOT NULL DEFAULT 0 COMMENT '仲良し度 0～100',
 energy INT NOT NULL DEFAULT 100 COMMENT '元気 0～100',
 fullness INT NOT NULL DEFAULT 60 COMMENT '満腹度 0～100',
 play_count INT NOT NULL DEFAULT 0,
 played_mask INT NOT NULL DEFAULT 0 COMMENT '基本遊びの達成ビット',
 found_count INT NOT NULL DEFAULT 0,
 course_count INT NOT NULL DEFAULT 0,
 last_reward DATETIME(3) NULL COMMENT '連続加算の抑制時刻'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 更新結果の確認（既存の設定と追加テーブルの定義を確認する）。
SHOW CREATE TABLE tomcat_bond;
SELECT setting_key, setting_value FROM workhub_settings WHERE setting_key='character_mode';

-- 冷却水見える化のTomcat版URLのみ更新する。通常版URLと画像は共用DBの値を使用する。
-- 旧DBでTomcat版URL列が未追加の場合は、upgrade-project-urls.sql適用後に再実行する。
SET @workhub_cooling_url_sql = IF(
    EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = DATABASE()
          AND table_name = 'applications'
          AND column_name = 'launch_url_tomcat'
    ),
    'UPDATE applications
     SET launch_url_tomcat = ''https://127.0.0.1:8443/coolingWaterMonitoring/'',
         updated_at = CURRENT_TIMESTAMP
     WHERE id = 29
       AND name = ''CoolingWaterMonitoring Application''
       AND NOT (launch_url_tomcat <=> ''https://127.0.0.1:8443/coolingWaterMonitoring/'')',
    'SELECT ''launch_url_tomcat is missing; apply upgrade-project-urls.sql first'' AS migration_status'
);
PREPARE workhub_cooling_url FROM @workhub_cooling_url_sql;
EXECUTE workhub_cooling_url;
DEALLOCATE PREPARE workhub_cooling_url;
