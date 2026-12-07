# Read for Me audit — one row per book folder.
#
# Read-only: it only lists files and writes the single audit CSV. Nothing is
# moved, renamed, edited or deleted.
#
# Run on the PC that holds the stories folder:
#   powershell -ExecutionPolicy Bypass -File .\readForMeAudit.ps1
# Optional: -Root "F:\Stories" -Out "F:\Stories\_ReadForMe-Audit_2026-12-07.csv"

param(
  [string]$Root = "F:\Stories",
  [string]$Out  = "F:\Stories\_ReadForMe-Audit_2026-12-07.csv"
)

if (-not (Test-Path -LiteralPath $Root -PathType Container)) {
  Write-Error "Folder not found: $Root"
  exit 1
}

$audioExt = @('.mp3', '.wav', '.m4a', '.ogg', '.aac', '.flac')

function Get-Match($files, $patterns) {
  foreach ($f in $files) {
    foreach ($p in $patterns) {
      if ($f.Name -match $p) { return $f }
    }
  }
  return $null
}

$rfmPatterns      = @('(?i)(^|[^a-z])rfm([^a-z]|$)', '(?i)read[\s_\-]*for[\s_\-]*me')
$rtmPatterns      = @('(?i)(^|[^a-z])rtm([^a-z]|$)', '(?i)read[\s_\-]*to[\s_\-]*myself')
$completePatterns = @('(?i)complete')
$interiorPatterns = @('(?i)interior')
$coverPatterns    = @('(?i)cover')
$skipPatterns     = @('(?i)(^|[^a-z])rfm([^a-z]|$)', '(?i)read[\s_\-]*for[\s_\-]*me',
                      '(?i)(^|[^a-z])rtm([^a-z]|$)', '(?i)read[\s_\-]*to[\s_\-]*myself',
                      '(?i)complete', '(?i)cover')

$rows = foreach ($folder in (Get-ChildItem -LiteralPath $Root -Directory | Sort-Object Name)) {
  $files = @(Get-ChildItem -LiteralPath $folder.FullName -Recurse -File -ErrorAction SilentlyContinue)
  $pdfs  = @($files | Where-Object { $_.Extension -ieq '.pdf' })

  $rfm      = Get-Match $files $rfmPatterns
  $rtm      = Get-Match $files $rtmPatterns
  $complete = Get-Match $files $completePatterns
  $interior = Get-Match $pdfs $interiorPatterns
  if (-not $interior) {
    $interior = $pdfs | Where-Object {
      $n = $_.Name
      -not ($skipPatterns | Where-Object { $n -match $_ })
    } | Select-Object -First 1
  }

  [pscustomobject]@{
    'Book folder'   = $folder.Name
    'Read for Me'   = if ($rfm) { 'Yes' } else { 'No' }
    'Read for Me file' = if ($rfm) { $rfm.Name } else { '' }
    'Interior PDF'  = if ($interior) { $interior.Name } else { '' }
    'Complete Book' = if ($complete) { 'Yes' } else { 'No' }
    'Read to Myself' = if ($rtm) { 'Yes' } else { 'No' }
    'Audio files'   = @($files | Where-Object { $audioExt -contains $_.Extension.ToLower() }).Count
  }
}

$rows | Export-Csv -LiteralPath $Out -NoTypeInformation -Encoding UTF8

Write-Host ("Wrote {0} rows to {1}" -f @($rows).Count, $Out)