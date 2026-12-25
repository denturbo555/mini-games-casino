@echo off
cd /d "%~dp0"

for /f "delims=" %%P in ('powershell -NoProfile -Command "$p=8890; while($p -lt 8930){ try{ $r=Invoke-WebRequest -Uri ('http://127.0.0.1:'+$p+'/index.html') -UseBasicParsing -TimeoutSec 1 -ErrorAction Stop; if($r.Content -match 'Subway Cash'){ ('REUSE:'+$p); exit 0 } }catch{}; try{ $l=[Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,$p); $l.Start(); $l.Stop(); ('NEW:'+$p); exit 0 }catch{ $p++ } }"') do set "RES=%%P"

if "%RES:~0,6%"=="REUSE:" (
    set "PORT=%RES:~6%"
    start "" "http://127.0.0.1:%PORT%/"
    exit /b 0
)

if "%RES:~0,4%"=="NEW:" (
    set "PORT=%RES:~4%"
) else (
    set "PORT=8890"
)

python -c "import http.server, sys; sys.exit(0)" >nul 2>&1
if %errorlevel%==0 (
    start "Subway Cash Server" /min python -c "import http.server; h=http.server.SimpleHTTPRequestHandler; h.extensions_map.update({'.js':'application/javascript; charset=utf-8','.mjs':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.glb':'model/gltf-binary'}); http.server.ThreadingHTTPServer(('127.0.0.1', %PORT%), h).serve_forever()"
) else (
    start "Subway Cash Server" /min powershell -NoProfile -ExecutionPolicy Bypass -Command "$root=(Get-Location).Path; $l=[System.Net.HttpListener]::new(); $l.Prefixes.Add('http://127.0.0.1:%PORT%/'); $l.Start(); $m=@{'.html'='text/html; charset=utf-8';'.js'='application/javascript; charset=utf-8';'.mjs'='application/javascript; charset=utf-8';'.css'='text/css; charset=utf-8';'.glb'='model/gltf-binary';'.png'='image/png';'.mp3'='audio/mpeg';'.wav'='audio/wav'}; while($l.IsListening){ $c=$l.GetContext(); $p=$c.Request.Url.LocalPath.TrimStart('/'); if(!$p){$p='index.html'}; $f=Join-Path $root ($p -replace '/','\\'); if(Test-Path $f -PathType Leaf){ $e=[IO.Path]::GetExtension($f).ToLower(); $c.Response.ContentType=if($m.ContainsKey($e)){$m[$e]}else{'application/octet-stream'}; $b=[IO.File]::ReadAllBytes($f); $c.Response.ContentLength64=$b.Length; $c.Response.OutputStream.Write($b,0,$b.Length) } else { $c.Response.StatusCode=404 }; $c.Response.Close() }"
)

powershell -NoProfile -Command "for($i=0;$i -lt 25;$i++){ try{$t=[Net.Sockets.TcpClient]::new('127.0.0.1',%PORT%);$t.Close();exit 0}catch{Start-Sleep -Milliseconds 200} }"
start "" "http://127.0.0.1:%PORT%/"
exit /b 0
