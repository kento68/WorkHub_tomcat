-- footer準拠のnameを維持し、日本語題名を独立して保存するための追加列。
-- 既に列がある場合は再実行しない。既存の題名や公開状態は変更しない。
USE work_hub;
ALTER TABLE applications ADD COLUMN name_ja VARCHAR(100) NOT NULL DEFAULT '' AFTER name;
