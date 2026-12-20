-- 業務用・学習用・デスクトップ・Pythonを区別して表示するための追加列。
-- 既に列がある場合は再実行しない。起動URL・公開状態・利用権限は変更しない。
USE work_hub;
ALTER TABLE applications ADD COLUMN app_kind VARCHAR(16) NOT NULL DEFAULT 'business' AFTER color;
