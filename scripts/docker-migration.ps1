# Internal migration helper. Secrets are read from the existing containers and
# written only to the approved temp directory, never into the repository.
$docker = 'C:\Program Files\Docker\Docker\resources\bin\docker.exe'
$tempDir = 'C:\Users\Admin\AppData\Local\Temp\opencode\optionlens-migration'
New-Item -ItemType Directory -Path $tempDir -Force | Out-Null

function Read-EnvMap($container) {
  $lines = & $docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' $container
  $map = @{}
  foreach ($line in $lines) {
    if ($line -match '^([^=]+)=(.*)$') { $map[$Matches[1]] = $Matches[2] }
  }
  return $map
}

$mongo = Read-EnvMap 'optionlens-mongo'
$pg = Read-EnvMap 'optionlens-postgres'

$creds = [ordered]@{
  POSTGRES_USER = $pg['POSTGRES_USER']
  POSTGRES_PASSWORD = $pg['POSTGRES_PASSWORD']
  POSTGRES_DB = $pg['POSTGRES_DB']
  MONGO_INITDB_ROOT_USERNAME = $mongo['MONGO_INITDB_ROOT_USERNAME']
  MONGO_INITDB_ROOT_PASSWORD = $mongo['MONGO_INITDB_ROOT_PASSWORD']
}
$creds | ConvertTo-Json | Set-Content -Path (Join-Path $tempDir 'creds.json') -Encoding utf8
Write-Output ('Credential keys captured: ' + (($creds.Keys | Sort-Object) -join ', '))
Write-Output ('Temp directory: ' + $tempDir)
