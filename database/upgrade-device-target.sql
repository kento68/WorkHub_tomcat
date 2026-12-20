-- 既存データを残したまま対象端末を追加する。両端末を初期値とし、従来の表示対象を維持する。
USE work_hub;
SET @device_column_exists = (SELECT COUNT(*) FROM information_schema.columns
 WHERE table_schema=DATABASE() AND table_name='applications' AND column_name='device_target');
SET @device_sql = IF(@device_column_exists=0,
 'ALTER TABLE applications ADD COLUMN device_target VARCHAR(16) NOT NULL DEFAULT ''all''', 'SELECT 1');
PREPARE device_statement FROM @device_sql;
EXECUTE device_statement;
DEALLOCATE PREPARE device_statement;
