$docker = 'C:\Program Files\Docker\Docker\resources\bin\docker.exe'
$tempDir = 'C:\Users\Admin\AppData\Local\Temp\opencode\optionlens-migration'
$creds = Get-Content (Join-Path $tempDir 'creds.json') -Raw | ConvertFrom-Json

# PostgreSQL logical backup (plain SQL)
$pgDump = Join-Path $tempDir 'postgres-backup.sql'
& $docker exec optionlens-postgres pg_dump -U $creds.POSTGRES_USER -d $creds.POSTGRES_DB -Fp 2>$null | Set-Content -Path $pgDump -Encoding utf8

# MongoDB logical backup written inside the container, then copied out.
& $docker exec optionlens-mongo sh -c 'rm -rf /tmp/optionlens-backup && mkdir -p /tmp/optionlens-backup' 2>$null | Out-Null
& $docker exec optionlens-mongo mongodump --username $creds.MONGO_INITDB_ROOT_USERNAME --password $creds.MONGO_INITDB_ROOT_PASSWORD --authenticationDatabase admin --out /tmp/optionlens-backup 2>$null | Out-Null
$mongoOut = Join-Path $tempDir 'mongo-backup'
if (Test-Path $mongoOut) { Remove-Item $mongoOut -Recurse -Force }
& $docker cp 'optionlens-mongo:/tmp/optionlens-backup' $mongoOut 2>$null | Out-Null

# Verification
$pgSize = (Get-Item $pgDump).Length
$mongoSize = (Get-ChildItem $mongoOut -Recurse -File | Measure-Object -Property Length -Sum).Sum
$pgHasSchema = (Select-String -Path $pgDump -Pattern 'CREATE TABLE' -Quiet)

$pgTables = & $docker exec optionlens-postgres psql -U $creds.POSTGRES_USER -d $creds.POSTGRES_DB -tAc "SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename" 2>$null
$pgCounts = @{}
foreach ($table in $pgTables) {
  if (-not $table) { continue }
  $count = & $docker exec optionlens-postgres psql -U $creds.POSTGRES_USER -d $creds.POSTGRES_DB -tAc "SELECT COUNT(*) FROM public.`"$table`"" 2>$null
  $pgCounts[$table.Trim()] = [int]$count.Trim()
}

$mongoDbs = & $docker exec optionlens-mongo mongosh --quiet --username $creds.MONGO_INITDB_ROOT_USERNAME --password $creds.MONGO_INITDB_ROOT_PASSWORD --authenticationDatabase admin --eval 'db.adminCommand({listDatabases:1}).databases.map(d=>d.name).join(",")' 2>$null

$before = [ordered]@{
  postgres = $pgCounts
  postgresTables = @($pgTables | Where-Object { $_ } | ForEach-Object { $_.Trim() })
  mongoDatabases = @($mongoDbs | Where-Object { $_ } | ForEach-Object { $_.Trim() })
  backup = [ordered]@{ postgresBytes = $pgSize; postgresHasSchema = $pgHasSchema; mongoBytes = $mongoSize }
}
$before | ConvertTo-Json -Depth 8 | Set-Content (Join-Path $tempDir 'before.json') -Encoding utf8

Write-Output ('PostgreSQL backup bytes: ' + $pgSize + ' / contains schema: ' + $pgHasSchema)
Write-Output ('MongoDB backup bytes: ' + $mongoSize)
Write-Output ('Before-state written to before.json')
