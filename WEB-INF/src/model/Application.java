package model;

import javax.servlet.http.HttpServletRequest;

import service.UrlPolicy;
import util.Input;

/**
 * applicationsテーブルへ保存する検証済みデータ。各フィールドは同名のフォーム項目に対応する。
 */
public class Application {
	// 保存時に許可する色は画面の選択肢と共通。毎回同じSetを生成しない。
	private static final java.util.Set<String> COLORS = java.util.Set.of("blue", "green", "purple", "orange", "cyan");
	// 管理画面の選択肢とサーバー側の許可値を共用し、不正な区分の登録を防止する。
	public static final java.util.List<String> KINDS = java.util.List.of("business", "sample", "desktop", "python");

	/**
	 * アプリ識別子：applications.id。新規登録前は0。
	 */
	private long id;

	/**
	 * 表示名：applications.name。
	 */
	private String name;

	/** 日本語題名：applications.name_ja。空欄の場合はfooter準拠のnameを表示する。 */
	private String nameJa = "";

	/** 名称順に使用する読み。漢字のコード順ではなく、あいうえお順で並べるために保存する。 */
	private String nameReading = "";

	/**
	 * アプリ説明：applications.description。
	 */
	private String description;

	/**
	 * カテゴリ選択項目：DBのcategory_id。
	 */
	private long categoryId;

	/**
	 * 起動URL：DBのlaunch_url。
	 */
	private String launchUrl;

	/** Tomcat版の起動先。空欄の場合は通常版のURLを共用する。 */
	private String launchUrlTomcat = "";

	/**
	 * 現行バージョン：applications.version。
	 */
	private String version;

	/**
	 * 担当部署：applications.department。
	 */
	private String department;

	/**
	 * 開発担当者：applications.developer。
	 */
	private String developer;

	/**
	 * 利用方法：DBのusage_text。
	 */
	private String usageText;

	/**
	 * 更新内容：app_versionsテーブルのchanges。
	 */
	private String changes;

	/**
	 * 一覧の表示順：DBのdisplay_order。
	 */
	private int displayOrder;

	/**
	 * 公開状態：applications.published。trueのアプリだけ一般一覧へ表示。
	 */
	private boolean published;

	/**
	 * アイコンの配色：applications.color。
	 */
	private String color;

	/** プロジェクトの区分。カードの表示用で、公開状態・起動権限とは別に扱う。 */
	private String appKind = "business";

	/** 対象端末。既存アプリはallとし、端末指定によって表示から消さない。 */
	public static final java.util.List<String> DEVICES = java.util.List.of("all", "tablet", "desktop");
	private String deviceTarget = "all";

	public String getDeviceTarget() {
		return deviceTarget;
	}

	public void setDeviceTarget(String value) {
		deviceTarget = value;
	}

	/** 停止理由と停止期間。applications本体とは別テーブルで保持する。 */
	private Maintenance maintenance = new Maintenance(false, null, null, "");

	public Maintenance getMaintenance() {
		return maintenance;
	}

	/**
	 * JSP・DAOからJavaBeanとして扱うための引数なしコンストラクター。
	 */
	public Application() {
	}

	/**
	 * Servletで検証した値をひとまとめにし、DAOへ渡す保存データを構築する。
	 */
	public Application(long id, String name, String description, long categoryId, String launchUrl, String version,
			String department, String developer, String usageText, String changes, int displayOrder, boolean published,
			String color) {
		this.id = id;
		this.name = name;
		this.description = description;
		this.categoryId = categoryId;
		this.launchUrl = launchUrl;
		this.version = version;
		this.department = department;
		this.developer = developer;
		this.usageText = usageText;
		this.changes = changes;
		this.displayOrder = displayOrder;
		this.published = published;
		this.color = color;
	}

	public long getId() {
		return id;
	}

	public void setId(long id) {
		this.id = id;
	}

	public String getName() {
		return name;
	}

	public void setName(String name) {
		this.name = name;
	}

	public String getNameJa() {
		return nameJa;
	}

	public void setNameJa(String nameJa) {
		this.nameJa = nameJa;
	}

	public String getNameReading() {
		return nameReading;
	}

	public void setNameReading(String nameReading) {
		this.nameReading = nameReading;
	}

	public String getDescription() {
		return description;
	}

	public void setDescription(String description) {
		this.description = description;
	}

