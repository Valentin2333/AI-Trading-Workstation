$ErrorActionPreference = 'Continue'
docker rm -f nexora *> $null
if ($LASTEXITCODE -eq 0) { Write-Host 'Nexora stopped (volume nexora-data preserved).' }
else { Write-Host 'Nexora is not running.' }
