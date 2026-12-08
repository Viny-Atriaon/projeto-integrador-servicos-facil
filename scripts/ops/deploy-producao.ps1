# Deploy de producao do ServicosFacil (ADR-002, docs/OPERACOES.md).
# Arquivo em ASCII de proposito: o PowerShell 5.1 le .ps1 sem BOM como ANSI e estraga acentos.
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts\ops\deploy-producao.ps1
#   ... -Rollback        volta para a build anterior (.next-anterior / node_modules-anterior)
#
# A producao (C:\atriaon\servicos-facil) so e tocada no fim. Tudo e preparado em C:\atriaon\sf-build,
# um worktree do mesmo repositorio:
#   1. trava contra execucao dupla + smoke "antes"
#   2. worktree no commit novo da main; .env.local copiado da producao (NEXT_PUBLIC_* entra na build)
#   3. dependencias: lockfile igual -> juncao para o node_modules da producao (so leitura);
#      lockfile mudou -> npm ci no worktree (o npm ci apaga o node_modules antes: nunca na producao)
#   4. next build no worktree, prioridade baixa, com o site no ar
#   5. producao: git merge --ff-only (o app nao le o src em execucao, so o .next)
#   6. AdminExec (o app roda elevado): para o app, troca .next (e node_modules se mudou); o
#      supervisor sobe de novo em ~5 s
#   7. smoke "depois" com os mesmos status do "antes"; senao volta sozinho e desfaz o merge
param([switch]$Rollback)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$root  = 'C:\atriaon\servicos-facil'
$build = 'C:\atriaon\sf-build'
$ops   = 'C:\atriaon-ops'
$base  = 'http://127.0.0.1:3003'
$rotas = @('/', '/planos', '/login', '/cadastro', '/termos', '/robots.txt', '/sitemap.xml',
           '/api/health', '/api/planos', '/super-admin', '/dashboard')

function Log([string]$m) { Write-Host ("{0} {1}" -f (Get-Date -Format 'HH:mm:ss'), $m) }

function Invoke-Git([string]$dir, [string[]]$argumentos) {
  # O git escreve progresso e aviso de CRLF no stderr; no PS 5.1 isso viraria erro fatal com
  # ErrorActionPreference=Stop. Aqui so o codigo de saida decide.
  $antes = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try { $saida = & git.exe -C $dir @argumentos 2>$null; $codigo = $LASTEXITCODE } finally { $ErrorActionPreference = $antes }
  if ($codigo -ne 0) { throw "git $($argumentos -join ' ') terminou com codigo $codigo" }
  return $saida
}

function Rodar-Baixa([string]$dir, [string]$exe, [string]$argumentos) {
  # Prioridade baixa: este PC e o servidor de producao de varios sistemas.
  $p = Start-Process -FilePath $exe -ArgumentList $argumentos -WorkingDirectory $dir -PassThru -NoNewWindow
  # PS 5.1: sem ler o Handle antes do processo terminar, ExitCode volta vazio (e vazio -ne 0).
  $null = $p.Handle
  $p.PriorityClass = 'BelowNormal'
  $p.WaitForExit()
  if ($p.ExitCode -ne 0) { throw "$exe $argumentos terminou com codigo $($p.ExitCode)" }
}

