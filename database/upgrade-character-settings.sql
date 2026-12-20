-- 既存の業務データを変更せず、WorkHub共通の表示設定を保存する。
USE work_hub;
CREATE TABLE IF NOT EXISTS workhub_settings (
 setting_key VARCHAR(64) PRIMARY KEY,
 setting_value VARCHAR(64) NOT NULL
) ENGINE=InnoDB;
-- 未設定時は両方を表示。再実行しても保存済み設定は上書きしない。
INSERT INTO workhub_settings(setting_key,setting_value) VALUES ('character_mode','both')
 ON DUPLICATE KEY UPDATE setting_value=setting_value;
