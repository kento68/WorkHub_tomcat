package servlet;

import dao.CharacterSettings;
import dao.TomcatBond;
import dao.UserDAO;
import service.AuthService;
import java.io.IOException;
import java.sql.SQLException;
import javax.servlet.ServletException;
import javax.servlet.http.*;

/** 遊び場専用の認証・個人記録API。管理者権限とは分離する。 */
public final class TomcatProfile extends HttpServlet {
    private static final long serialVersionUID=1L;
    // 管理画面の表示設定が猫を許可している場合のみ利用できる。
    private boolean enabled() throws SQLException { String mode=CharacterSettings.load();return "cat".equals(mode)||"both".equals(mode); }
    private void loginPage(HttpServletRequest r,HttpServletResponse s,String error) throws ServletException,IOException {
        // 入力エラー時も有効な候補を取得し直し、選択とPINの再入力を分ける。
        try {
            r.setAttribute("playUsers", new UserDAO().findPlayUsers());
        } catch (SQLException e) {
            getServletContext().log("WorkHub: 遊び場ログイン候補の取得に失敗しました。", e);
            s.sendError(503, "ユーザーIDの候補を取得できませんでした。");
            return;
        }
        r.setAttribute("loginError", error);
        r.getRequestDispatcher("/WEB-INF/view/tomcat-login.jsp").forward(r, s);
    }
    // セッションの本人確認、有効状態、表示設定を毎回チェックする。
    private void api(HttpServletRequest r,HttpServletResponse s,boolean post) throws IOException,SQLException {
        s.setContentType("application/json;charset=UTF-8");
        Object obj=r.getSession().getAttribute("tomcatUser");
        if(!(obj instanceof UserDAO.Identity user)||!TomcatBond.active(user.id())) {s.setStatus(401);s.getWriter().write("{\"error\":\"login\"}");return;}
        if(!enabled()){s.setStatus(403);s.getWriter().write("{\"error\":\"disabled\"}");return;}
        String event=post?r.getParameter("event"):null;
        if(post&&event==null){s.setStatus(400);return;}
        s.getWriter().write(TomcatBond.state(user.id(),event));
    }
    @Override protected void doGet(HttpServletRequest r,HttpServletResponse s)throws IOException,ServletException{
        try{
            if(r.getServletPath().equals("/tomcat-bond")){api(r,s,false);return;}
            if(!r.getServletPath().equals("/tomcat-login")){s.sendError(405);return;}
            if(!enabled()){s.sendRedirect(r.getContextPath()+"/home");return;}
            if(r.getSession().getAttribute("tomcatUser") instanceof UserDAO.Identity user && TomcatBond.active(user.id())){s.sendRedirect(r.getContextPath()+"/tomcat-play");return;}
            r.getSession().removeAttribute("tomcatUser");loginPage(r,s,null);
        }catch(SQLException e){getServletContext().log("tomcat profile read failed",e);s.sendError(503,"遊びの記録に接続できません。db/update.sql の適用状況を確認してください。");}
    }
    @Override protected void doPost(HttpServletRequest r,HttpServletResponse s)throws IOException,ServletException{
        try{
            switch(r.getServletPath()){
                case "/tomcat-bond" -> api(r,s,true);
                case "/tomcat-logout" -> {r.getSession().invalidate();s.sendRedirect(r.getContextPath()+"/home");}
                case "/tomcat-login" -> {
                    if(!enabled()){s.sendRedirect(r.getContextPath()+"/home");return;}
                    UserDAO.Identity user=AuthService.loginIdentity(r.getParameter("username"),r.getParameter("password"),r.getRemoteAddr(),false);
                    if(user==null){s.setStatus(401);loginPage(r,s,"ID・PINを確認してください。試行制限時は15分後に再試行してください。");return;}
                    // 利用者の切り替え時は旧管理者権限・CSRFトークンを引き継がない。
                    r.getSession().invalidate();r.getSession(true).setAttribute("tomcatUser",user);
                    s.sendRedirect(r.getContextPath()+"/tomcat-play");
                }
                default -> s.sendError(405);
            }
        }catch(IllegalArgumentException e){if(r.getServletPath().equals("/tomcat-login")){s.setStatus(400);loginPage(r,s,"IDとPINを入力してください。");}else s.sendError(400);}
        catch(SQLException e){getServletContext().log("tomcat profile write failed",e);s.sendError(503,"遊びの記録を保存できません。DB接続と db/update.sql の適用状況を確認してください。");}
    }
}
