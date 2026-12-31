# Weekly MongoDB Atlas backup script for Meety
# Requires MongoDB Database Tools (`mongodump`) on PATH and $env:MONGODB_URI set.

param(
  [string]$OutDir = ".\backups"
)

if (-not $env:MONGODB_URI) {
  Write-Error "MONGODB_URI environment variable is not set."
  exit 1
}

if (-not (Get-Command mongodump -ErrorAction SilentlyContinue)) {
  Write-Error "mongodump is not installed. Install MongoDB Database Tools first."
  exit 1
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$timestamp = Get-Date -Format "yyyy-MM-dd_HH-mm-ss"
$archivePath = Join-Path $OutDir "meety-backup-$timestamp.archive.gz"

mongodump --uri="$env:MONGODB_URI" --db="meety" --gzip --archive="$archivePath"
if ($LASTEXITCODE -ne 0) {
  Write-Error "Backup failed."
  exit $LASTEXITCODE
}

Write-Output "Backup saved to $archivePath"
