-- 更新通知とアプリの公開状態を関連付け、同じ版数の二重通知を防止する。
-- 既存の手動お知らせはapplication_id=NULLのまま保持する。一度だけ適用する。
USE work_hub;
ALTER TABLE announcements
 ADD COLUMN application_id INT NULL,
 ADD COLUMN update_key VARCHAR(64) NULL,
 ADD CONSTRAINT fk_announcement_app FOREIGN KEY(application_id) REFERENCES applications(id) ON DELETE CASCADE,
 ADD UNIQUE KEY uq_announcement_update(update_key);

-- 通常版・Tomcat版それぞれのfooterを初回に基準として記録する。
CREATE TABLE application_update_state (
 application_id INT NOT NULL,
 channel VARCHAR(16) NOT NULL,
 version VARCHAR(30) NOT NULL,
 PRIMARY KEY(application_id,channel),
 FOREIGN KEY(application_id) REFERENCES applications(id) ON DELETE CASCADE
) ENGINE=InnoDB;
