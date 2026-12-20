package model;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** 問い合わせ画面とサーバー検証で共用する組織・役職の選択肢。 */
public final class InquiryOptions {
	/** 同名のグループも所属拠点を区別して保存する。表示順は指定された組織順を維持する。 */
	public static final Map<String, List<String>> DEPARTMENTS = createDepartments();

	/** 一般的な役職。役職のない利用者も「一般社員」を明示的に選べるようにする。 */
	public static final List<String> ROLES = List.of("役職なし(一般社員)", "班長", "リーダー", "主任", "係長", "課長代理", "課長", "次長", "部長",
			"室長", "センター長", "営業所長", "事業所長", "副工場長", "工場長", "事業部長", "本部長", "執行役員", "取締役", "常務取締役", "専務取締役", "代表取締役社長",
			"会長", "その他(内容に記入)");

	private InquiryOptions() {
	}

	private static Map<String, List<String>> createDepartments() {
		Map<String, List<String>> groups = new LinkedHashMap<>();
		groups.put("1. 経営・本社", List.of("社長", "本社", "本社 / 管理センター", "本社 / 品質保証室", "本社 / 技術センター", "本社 / 成形事業統括部",
				"本社 / 企画開発室", "TMK事業部"));
		groups.put("2. 大阪営業所", List.of("大阪営業所 / 営業G", "大阪営業所 / 業務G", "大阪営業所 / 品質保証室大阪品管G", "大阪営業所 / 検査・物流G"));
		groups.put("3. 滋賀事業所", List.of("滋賀事業所 / 営業G", "滋賀事業所 / 業務G", "滋賀事業所 / 物流G", "滋賀事業所 / 品質保証室滋賀品管G",
				"滋賀事業所 / 滋賀工場", "滋賀事業所 / 滋賀工場 / 業務管理G", "滋賀事業所 / 滋賀工場 / ゴム製造G", "滋賀事業所 / 滋賀工場 / 樹脂製造G"));
		groups.put("4. 福山事業所", List.of("福山事業所 / 営業G", "福山事業所 / 業務G", "福山事業所 / 品質保証室福山品管G", "福山事業所 / 検査・物流G"));
		groups.put("5. 山口事業所",
				List.of("山口事業所 / 営業G", "山口事業所 / 業務G", "山口事業所 / 品質保証室山口品管G", "山口事業所 / 検査・物流G", "山口事業所 / 山口工場"));
		return Collections.unmodifiableMap(groups);
	}

	/** プルダウンを経由しない直接POSTでも、登録された所属だけを受け付ける。 */
	public static boolean isDepartment(String value) {
		return DEPARTMENTS.values().stream().anyMatch(items -> items.contains(value));
	}
}