	public long getCategoryId() {
		return categoryId;
	}

	public void setCategoryId(long categoryId) {
		this.categoryId = categoryId;
	}

	public String getLaunchUrl() {
		return launchUrl;
	}

	public void setLaunchUrl(String launchUrl) {
		this.launchUrl = launchUrl;
	}

	public String getLaunchUrlTomcat() {
		return launchUrlTomcat;
	}

	public void setLaunchUrlTomcat(String launchUrlTomcat) {
		this.launchUrlTomcat = launchUrlTomcat;
	}

	public String getVersion() {
		return version;
	}

	public void setVersion(String version) {
		this.version = version;
	}

	public String getDepartment() {
		return department;
	}

	public void setDepartment(String department) {
		this.department = department;
	}

	public String getDeveloper() {
		return developer;
	}

	public void setDeveloper(String developer) {
		this.developer = developer;
	}

	public String getUsageText() {
		return usageText;
	}

	public void setUsageText(String usageText) {
		this.usageText = usageText;
	}

	public String getChanges() {
		return changes;
	}

	public void setChanges(String changes) {
		this.changes = changes;
	}

	public int getDisplayOrder() {
		return displayOrder;
	}

	public void setDisplayOrder(int displayOrder) {
		this.displayOrder = displayOrder;
	}

	public boolean isPublished() {
		return published;
	}

	public void setPublished(boolean published) {
		this.published = published;
	}

	public String getColor() {
		return color;
	}

	public void setColor(String color) {
		this.color = color;
	}

	public String getAppKind() {
		return appKind;
	}

	public void setAppKind(String appKind) {
		this.appKind = appKind;
	}

	/**
	 * サーバー側で再検証し、不正値の場合はDAOへ渡さない。
	 */
	public static Application from(HttpServletRequest r) {
		// URLは通常の文章とは許可文字が異なるため、専用の検証を通してから保存する。
		String url = Input.normalize(r.getParameter("launch_url"));
		String tomcatUrl = Input.normalize(r.getParameter("launch_url_tomcat"));
		// Web以外のプロジェクトも説明を掲載できるよう、URLの未設定を許可する。
		if (!url.isEmpty())
			UrlPolicy.resolve(url);
		if (!tomcatUrl.isEmpty())
			UrlPolicy.resolve(tomcatUrl);
		String color = Input.text(r.getParameter("color"), "色", 10, true);
		if (!COLORS.contains(color))
			throw new IllegalArgumentException("色を選択してください。");
		Application application = new Application(Input.number(r.getParameter("id"), "ID", 0, Integer.MAX_VALUE),
				Input.freeText(r.getParameter("name"), "アプリ名", 100, true),
				Input.freeText(r.getParameter("description"), "説明", 2000, true),
				Input.number(r.getParameter("category_id"), "カテゴリ", 1, Integer.MAX_VALUE), url,
				Input.text(r.getParameter("version"), "バージョン", 30, true),
				Input.freeText(r.getParameter("department"), "担当部署", 100, false),
				Input.freeText(r.getParameter("developer"), "開発担当者", 100, false),
				Input.freeText(r.getParameter("usage_text"), "利用方法", 2000, false),
				Input.freeText(r.getParameter("changes"), "更新内容", 2000, false),
				(int) Input.number(r.getParameter("display_order"), "表示順", 0, 99999),
				"1".equals(r.getParameter("published")), color);
		String kind = r.getParameter("app_kind") == null ? "business"
				: Input.text(r.getParameter("app_kind"), "アプリ区分", 16, true);
		if (!KINDS.contains(kind)) {
			throw new IllegalArgumentException("アプリ区分を選択してください。");
		}
		application.setAppKind(kind);
		String device = r.getParameter("device_target") == null ? "all"
				: Input.text(r.getParameter("device_target"), "対象端末", 16, true);
		if (!DEVICES.contains(device)) {
			throw new IllegalArgumentException("対象端末を選択してください。");
		}
		application.setDeviceTarget(device);
		application.maintenance = Maintenance.from(r);
		application.setNameReading(Input.reading(r.getParameter("name_reading")));
		application.setNameJa(Input.freeText(r.getParameter("name_ja"), "日本語題名", 100, false));
		application.setLaunchUrlTomcat(tomcatUrl);
		return application;
	}
}
