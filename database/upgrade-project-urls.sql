-- 通常版・Tomcat版のURLを分けるための既存DB用変更。既に列がある環境では実行しない。
-- launch_urlは通常版として維持する。空欄のTomcat版は通常版を共用する。
USE work_hub;
ALTER TABLE applications ADD COLUMN launch_url_tomcat VARCHAR(2000) NOT NULL DEFAULT '' AFTER launch_url;
