package servlet;

import java.io.IOException;
import java.sql.SQLException;

import javax.servlet.http.HttpServlet;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;

import dao.HubDao;
import service.UpdateNotice;
import util.View;

/** 案内エージェントへ公開アプリの情報だけを渡す。質問文や会話履歴をサーバーへ保存しない。 */
public class AgentApps extends HttpServlet {
	private static final long serialVersionUID = 1L;

	/** 検索の対象データを返す読み取り専用処理。入力された質問はブラウザー内で照合する。 */
	@Override
	protected void doGet(HttpServletRequest request, HttpServletResponse response) throws IOException {
		response.setContentType("application/json; charset=UTF-8");
		try {
			StringBuilder json = new StringBuilder("{\"apps\":[");
			boolean first = true;
			for (var app : new HubDao().apps(false, "", 0, "name")) {
				if (!first)
					json.append(',');
				first = false;
				json.append("{\"id\":").append(UpdateNotice.json(View.s(app, "id"))).append(",\"title\":")
						.append(UpdateNotice.json(View.title(app)));
				for (String field : java.util.List.of("name", "description", "category_name")) {
					json.append(',').append(UpdateNotice.json(field)).append(':')
							.append(UpdateNotice.json(View.s(app, field)));
				}
				// 起動可否はこのWorkHubの通常版・Tomcat版のURL選択と同じ条件で判定する。
				json.append(",\"maintenance\":").append(UpdateNotice.json(View.maintenanceLabel(app)));
				json.append(",\"canLaunch\":").append(View.canLaunch(app, request.getContextPath())).append('}');
			}
			response.getWriter().write(json.append("]}").toString());
		} catch (SQLException e) {
			getServletContext().log("WorkHub：案内用のアプリ情報を取得できませんでした。", e);
			response.setStatus(503);
			response.getWriter().write("{\"apps\":[],\"unavailable\":true}");
		}
	}
}
