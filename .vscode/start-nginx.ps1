$ErrorActionPreference = 'Stop'

function Test-ReactSite {
    try {
        $page = Invoke-WebRequest -Uri 'https://dcpcore.com:18443/login' -UseBasicParsing -TimeoutSec 2 -MaximumRedirection 0
        return $page.StatusCode -eq 200 -and $page.Content.Contains('/@vite/client') -and
            $page.Content.Contains('<title>DCPCoreX</title>')
    } catch {
        return $false
    }
}

if (Test-ReactSite) {
    Write-Host 'DCPCoreXWeb: React HTTPS site already running.'
    exit 0
}

$workspacePath = Split-Path -Parent $PSScriptRoot
$configPath = Join-Path $workspacePath '.local/nginx.conf'
if (!(Test-Path -LiteralPath $configPath -PathType Leaf) -or
    !(Select-String -LiteralPath $configPath -Pattern '^\s*listen\s+127\.0\.0\.1:18443\s+ssl\s*;' -Quiet)) {
    throw 'Generate .local/nginx.conf for the Vite development site on 127.0.0.1:18443 as described in README.md.'
}

$nginxPath = $env:DCP_NGINX_EXE
if (!$nginxPath) {
    $nginxPath = (Get-Command nginx.exe -CommandType Application -ErrorAction SilentlyContinue).Source
}
if (!$nginxPath) {
    $nginxPath = 'C:/Work/Install/nginx-1.19.9/nginx-1.19.9/nginx.exe'
}
if (!(Test-Path -LiteralPath $nginxPath -PathType Leaf)) {
    throw 'Set DCP_NGINX_EXE to the installed nginx.exe path.'
}

$statePath = Join-Path $workspacePath '.local/nginx-vscode'
$null = New-Item -ItemType Directory -Force -Path (Join-Path $statePath 'logs'), (Join-Path $statePath 'temp')
$prefix = $statePath.Replace('\', '/') + '/'
& $nginxPath -t -p $prefix -c $configPath
if ($LASTEXITCODE -ne 0) {
    throw 'The React development NGINX configuration failed validation.'
}

$nginx = Start-Process -FilePath $nginxPath -ArgumentList ('-p "{0}" -c "{1}"' -f $prefix, $configPath) -WindowStyle Hidden -PassThru
try {
    for ($attempt = 0; $attempt -lt 12; $attempt++) {
        if ($nginx.HasExited) {
            throw 'NGINX exited before the React HTTPS site was ready. Check .local/nginx-vscode/logs/error.log.'
        }
        if (Test-ReactSite) {
            Write-Host 'DCPCoreXWeb: React HTTPS site ready.'
            exit 0
        }
        Start-Sleep -Milliseconds 250
    }
    throw 'The React HTTPS site did not respond on https://dcpcore.com:18443/login. Check Vite, local hostname resolution, and .local/nginx-vscode/logs/error.log.'
} catch {
    if (!$nginx.HasExited) {
        $pidPath = Join-Path $statePath 'logs/nginx.pid'
        if ((Test-Path -LiteralPath $pidPath) -and (Get-Content -LiteralPath $pidPath -Raw).Trim() -eq [string]$nginx.Id) {
            & $nginxPath -s quit -p $prefix -c $configPath
        } else {
            Stop-Process -InputObject $nginx -ErrorAction SilentlyContinue
        }
    }
    throw
}