function E-Juncao([string]$caminho) {
  if (-not (Test-Path $caminho)) { return $false }
  return [bool]((Get-Item $caminho -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)
}

function Remover-Juncao([string]$caminho) {
  # Remove-Item numa juncao pode apagar o CONTEUDO do destino no PS 5.1; rmdir tira so o link.
  if (E-Juncao $caminho) { cmd /c rmdir "$caminho" | Out-Null }
}

function Smoke {
  $r = [ordered]@{}
  foreach ($rota in $rotas) {
    try {
      $resp = Invoke-WebRequest -Uri ($base + $rota) -UseBasicParsing -MaximumRedirection 0 -TimeoutSec 60 -ErrorAction Stop
      $r[$rota] = [int]$resp.StatusCode
    } catch {
      # StrictMode: nem toda excecao tem .Response (timeout de DNS, por exemplo)
      $prop = $_.Exception.PSObject.Properties['Response']
      if ($prop -and $prop.Value) { $r[$rota] = [int]$prop.Value.StatusCode } else { $r[$rota] = 0 }
    }
  }
  return $r
}

function Redirects-Para-Localhost {
  # redirect com destino local quebra o visitante. Confere pelo dominio publico.
  $ruins = @()
  foreach ($rota in @('/dashboard', '/admin', '/super-admin')) {
    try {
      $null = Invoke-WebRequest -Uri ('https://servico.atriaon.com.br' + $rota) -UseBasicParsing -MaximumRedirection 0 -TimeoutSec 30 -ErrorAction Stop
    } catch {
      $prop = $_.Exception.PSObject.Properties['Response']
      if ($prop -and $prop.Value) {
        $loc = [string]$prop.Value.Headers['Location']
        if ($loc -match 'localhost|127\.0\.0\.1') { $ruins += "$rota -> $loc" }
      }
    }
  }
  return $ruins
}

function Esperar-App([int]$segundos) {
  $limite = (Get-Date).AddSeconds($segundos)
  while ((Get-Date) -lt $limite) {
    try {
      $null = Invoke-WebRequest -Uri ($base + '/robots.txt') -UseBasicParsing -TimeoutSec 5 -ErrorAction Stop
      return $true
    } catch { Start-Sleep -Seconds 2 }
  }
  return $false
}

function Executar-Elevado([string]$script, [int]$segundos = 300) {
  # So a tarefa \Atriaon\AdminExec (elevada) consegue parar o app. Ela consome
  # C:\atriaon-ops\job.ps1 e escreve job.out/job.done.
  $job = Join-Path $ops 'job.ps1'
  $done = Join-Path $ops 'job.done'
  # Outro sistema pode estar usando o AdminExec (ele e compartilhado): espera ate 5 min a vez dele.
  $vez = (Get-Date).AddMinutes(5)
  while ((Test-Path $job) -and ((Get-Date) -lt $vez)) { Start-Sleep -Seconds 3 }
  if (Test-Path $job) { throw 'ja existe um job.ps1 pendente no AdminExec ha mais de 5 min' }
  Remove-Item $done -Force -ErrorAction SilentlyContinue
  [IO.File]::WriteAllText($job, $script, [Text.Encoding]::ASCII)
  Start-ScheduledTask -TaskPath '\Atriaon\' -TaskName 'AdminExec'
  $limite = (Get-Date).AddSeconds($segundos)
  while (-not (Test-Path $done)) {
    if ((Get-Date) -gt $limite) { throw 'AdminExec nao respondeu a tempo' }
    Start-Sleep -Seconds 1
  }
  $saida = Get-Content (Join-Path $ops 'job.out') -Raw -ErrorAction SilentlyContinue
  if ($saida) { Write-Host $saida.Trim() }
  if ((Get-Content $done -Raw) -notmatch 'EXIT=0') { throw 'passo elevado falhou no AdminExec' }
}

# Parar o app e trocar as pastas. Com o app parado nada fica preso nos arquivos; o supervisor so
# religa 5 s depois do processo sair, tempo de sobra para as renomeacoes (instantaneas no mesmo disco).
$trocaScript = @'
$ErrorActionPreference = 'Stop'
$root = 'C:\atriaon\servicos-facil'
$build = 'C:\atriaon\sf-build'
$trocarModulos = __TROCAR_MODULOS__
# Apagar milhares de arquivos leva minutos neste disco: os restos do deploy anterior so mudam de
# nome aqui (instantaneo) e sao apagados por um processo separado depois da troca.
$lixo = @()
foreach ($velho in @("$root\.next-anterior", "$root\node_modules-anterior")) {
  if (Test-Path $velho) {
    $novoNome = (Split-Path $velho -Leaf) + '-lixo-' + (Get-Date -Format 'yyyyMMddHHmmss')
    Rename-Item $velho $novoNome
    $lixo += (Join-Path $root $novoNome)
  }
}
$pids = @(Get-NetTCPConnection -LocalPort 3003 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique)
foreach ($p in $pids) { Stop-Process -Id $p -Force -ErrorAction SilentlyContinue }
Start-Sleep -Milliseconds 600
Rename-Item "$root\.next" '.next-anterior'
Move-Item "$build\.next" "$root\.next"
if ($trocarModulos) {
  Rename-Item "$root\node_modules" 'node_modules-anterior'
  Move-Item "$build\node_modules" "$root\node_modules"
}
foreach ($l in $lixo) { Start-Process cmd.exe -ArgumentList '/c', "rmdir /s /q `"$l`"" -WindowStyle Hidden }
"troca feita (node_modules trocado: $trocarModulos); supervisor religa o app em ~5 s"
'@

$voltaScript = @'
$ErrorActionPreference = 'Stop'
$root = 'C:\atriaon\servicos-facil'
if (-not (Test-Path "$root\.next-anterior\BUILD_ID")) { throw 'sem .next-anterior para voltar' }
$pids = @(Get-NetTCPConnection -LocalPort 3003 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique)
foreach ($p in $pids) { Stop-Process -Id $p -Force -ErrorAction SilentlyContinue }
Start-Sleep -Milliseconds 600
foreach ($velho in @("$root\.next-falhou", "$root\node_modules-falhou")) {
  if (Test-Path $velho) { Rename-Item $velho ((Split-Path $velho -Leaf) + '-lixo-' + (Get-Date -Format 'yyyyMMddHHmmss')) }
}
Rename-Item "$root\.next" '.next-falhou'
Rename-Item "$root\.next-anterior" '.next'
if (Test-Path "$root\node_modules-anterior") {
  Rename-Item "$root\node_modules" 'node_modules-falhou'
  Rename-Item "$root\node_modules-anterior" 'node_modules'
}
"voltou para a build anterior"
'@

$travaDir = Join-Path $ops 'locks'
New-Item -ItemType Directory -Force $travaDir | Out-Null
$trava = [IO.File]::Open((Join-Path $travaDir 'servico-deploy.lock'), 'OpenOrCreate', 'ReadWrite', 'None')
$script:mergeSemTroca = $false
try {
  Log 'smoke antes'
  $antes = Smoke
  $antes.GetEnumerator() | ForEach-Object { Log ("  {0,-14} {1}" -f $_.Key, $_.Value) }

  $anterior = ([string](Invoke-Git $root @('rev-parse', 'HEAD'))).Trim()
  if ($Rollback) {
    Executar-Elevado $voltaScript
  } else {
    if (Invoke-Git $root @('status', '--porcelain', '--untracked-files=no')) { throw 'pasta de producao tem alteracao local: nao faco deploy por cima' }
    $null = Invoke-Git $root @('fetch', 'origin', 'main')
    $novo = ([string](Invoke-Git $root @('rev-parse', 'origin/main'))).Trim()
    Log "codigo: $anterior -> $novo"
    if ($anterior -eq $novo) { Log 'nada novo na main'; return }

    # 2. worktree de build no commit novo
    if (-not (Test-Path "$build\.git")) {
      $null = Invoke-Git $root @('worktree', 'add', '--detach', $build, $novo)
    } else {
      $null = Invoke-Git $build @('checkout', '--detach', '--force', $novo)
    }
    Copy-Item "$root\.env.local" "$build\.env.local" -Force
    if (Test-Path "$build\.next") { cmd /c rmdir /s /q "$build\.next" | Out-Null }

    # 3. dependencias
    $lockMudou = [bool](Invoke-Git $root @('diff', '--name-only', $anterior, $novo, '--', 'package-lock.json'))
    Remover-Juncao "$build\node_modules"
    if ($lockMudou) {
      Log 'package-lock mudou: npm ci no worktree (prioridade baixa)'
      if (Test-Path "$build\node_modules") { cmd /c rmdir /s /q "$build\node_modules" | Out-Null }
      Rodar-Baixa $build 'npm.cmd' 'ci'
    } else {
      cmd /c mklink /J "$build\node_modules" "$root\node_modules" | Out-Null
    }

    # 4. build
    Log 'next build no worktree (o site segue no ar)'
    $env:NEXT_TELEMETRY_DISABLED = '1'
    Rodar-Baixa $build 'node.exe' 'node_modules\next\dist\bin\next build'
    if (-not (Test-Path "$build\.next\BUILD_ID")) { throw 'build terminou sem BUILD_ID' }
    if (-not $lockMudou) { Remover-Juncao "$build\node_modules" }

    # 5. codigo na producao (o app em execucao so le o .next)
    $null = Invoke-Git $root @('merge', '--ff-only', $novo)
    $script:mergeSemTroca = $true

    # 6. troca
    Log 'troca de versao (AdminExec)'
    Executar-Elevado ($trocaScript.Replace('__TROCAR_MODULOS__', $(if ($lockMudou) { '$true' } else { '$false' })))
    $script:mergeSemTroca = $false
  }

  Start-Sleep -Seconds 6
  if (-not (Esperar-App 180)) { Log 'app nao voltou a responder em 180 s' }
  Log 'smoke depois'
  $depois = Smoke
  $depois.GetEnumerator() | ForEach-Object { Log ("  {0,-14} {1}" -f $_.Key, $_.Value) }
  $diferencas = @($rotas | Where-Object { $antes[$_] -ne $depois[$_] })
  $locais = @(Redirects-Para-Localhost)
  if ($locais.Count -gt 0) { Log ("REDIRECT PARA LOCALHOST: " + ($locais -join '; ')); $diferencas += 'location' }
  if ($diferencas.Count -gt 0) {
    Log ("PARIDADE QUEBRADA em: " + ($diferencas -join ', '))
    if (-not $Rollback) {
      Log 'voltando para a build anterior'
      Executar-Elevado $voltaScript
      $null = Invoke-Git $root @('reset', '--keep', $anterior)
      $null = Esperar-App 180
      Log "build e codigo anteriores de volta ($anterior); corrigir na develop antes de tentar de novo"
    }
    exit 1
  }
  Log 'deploy ok: paridade igual antes/depois'
} catch {
  # Sem este catch, a excecao escapa do redirecionamento e o log fica mudo (aconteceu em 2026-11-15).
  Log ("FALHOU: " + $_.Exception.Message)
  Log ("  em: " + $_.InvocationInfo.PositionMessage.Split("`n")[0])
  # Codigo novo na pasta mas troca nao feita: volta o codigo para casar com a build em uso
  # (2026-11-16: AdminExec ocupado por outro sistema deixou main nova com .next antigo).
  if ($script:mergeSemTroca) {
    try {
      $null = Invoke-Git $root @('reset', '--keep', $anterior)
      Log "codigo da producao voltou para $anterior (a build em uso e a anterior)"
    } catch { Log ("nao consegui voltar o codigo: " + $_.Exception.Message) }
  }
  exit 1
} finally {
  $trava.Close()
}
