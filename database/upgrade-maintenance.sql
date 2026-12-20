-- 停止期間・理由をアプリ本体と分けて保持する。既存のアプリ情報は変更しない。
CREATE TABLE IF NOT EXISTS application_maintenance (
 application_id INT PRIMARY KEY,
 maintenance_enabled BOOLEAN NOT NULL DEFAULT FALSE,
 maintenance_start DATETIME NULL,
 maintenance_end DATETIME NULL,
 maintenance_message VARCHAR(500) NOT NULL DEFAULT '',
 FOREIGN KEY(application_id) REFERENCES applications(id) ON DELETE CASCADE
) ENGINE=InnoDB;
