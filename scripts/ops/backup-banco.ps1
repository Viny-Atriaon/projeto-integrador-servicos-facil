# Backup diario do banco do ServicosFacil (Supabase Cloud).
# Arquivo em ASCII de proposito (PowerShell 5.1 le .ps1 sem BOM como ANSI).
#
# pg_dump em formato custom (ja comprimido) num container descartavel postgres:17.6-alpine, pelo
# pooler IPv4 do Supabase (o host direto so tem IPv6, que o Docker Desktop nao alcanca) -> cifra
# AES-256-CBC/PBKDF2 com a chave em C:\atriaon-ops\servico-backup.key -> apaga o dump em claro ->
# sobe pro Google Drive -> retencao 7 diarios + 4 semanais (local e Drive) -> confere o resultado.
#
# Restaurar (docs/OPERACOES.md > Backup):
#   openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 -in X.dump.enc -out X.dump -pass file:servico-backup.key
#   pg_restore --no-owner --no-privileges -d <banco> X.dump
param([switch]$SemUpload)

$ErrorActionPreference = 'Continue'
$Dir       = 'C:\atriaon-ops\backups\servico'
$Tmp       = Join-Path $Dir 'tmp'
$Log       = 'C:\atriaon-ops\log\servico-backup.log'
$Segredos  = 'C:\atriaon-ops\secrets\servicos-facil-supabase.txt'
$KeyFile   = 'C:\atriaon-ops\servico-backup.key'
$OpenSSL   = 'C:\Program Files\Git\mingw64\bin\openssl.exe'
$Rclone    = 'C:\atriaon-ops\bin\rclone.exe'
$RcloneCfg = 'C:\atriaon-ops\rclone.conf'
$Remote    = 'gdrive:Atriaon-Backups/servico-db'
$Pooler    = 'aws-1-us-east-2.pooler.supabase.com'
$Imagem    = 'postgres:17.6-alpine'
$MinBytes  = 50KB
$Diarios   = 7
$Semanais  = 4

function L($m) { "$([DateTime]::Now.ToString('yyyy-MM-dd HH:mm:ss')) [servico] $m" | Out-File -FilePath $Log -Append -Encoding utf8 }
function Falhar($m) { L "ERRO: $m"; Get-ChildItem $Tmp -Filter '*.dump' -ErrorAction SilentlyContinue | Remove-Item -Force; exit 1 }

if (-not (Test-Path $KeyFile)) { Falhar "chave de criptografia ausente ($KeyFile)" }
if (-not (Test-Path $Segredos)) { Falhar "arquivo de credenciais ausente ($Segredos)" }
New-Item -ItemType Directory -Force -Path $Tmp | Out-Null

$txt = Get-Content $Segredos -Raw
$ref = [regex]::Match($txt, 'Reference ID\s*:\s*(\S+)').Groups[1].Value
$senha = [regex]::Match($txt, 'DB password\s*:\s*(\S+)').Groups[1].Value
if (-not $ref -or -not $senha) { Falhar 'nao achei ref/senha no arquivo de credenciais' }

$ts = Get-Date -Format 'yyyyMMdd-HHmmss'
$plano = "servico-$ts.dump"
$cifrado = "$plano.enc"
$planoHost = Join-Path $Tmp $plano
$destino = Join-Path $Dir $cifrado

# 1. dump (ate 3 tentativas: a conexao com o Supabase oscila de vez em quando)
$ok = $false
for ($i = 1; $i -le 3 -and -not $ok; $i++) {
  $env:PGPASSWORD = $senha
  & docker run --rm --memory 256m --cpus 0.5 -e PGPASSWORD -v "${Tmp}:/out" $Imagem `
      pg_dump -h $Pooler -p 5432 -U "postgres.$ref" -d postgres -Fc --no-owner --no-privileges `
      -n public -n auth -n storage -n ops -f "/out/$plano" 2>> $Log
  $codigo = $LASTEXITCODE
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
  if ($codigo -eq 0 -and (Test-Path $planoHost)) { $ok = $true } else { L "tentativa $i do pg_dump falhou (exit $codigo)"; Start-Sleep -Seconds (20 * $i) }
}
if (-not $ok) { Falhar 'pg_dump falhou 3 vezes' }

