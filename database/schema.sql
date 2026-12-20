-- WorkHub専用DBを新規構築する。既存DBを削除しない。既存サーバーでも利用できるutf8mb4_unicode_ciを使用する。
CREATE DATABASE IF NOT EXISTS work_hub CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE work_hub;
CREATE TABLE categories (
 id INT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(50) NOT NULL UNIQUE,
 display_order INT NOT NULL DEFAULT 0 CHECK(display_order>=0)
) ENGINE=InnoDB;
CREATE TABLE applications (
 id INT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(100) NOT NULL,
 name_ja VARCHAR(100) NOT NULL DEFAULT '',
 name_reading VARCHAR(100) NOT NULL DEFAULT '',
 description VARCHAR(2000) NOT NULL, category_id INT NOT NULL,
 launch_url VARCHAR(2000) NOT NULL,
 launch_url_tomcat VARCHAR(2000) NOT NULL DEFAULT '',
 version VARCHAR(30) NOT NULL,
 department VARCHAR(100) NOT NULL DEFAULT '', developer VARCHAR(100) NOT NULL DEFAULT '',
 usage_text VARCHAR(2000) NOT NULL DEFAULT '', color VARCHAR(10) NOT NULL DEFAULT 'blue',
 app_kind VARCHAR(16) NOT NULL DEFAULT 'business',
 device_target VARCHAR(16) NOT NULL DEFAULT 'all',
 published BOOLEAN NOT NULL DEFAULT FALSE, display_order INT NOT NULL DEFAULT 0 CHECK(display_order>=0),
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(category_id) REFERENCES categories(id) ON DELETE RESTRICT,
 INDEX idx_app_public_order(published,display_order,id), INDEX idx_app_category(category_id,published)
) ENGINE=InnoDB;
CREATE TABLE app_versions (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, application_id INT NOT NULL, version VARCHAR(30) NOT NULL,
 changes VARCHAR(2000) NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(application_id) REFERENCES applications(id) ON DELETE CASCADE,
 INDEX idx_version_app(application_id,id)
) ENGINE=InnoDB;
CREATE TABLE announcements (
 id INT PRIMARY KEY AUTO_INCREMENT, title VARCHAR(150) NOT NULL, body VARCHAR(3000) NOT NULL,
 publish_date DATE NOT NULL, published BOOLEAN NOT NULL DEFAULT FALSE,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 application_id INT NULL, update_key VARCHAR(64) NULL,
 FOREIGN KEY(application_id) REFERENCES applications(id) ON DELETE CASCADE,
 UNIQUE KEY uq_announcement_update(update_key),
 INDEX idx_announcement_public(published,publish_date)
) ENGINE=InnoDB;
-- footerの直近確認版数。未変更の再確認や再起動では更新通知を追加しない。
CREATE TABLE application_update_state (
 application_id INT NOT NULL, channel VARCHAR(16) NOT NULL, version VARCHAR(30) NOT NULL,
 PRIMARY KEY(application_id,channel),
 FOREIGN KEY(application_id) REFERENCES applications(id) ON DELETE CASCADE
) ENGINE=InnoDB;
-- 画像は検証後のPNGだけを格納する。ユーザー指定ファイル名や保存パスを使用しない。
CREATE TABLE application_images (
 id INT PRIMARY KEY AUTO_INCREMENT, application_id INT NOT NULL, kind ENUM('icon','screenshot') NOT NULL,
 content MEDIUMBLOB NOT NULL,
 FOREIGN KEY(application_id) REFERENCES applications(id) ON DELETE CASCADE,
 INDEX idx_image_app(application_id,kind)
) ENGINE=InnoDB;
-- 停止期間・理由をアプリ本体と分けて保持する。既存のアプリ情報は変更しない。
CREATE TABLE IF NOT EXISTS application_maintenance (
 application_id INT PRIMARY KEY,
 maintenance_enabled BOOLEAN NOT NULL DEFAULT FALSE,
 maintenance_start DATETIME NULL,
 maintenance_end DATETIME NULL,
 maintenance_message VARCHAR(500) NOT NULL DEFAULT '',
 FOREIGN KEY(application_id) REFERENCES applications(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE launch_logs (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, application_id INT NOT NULL,
 launched_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(application_id) REFERENCES applications(id) ON DELETE CASCADE,
 INDEX idx_launch_app_time(application_id,launched_at)
) ENGINE=InnoDB;


-- 既存の業務データを変更せず、WorkHub共通の表示設定を保存する。
USE work_hub;
CREATE TABLE IF NOT EXISTS workhub_settings (
 setting_key VARCHAR(64) PRIMARY KEY,
 setting_value VARCHAR(64) NOT NULL
) ENGINE=InnoDB;
-- 未設定時は両方を表示。再実行しても保存済み設定は上書きしない。
INSERT INTO workhub_settings(setting_key,setting_value) VALUES ('character_mode','both')
 ON DUPLICATE KEY UPDATE setting_value=setting_value;

-- tomcatの個人別遊び記録。既存業務テーブルには変更を加えない。
USE work_hub;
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
