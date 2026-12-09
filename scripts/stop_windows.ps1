$ErrorActionPreference = 'Continue'
docker rm -f tickmora *> $null
if ($LASTEXITCODE -eq 0) { Write-Host 'Tickmora stopped (volume tickmora-data preserved).' }
else { Write-Host 'Tickmora is not running.' }
