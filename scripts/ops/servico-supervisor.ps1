# Supervisor do ServicosFacil (servico.atriaon.com.br) - copia versionada.
# A tarefa \Atriaon\ServicoSupervisor (elevada, no logon) roda C:\atriaon-ops\servico-supervisor.ps1;
# ao mudar este arquivo, copiar para la e reiniciar a tarefa (docs/OPERACOES.md).
# Arquivo em ASCII de proposito (PowerShell 5.1 le .ps1 sem BOM como ANSI).
#
# Mantem o next start vivo em restart-loop na porta 3003, so no loopback: a unica
# entrada publica e o Cloudflare Tunnel. Sem isso o app ficava aberto na rede local inteira e o
# cabecalho CF-Connecting-IP podia ser forjado por quem chegasse direto.
#
# NEXT_MANUAL_SIG_HANDLE=1: desativa os handlers SIGTERM/SIGINT automaticos do Next.js, que chamavam
# cleanup()+process.exit(0) quando o processo recebia sinal do ambiente do Task Scheduler (sem TTY).
$ErrorActionPreference = 'Continue'
$root    = 'C:\atriaon\servicos-facil'
$log     = 'C:\atriaon-ops\log\servico.log'
$appLog  = 'C:\atriaon-ops\log\servico-app.log'
$next    = "$root\node_modules\next\dist\bin\next"

function L($m) { "$([DateTime]::Now.ToString('yyyy-MM-dd HH:mm:ss')) $m" | Out-File -FilePath $log -Append -Encoding utf8 }

function Rotacionar([string]$caminho) {
  #acima de 20 MB vira arquivo datado; ficam os 3 mais recentes.
  try {
    if ((Test-Path $caminho) -and ((Get-Item $caminho).Length -gt 20MB)) {
      $carimbo = Get-Date -Format 'yyyyMMdd-HHmmss'
      Move-Item $caminho ($caminho -replace '\.log$', "-$carimbo.log") -ErrorAction Stop
      $base = [IO.Path]::GetFileNameWithoutExtension($caminho)
      Get-ChildItem (Split-Path $caminho) -Filter "$base-2*.log" | Sort-Object LastWriteTime -Descending |
        Select-Object -Skip 3 | Remove-Item -Force -ErrorAction SilentlyContinue
      L "log rotacionado: $caminho"
    }
  } catch { L "falha ao rotacionar $caminho : $($_.Exception.Message)" }
}

L 'servico-supervisor start'

while ($true) {
  Rotacionar $appLog
  Rotacionar $log
  L 'starting next start -p 3003 -H 127.0.0.1'
  $env:NODE_ENV = 'production'
  $env:NEXT_MANUAL_SIG_HANDLE = '1'
  Push-Location $root
  & node $next start -p 3003 -H 127.0.0.1 *>> $appLog
  Pop-Location
  L "next exited code=$LASTEXITCODE - restart in 5s"
  Start-Sleep -Seconds 5
}
