param([switch]$Build, [switch]$Open)
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

$Image = 'tickmora'; $Name = 'tickmora'; $Volume = 'tickmora-data'; $Port = 8000
$Url = "http://localhost:$Port"

if (-not (Test-Path .env)) {
    if (Test-Path .env.example) {
        Copy-Item .env.example .env
        Write-Host 'Created .env from .env.example - add your OPENROUTER_API_KEY to it.'
    } else { throw '.env not found' }
}

$ErrorActionPreference = 'Continue'
docker image inspect $Image *> $null
$hasImage = ($LASTEXITCODE -eq 0)
$ErrorActionPreference = 'Stop'
if ($Build -or -not $hasImage) {
    Write-Host "Building image '$Image'..."
    docker build -t $Image .
    if ($LASTEXITCODE -ne 0) { throw 'docker build failed' }
}

$running = docker ps -q -f "name=^$Name$"
if ($running -and -not $Build) {
    Write-Host "Tickmora is already running at $Url"
    if ($Open) { Start-Process $Url }
    exit 0
}
$ErrorActionPreference = 'Continue'
docker rm -f $Name *> $null
$ErrorActionPreference = 'Stop'

docker run -d --name $Name -v "${Volume}:/app/db" -p "${Port}:8000" --env-file .env $Image | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'docker run failed' }

Write-Host "Tickmora is running at $Url"
if ($Open) { Start-Process $Url }
