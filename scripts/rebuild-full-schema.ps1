# Regenerates supabase/consolidated/full_schema.sql - the single-file database
# bootstrap - from every migration in supabase/migrations/*.sql, in filename order.
#
# Run after applying new migrations so fresh databases can still be provisioned
# from one file:
#   powershell -ExecutionPolicy Bypass -File scripts/rebuild-full-schema.ps1
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$migrationsDir = Join-Path $root 'supabase\migrations'
$outFile = Join-Path $root 'supabase\consolidated\full_schema.sql'

$files = @(Get-ChildItem (Join-Path $migrationsDir '*.sql') | Sort-Object Name)
$count = $files.Count
$generatedOn = Get-Date -Format 'yyyy-MM-dd'

$header = @(
'-- ============================================================================='
'-- BoostPilot - consolidated database bootstrap (single-file init)'
'--'
'-- PURPOSE'
'--   Initializes a BRAND-NEW Supabase project database in one run: every table,'
'--   type, function, trigger, RLS policy, index, seed row, cron schedule, and'
'--   every fix / audit hardening that has been applied to the reference project'
'--   (including the refund-reentry, referral-dedup and spread fixes).'
'--'
'-- GENERATION'
'--   Assembled from supabase/migrations/*.sql (' + $count + ' migrations) in'
'--   filename order on ' + $generatedOn + '. The migrations folder remains the'
'--   versioned source of truth for the existing project; this file is a faithful'
'--   replay of that history for provisioning fresh environments (staging, new'
'--   prod, disaster recovery). Regenerate with scripts/rebuild-full-schema.ps1.'
'--'
'-- USAGE - NEW PROJECT ONLY'
'--   Do NOT apply this to a database that already has these migrations applied.'
'--'
'--   1. Apply this file once to the new database:'
'--        psql "$DATABASE_URL" -f full_schema.sql'
'--      (or paste it into the Supabase SQL Editor)'
'--'
'--   2. Mark the CLI out of sync so future migrations apply cleanly:'
'--        supabase migration repair --status applied'
'-- '
'--   3. REQUIRED - store secrets in the vault (cron/edge integrations read them):'
'--        INSERT INTO vault.secrets (name, secret) VALUES'
'--          (''SUPABASE_URL'', ''https://<project-ref>.supabase.co''),'
'--          (''SUPABASE_SERVICE_ROLE_KEY'', ''<service-role-key>'');'
'--      (functionally equivalent to: SELECT vault.create_secret(...) twice)'
'--'
'--   4. Deploy the edge functions (supabase functions deploy ...).'
'-- ============================================================================='
''
'CREATE EXTENSION IF NOT EXISTS "uuid-ossp";'
'CREATE EXTENSION IF NOT EXISTS "pgcrypto";'
'CREATE EXTENSION IF NOT EXISTS "pg_cron";'
'CREATE EXTENSION IF NOT EXISTS "pg_net";'
'CREATE EXTENSION IF NOT EXISTS "supabase_vault";'
''
) -join "`r`n"

$footer = @(
''
'-- ============================================================================='
'-- END OF CONSOLIDATED BOOTSTRAP (' + $count + ' migrations replayed).'
'--'
'-- After applying:'
'--   1. supabase migration repair --status applied'
'--   2. INSERT INTO vault.secrets ... (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)'
'--   3. supabase functions deploy (all functions in supabase/functions/)'
'-- ============================================================================='
) -join "`r`n"

$sb = New-Object System.Text.StringBuilder
[void]$sb.Append($header)

foreach ($f in $files) {
    $sep = "`r`n-- =============================================================================`r`n-- FILE: $($f.Name)`r`n-- =============================================================================`r`n"
    [void]$sb.Append($sep)
    [void]$sb.Append([System.IO.File]::ReadAllText($f.FullName))
    [void]$sb.Append("`r`n`r`n")
}

[void]$sb.Append($footer)
[System.IO.File]::WriteAllText($outFile, $sb.ToString(), (New-Object System.Text.UTF8Encoding($false)))

Write-Output "Rebuilt full_schema.sql from $count migrations -> $outFile"