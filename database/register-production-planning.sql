-- productionPlanningのfooterと実プロジェクトの入口を確認して登録する。再実行時は重複登録しない。
USE work_hub;
INSERT INTO applications(name,name_ja,name_reading,description,category_id,launch_url,launch_url_tomcat,
 version,usage_text,color,app_kind,device_target,published,display_order)
SELECT 'ProductionPlanning Application','生産計画ｶﾞﾝﾄﾁｬｰﾄ','productionplanning',
 '生産計画をｶﾞﾝﾄﾁｬｰﾄで確認・管理するWebｱﾌﾟﾘです。',c.id,
 '/productionPlanning/Login','/productionPlanning_tomcat/Login','1.8.0',
 'ﾛｸﾞｲﾝ後、生産計画の確認・管理を行います。','blue','business','all',1,180
FROM categories c WHERE c.name='生産管理'
 AND NOT EXISTS (SELECT 1 FROM applications WHERE name='ProductionPlanning Application'
 OR launch_url='/productionPlanning/Login' OR launch_url='/productionPlanning/')
LIMIT 1;
