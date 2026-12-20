<%-- 利用状況画面：stats属性の起動集計を表示する。 --%>

<%@ include file="../header.jspf" %>

<div class="page-heading">
	<div>
		<p class="eyebrow">ADMINISTRATION</p>
		<h1>管理者メニュー</h1>
	</div><a class="button primary" href="<%= ctx %>/admin/app-edit">＋ アプリ新規登録</a>
</div>

<%@ include file="nav.jspf" %>

<%
	var stats = (List<Map<String, Object>>) request.getAttribute("stats");
	long total = 0, today = 0;
	for (var row : stats) {
		total += ((Number) row.get("total")).longValue();
		today += ((Number) row.get("today")).longValue();
	}
%>

<div class="stat-grid">
	<section class="panel"><span>登録アプリ</span><strong><%= stats.size() %><small>件</small></strong></section>
	<section class="panel"><span>本日の起動</span><strong><%= today %><small>回</small></strong></section>
	<section class="panel"><span>累計起動</span><strong><%= total %><small>回</small></strong></section>
</div>
<section class="panel">
	<h2>アプリ利用状況</h2>
	<p class="muted">Hubの「開く」ボタンからの起動回数です。ショートカットからの直接起動は含みません。</p>
	<div class="table-scroll">
		<table>
			<thead>
				<tr>
					<th>アプリ名</th>
					<th>公開状態</th>
					<th>本日</th>
					<th>累計</th>
					<th>最終起動</th>
				</tr>
			</thead>
			<tbody>

								<%
									for (var row : stats) {
								%>

				<tr>
					<td><a href="<%= ctx %>/admin/app-edit?id=<%= row.get("id") %>"><%= View.h(row.get("name")) %></a>
					</td>
					<td><%= View.yes(row.get("published")) ? "公開中" : "非公開" %></td>
					<td><%= row.get("today") %></td>
					<td><%= row.get("total") %></td>
					<td><%= View.h(row.get("last_launch")) %></td>
				</tr>

								<%
									}
								%>

			</tbody>
		</table>
	</div>
</section>

<%@ include file="../footer.jspf" %>
