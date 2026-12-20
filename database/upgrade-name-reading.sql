-- 日本語題名を漢字コード順ではなく読み順で表示するための追加列。
-- 列が存在しない既存DBにだけ適用する。題名・URL・公開状態は変更しない。
USE work_hub;
ALTER TABLE applications ADD COLUMN name_reading VARCHAR(100) NOT NULL DEFAULT '' AFTER name_ja;
