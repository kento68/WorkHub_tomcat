package model;

import java.net.URI;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import util.View;

/** 作業目的と登録プロジェクトの対応。公開済み一覧を絞るだけで、起動先・権限は変更しない。 */
public final class WorkTasks {
	/** IDはGETのtask値、projectsは通常版・Tomcat版を共通化したプロジェクト識別子。 */
	public record Item(String id, String title, String description, String icon, Set<String> projects) {
	}

	private static final Set<String> REPORTS = Set.of("dailymoldingwork", "dailymoldingworkg", "dailyassemblywork",
			"dailyfinishingwork", "integratededitiondailymoldingwork");
	private static final List<Item> ITEMS = List.of(
			new Item("reports", "日報を入力する", "成形・組立・仕上の日報を選ぶ", "factory", REPORTS),
			new Item("production", "生産実績を確認する", "日報の実績・月次生産実績を確認", "grid",
					Set.of("dailymoldingwork", "dailymoldingworkg", "dailyassemblywork", "dailyfinishingwork",
							"integratededitiondailymoldingwork", "monthlyproductionresults")),
			new Item("inventory", "在庫・入出庫を確認する", "在庫照会・入出庫の管理", "folder",
					Set.of("totalinventoryflowmanagement", "warehousingmanagementsystem")),
			new Item("qr-read", "QRコードを読み取る", "カメラで読み取り・記録", "grid", Set.of("qrcodecamerascan")),
			new Item("qr-results", "読み取り実績を見る", "QRの記録・グラフを確認", "grid", Set.of("qrcodecamerascanresult")),
			new Item("users", "ユーザーを管理する", "ユーザーマスタを開く", "users", Set.of("usermaster")));

	private WorkTasks() {
	}

	/** ホームのメニューとサーバー側の検証で、同じ選択肢・表示順を共有する。 */
	public static List<Item> items() {
		return ITEMS;
	}

	/** 空欄は作業指定なし。不明なIDは別の条件へ置き換えず、入力エラーにする。 */
	public static Item find(String id) {
		if (id == null || id.isEmpty())
			return null;
		return ITEMS.stream().filter(item -> item.id().equals(id)).findFirst()
				.orElseThrow(() -> new IllegalArgumentException("作業別メニューから目的を選択してください。"));
	}

	/** DAOで検証済みの公開条件・名称順・検索結果を維持して、その中だけを絞り込む。 */
	public static List<Map<String, Object>> filter(List<Map<String, Object>> apps, Item item) {
		return item == null ? apps : apps.stream().filter(app -> matches(app, item)).toList();
	}

	/** 未公開アプリを含まない取得済み一覧から数え、件数のためのDB再検索を行わない。 */
	public static long count(List<Map<String, Object>> apps, Item item) {
		return apps.stream().filter(app -> matches(app, item)).count();
	}

	/** 数値IDに依存せず、登録名またはURLのコンテキスト名から判定する。QR読取と実績を混同しない。 */
	private static boolean matches(Map<String, Object> app, Item item) {
		if (item.projects().contains(key(View.s(app, "name").replaceAll("(?i)\\s+Application$", ""))))
			return true;
		for (String field : List.of("launch_url", "launch_url_tomcat")) {
			try {
				String path = URI.create(View.s(app, field)).getPath();
				if (path != null && path.startsWith("/")) {
					String project = path.substring(1).split("/", 2)[0].replaceAll("(?i)_tomcat$", "");
					if (item.projects().contains(key(project)))
						return true;
				}
			} catch (IllegalArgumentException e) {
				// 古い登録URLが不正でも一覧表示を続ける。起動時のURL検証は既存の処理へ委ねる。
			}
		}
		return false;
	}

	/** 英字の大小・区切り記号だけを吸収し、日本語の表示名自体は変更しない。 */
	private static String key(String value) {
		return value.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
	}
}
