package servlet;

import java.io.IOException;
import java.sql.SQLException;

import javax.servlet.http.HttpServlet;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;

import dao.HubDao;
import service.AppUpdateService;
import service.UpdateNotice;
import util.View;

/** 画面を開いている間に新着を取得する公開API。非公開アプリや未来日のお知らせは返さない。 */
public class Updates extends HttpServlet {
	private static final long serialVersionUID = 1L;

	@Override
	protected void doGet(HttpServletRequest request, HttpServletResponse response) throws IOException {
		response.setContentType("application/json; charset=UTF-8");
		try {
			AppUpdateService.check(getServletContext());
			StringBuilder json = new StringBuilder("{\"notices\":[");
			boolean first = true;
			for (var notice : new HubDao().announcements(false)) {
				if (!first)
					json.append(',');
				first = false;
				json.append("{\"id\":").append(UpdateNotice.json(View.s(notice, "id"))).append(",\"revision\":")
						.append(UpdateNotice.json(UpdateNotice.revision(notice))).append(",\"title\":")
						.append(UpdateNotice.json(View.s(notice, "title"))).append('}');
			}
			response.getWriter().write(json.append("]}").toString());
		} catch (SQLException | RuntimeException e) {
			getServletContext().log("WorkHub：更新情報を取得できませんでした。", e);
			response.setStatus(503);
			response.getWriter().write("{\"notices\":[],\"unavailable\":true}");
		}
	}
}
