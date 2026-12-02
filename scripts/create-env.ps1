$tempDir = 'C:\Users\Admin\AppData\Local\Temp\opencode\optionlens-migration'
$creds = Get-Content (Join-Path $tempDir 'creds.json') -Raw | ConvertFrom-Json
$lines = @(
  'NODE_ENV=development',
  'API_PORT=4000',
  'JWT_SECRET=local-development-change-me',
  'RISK_FREE_RATE=0.065',
  'EXPLAIN_PROVIDER=mock',
  'OPENAI_API_KEY=',
  'LLM_BASE_URL=https://api.openai.com/v1',
  'LLM_MODEL=gpt-4o-mini',
  'LLM_TIMEOUT_MS=20000',
  'CORS_ORIGIN=http://localhost:3000',
  "POSTGRES_USER=$($creds.POSTGRES_USER)",
  "POSTGRES_PASSWORD=$($creds.POSTGRES_PASSWORD)",
  "POSTGRES_DB=$($creds.POSTGRES_DB)",
  "DATABASE_URL=postgresql://$($creds.POSTGRES_USER):$($creds.POSTGRES_PASSWORD)@localhost:5432/$($creds.POSTGRES_DB)?schema=public",
  "MONGO_INITDB_ROOT_USERNAME=$($creds.MONGO_INITDB_ROOT_USERNAME)",
  "MONGO_INITDB_ROOT_PASSWORD=$($creds.MONGO_INITDB_ROOT_PASSWORD)",
  "MONGODB_URI=mongodb://$($creds.MONGO_INITDB_ROOT_USERNAME):$($creds.MONGO_INITDB_ROOT_PASSWORD)@localhost:27017/optionlens?authSource=admin",
  'WEB_PORT=3000',
  'NEXT_PUBLIC_API_URL=http://localhost:4000/api',
  'NEXT_PUBLIC_RISK_FREE_RATE=0.065'
)
$lines | Set-Content '.env' -Encoding utf8
Write-Output '.env written (git-ignored)'
