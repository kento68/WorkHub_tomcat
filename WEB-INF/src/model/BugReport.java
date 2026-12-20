package model;

import java.io.Serializable;
import java.util.List;

import javax.servlet.http.HttpServletRequest;

import util.Input;

/** 不具合報告の確認・メールで共用する検証済み入力。セッション内だけで保持し、DBへは保存しない。 */
public record BugReport(String steps, String expected, String actual, String impact) implements Serializable {

	private static final long serialVersionUID = 1L;
	/** 他の問い合わせ種別へ、不具合専用の情報を引き継がないための共通の空データ。 */
	public static final BugReport EMPTY = new BugReport("", "", "", "");
	/** 画面とサーバーの両方で同じ選択肢を使用し、任意の値の混入を防ぐ。 */
	public static final List<String> IMPACTS = List.of("業務停止(代替手段なし)", "一部の作業に支障", "代替手段で継続可能", "影響は未確認");

	/** 不具合報告時だけ4項目を必須にする。他の種別のメールへ古い不具合情報を混ぜない。 */
	public static BugReport from(HttpServletRequest request, String type) {
		if (!"不具合報告".equals(type))
			return EMPTY;
		// ------------------------------------------------------------
		// 処理概要：不具合報告を確認画面へ渡す前に正規化・検証する
		// 目的 ：状況の記載漏れと表記ゆれを防ぎ、不正な文字をメールへ引き継がない
		// 処理内容：段落を保持して半角変換・前後空白除去・文字数・選択肢を確認する
		// ------------------------------------------------------------
		String steps = Input.multiline(request.getParameter("bug_steps"), "発生手順", 1500);
		String expected = Input.multiline(request.getParameter("bug_expected"), "期待した結果", 1000);
		String actual = Input.multiline(request.getParameter("bug_actual"), "実際の結果", 1500);
		String impact = Input.text(request.getParameter("bug_impact"), "業務への影響", 40, true);
		if (!IMPACTS.contains(impact))
			throw new IllegalArgumentException("業務への影響は一覧から選択してください。");
		return new BugReport(steps, expected, actual, impact);
	}

	/** 改行を含む本文だけに追加する。メールヘッダーとして扱わない。 */
	public String mailBody() {
		return steps.isEmpty() ? ""
				: "【発生手順】\n" + steps + "\n\n【期待した結果】\n" + expected + "\n\n【実際の結果】\n" + actual + "\n\n【業務への影響】\n"
						+ impact + "\n\n";
	}
}
