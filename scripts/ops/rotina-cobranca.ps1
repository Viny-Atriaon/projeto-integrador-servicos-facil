# Rotina diaria da cobranca recorrente (tarefa \Atriaon\ServicoRotinaCobranca, 04:30).
# Arquivo em ASCII de proposito (PowerShell 5.1 le .ps1 sem BOM como ANSI).
# Chama POST /api/interno/cobranca/rotina direto no app local (sem passar pela Cloudflare) com o segredo
# ROTINA_SEGREDO. O log e o sinal de vida checado pela auditoria diaria.
$ErrorActionPreference = 'Continue'
$log = 'C:\atriaon-ops\log\servico-rotina.log'
$segredo = (Get-Content 'C:\atriaon-ops\secrets\servico-rotina.txt' -Raw).Trim()
function L($m) { "$([DateTime]::Now.ToString('yyyy-MM-dd HH:mm:ss')) $m" | Out-File -FilePath $log -Append -Encoding utf8 }

try {
  $r = Invoke-WebRequest -Uri 'http://127.0.0.1:3003/api/interno/cobranca/rotina' -Method Post -UseBasicParsing `
       -Headers @{ 'x-rotina-segredo' = $segredo } -TimeoutSec 600
  L "OK $($r.StatusCode) $($r.Content)"
  exit 0
} catch {
  $codigo = if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { 0 }
  L "ERRO $codigo $($_.Exception.Message)"
  exit 1
}