# 2. sanidade antes de qualquer coisa (dump pequeno demais = algo errado)
$tamanho = (Get-Item $planoHost).Length
if ($tamanho -lt $MinBytes) { Falhar "dump suspeito ($tamanho bytes)" }
$cabeca = [Text.Encoding]::ASCII.GetString([IO.File]::ReadAllBytes($planoHost)[0..4])
if ($cabeca -ne 'PGDMP') { Falhar 'dump sem cabecalho PGDMP' }

# 3. cifra e apaga o claro (nunca fica dump sem cifra no disco)
& $OpenSSL enc -aes-256-cbc -pbkdf2 -iter 100000 -salt -in $planoHost -out $destino -pass "file:$KeyFile" 2>> $Log
$encOk = ($LASTEXITCODE -eq 0) -and (Test-Path $destino) -and ((Get-Item $destino).Length -gt 0)
Remove-Item $planoHost -Force -ErrorAction SilentlyContinue
if (-not $encOk) { Remove-Item $destino -Force -ErrorAction SilentlyContinue; Falhar 'criptografia falhou' }
$magic = [Text.Encoding]::ASCII.GetString([IO.File]::ReadAllBytes($destino)[0..7])
if ($magic -ne 'Salted__') { Remove-Item $destino -Force; Falhar 'arquivo cifrado sem cabecalho do openssl' }
L ("OK local cifrado: $cifrado (" + [math]::Round((Get-Item $destino).Length / 1KB, 1) + " KB; dump $([math]::Round($tamanho / 1KB, 1)) KB)")

# 4. Drive
$driveOk = $false
if (-not $SemUpload) {
  & $Rclone --config $RcloneCfg copy $destino $Remote *>> $Log
  if ($LASTEXITCODE -eq 0) { $driveOk = $true; L "OK Drive: $cifrado" } else { L "ERRO upload Drive (exit $LASTEXITCODE)" }
}

# 5. retencao: os $Diarios mais recentes + o mais recente de cada uma das $Semanais semanas anteriores
function Manter([string[]]$nomes) {
  $ordenados = @($nomes | Sort-Object -Descending)
  $manter = New-Object System.Collections.Generic.HashSet[string]
  $ordenados | Select-Object -First $Diarios | ForEach-Object { [void]$manter.Add($_) }
  $semanas = @{}
  foreach ($n in ($ordenados | Select-Object -Skip $Diarios)) {
    $m = [regex]::Match($n, 'servico-(\d{8})-')
    if (-not $m.Success) { continue }
    $d = [datetime]::ParseExact($m.Groups[1].Value, 'yyyyMMdd', $null)
    $semana = $d.AddDays(-[int]$d.DayOfWeek).ToString('yyyyMMdd')
    if (-not $semanas.ContainsKey($semana) -and $semanas.Count -lt $Semanais) { $semanas[$semana] = $n; [void]$manter.Add($n) }
  }
  return $manter
}
$locais = @(Get-ChildItem $Dir -Filter 'servico-*.dump.enc' | ForEach-Object Name)
$manterLocal = Manter $locais
foreach ($n in $locais) { if (-not $manterLocal.Contains($n)) { Remove-Item (Join-Path $Dir $n) -Force; L "retencao local: removido $n" } }
if ($driveOk) {
  $remotos = @(& $Rclone --config $RcloneCfg lsf --files-only $Remote 2>$null | Where-Object { $_ -like 'servico-*.dump.enc' })
  $manterRemoto = Manter $remotos
  foreach ($n in $remotos) { if (-not $manterRemoto.Contains($n)) { & $Rclone --config $RcloneCfg deletefile "$Remote/$n" *>> $Log; L "retencao Drive: removido $n" } }
}

# 6. verificacao: nenhum dump em claro sobrou; o mais recente e de hoje e cifrado
$claros = @(Get-ChildItem $Dir -Recurse -Include '*.dump', '*.sql', '*.sql.gz' -ErrorAction SilentlyContinue)
if ($claros.Count -gt 0) { Falhar ("arquivo em claro na pasta de backup: " + ($claros.Name -join ', ')) }
if (-not $SemUpload -and -not $driveOk) { exit 1 }
L 'backup completo'
exit 0
