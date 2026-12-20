param(
    [uri]$Origin = 'http://localhost:8080',
    [ValidateSet('Before','After')][string]$Phase = 'After',
    [string]$ExpectedVersion = '',
    [switch]$PlayDisabled
)
$ErrorActionPreference = 'Stop'
if (-not $Origin.IsAbsoluteUri -or $Origin.Scheme -notin @('http','https') -or $Origin.UserInfo -or $Origin.Query -or $Origin.Fragment -or $Origin.AbsolutePath -ne '/') {
    throw 'Originには接続元のURLだけを指定してください。'
}
Add-Type -AssemblyName System.Net.Http
$handler = [Net.Http.HttpClientHandler]::new()
# リダイレクトを自動追跡しないため、未認証時の遷移先を直接確認できる。
$handler.AllowAutoRedirect = $false
$handler.UseCookies = $false
$client = [Net.Http.HttpClient]::new($handler)
$client.Timeout = [TimeSpan]::FromSeconds(10)
$failed = 0
$playTarget = if ($PlayDisabled) {'home'} else {'tomcat-login'}
try {
    Write-Output "WorkHub deployment check ($Phase)"
    foreach ($edition in 'WorkHub','WorkHub_tomcat') {
        $checks = @(
            @{Path='home'; Status=200; Content='page-footer'},
            @{Path='apps'; Status=200; Content='page-footer'},
            @{Path='admin/login'; Status=200; Content='name="password"'},
            @{Path='tomcat-login'; Status=302; Target='home'},
            @{Path='tomcat-play'; Status=302; Target=$playTarget},
            @{Path='tomcat-bond'; Status=401},
            @{Path='admin/dashboard'; Status=302; Target='admin/login'},
            @{Path='admin/deployment'; Status=302; Target='admin/login'}
        )
        if (-not $PlayDisabled) {
            $checks[3] = @{Path='tomcat-login'; Status=200; Content='name="password"'}
        }
        foreach ($check in $checks) {
            $response = $null
            try {
                $url = [uri]::new($Origin,"/$edition/$($check.Path)")
                $response = $client.GetAsync($url).GetAwaiter().GetResult()
                $status = [int]$response.StatusCode
                $ok = $status -eq $check.Status
                if ($ok -and $check.Target) {
                    $redirect = $response.Headers.Location
                    $ok = $null -ne $redirect -and [uri]::new($url,$redirect).Equals([uri]::new($Origin,"/$edition/$($check.Target)"))
                }
                if ($ok -and $check.Content) {
                    $body = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
                    $ok = $body.Contains($check.Content)
                    if ($ok -and $check.Path -eq 'home' -and $ExpectedVersion) {
                        $ok = $body -match ('WorkHub Application Ver:\s*' + [regex]::Escape($ExpectedVersion) + '\s*</p>')
                    }
                }
                if ($ok) { Write-Output "PASS /$edition/$($check.Path) ($status)" }
                else { $failed++; Write-Output "FAIL /$edition/$($check.Path) (HTTP $status; expected $($check.Status), matching content or redirect)" }
            } catch {
                $failed++
                Write-Output "FAIL /$edition/$($check.Path) (timeout or transport error)"
            } finally {
                if ($response) { $response.Dispose() }
            }
        }
    }
} finally {
    $client.Dispose()
}
Write-Output "Failed: $failed"
if ($failed) { exit 1 }
