$ErrorActionPreference = 'Continue'
docker rm -f finally *> $null
if ($LASTEXITCODE -eq 0) { Write-Host 'FinAlly stopped (volume finally-data preserved).' }
else { Write-Host 'FinAlly is not running.' }
