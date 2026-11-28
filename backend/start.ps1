param(
    [switch]$Stop
)

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $RootDir

$LogDir = Join-Path $RootDir "logs"
$PidFile = Join-Path $RootDir ".voltgrid.pids"

$DbHost = if ($env:DB_HOST) { $env:DB_HOST } else { "localhost" }
$DbPort = if ($env:DB_PORT) { $env:DB_PORT } else { "5433" }
$DbUser = if ($env:DB_USER) { $env:DB_USER } else { "postgres" }
$DbPassword = if ($env:DB_PASSWORD) { $env:DB_PASSWORD } else { "postgres" }
$env:DB_HOST = $DbHost
$env:DB_PORT = $DbPort
$env:DB_USER = $DbUser
$env:DB_PASSWORD = $DbPassword

function Stop-VoltGridServices {
    if (Test-Path $PidFile) {
        Write-Host "Stopping VoltGrid microservices..."
        Get-Content $PidFile | ForEach-Object {
            if ($_ -match "^([^:]+):(\d+)$") {
                $name = $Matches[1]
                $procId = [int]$Matches[2]
                $proc = Get-Process -Id $procId -ErrorAction SilentlyContinue
                if ($proc) {
                    Write-Host "  Stopping $name (PID $procId)"
                    Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
                }
            }
        }
        Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
        Write-Host "All VoltGrid services stopped."
    } else {
        Write-Host "No running VoltGrid services found (.voltgrid.pids missing)."
    }
}

if ($Stop) {
    Stop-VoltGridServices
    exit 0
}

# Locate Java
if (-not $env:JAVA_HOME) {
    $jdk = Get-ChildItem "C:\Program Files\Eclipse Adoptium\jdk-*" -Directory -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($jdk) {
        $env:JAVA_HOME = $jdk.FullName
    }
}

$JavaCmd = Get-Command java -ErrorAction SilentlyContinue
$JavaExe = if ($JavaCmd) {
    $JavaCmd.Source
} elseif ($env:JAVA_HOME -and (Test-Path (Join-Path $env:JAVA_HOME "bin\java.exe"))) {
    Join-Path $env:JAVA_HOME "bin\java.exe"
} else {
    $null
}

if (-not $JavaExe) {
    Write-Error "Java not found. Install Java 21+ or set JAVA_HOME."
    exit 1
}

# 1. Ensure Docker Desktop is running, then start PostgreSQL
Write-Host "Checking Docker Desktop..."
docker info --format '{{.ServerVersion}}' *> $null
if ($LASTEXITCODE -ne 0) {
    $dockerExe = @(
        (Join-Path $env:LOCALAPPDATA "Programs\DockerDesktop\Docker Desktop.exe"),
        "C:\Program Files\Docker\Docker\Docker Desktop.exe"
    ) | Where-Object { Test-Path $_ } | Select-Object -First 1

    if (-not $dockerExe) {
        Write-Error "Docker Desktop executable not found. Please start Docker Desktop manually."
        exit 1
    }

    Write-Host "Starting Docker Desktop..."
    Start-Process -FilePath $dockerExe
    Write-Host -NoNewline "Waiting for Docker Engine"
    $dockerReady = $false
    for ($i = 1; $i -le 45; $i++) {
        docker info --format '{{.ServerVersion}}' *> $null
        if ($LASTEXITCODE -eq 0) {
            $dockerReady = $true
            break
        }
        Write-Host -NoNewline "."
        Start-Sleep -Seconds 2
    }
    if (-not $dockerReady) {
        Write-Host " [TIMEOUT]"
        Write-Error "Docker Desktop did not start in time."
        exit 1
    }
    Write-Host " [READY]"
}

Write-Host "Starting PostgreSQL container via Docker Compose..."
docker compose up -d
if ($LASTEXITCODE -ne 0) {
    Write-Error "docker compose up -d failed."
    exit 1
}

Write-Host -NoNewline "Waiting for PostgreSQL to be ready"
$pgReady = $false
for ($i = 1; $i -le 30; $i++) {
    docker exec voltgrid-postgres pg_isready -U $DbUser *> $null
    if ($LASTEXITCODE -eq 0) {
        $pgReady = $true
        break
    }
    Write-Host -NoNewline "."
    Start-Sleep -Seconds 2
}
if (-not $pgReady) {
    Write-Host " [TIMEOUT]"
    Write-Error "PostgreSQL container did not become ready in time."
    exit 1
}
Write-Host " [READY]"

# 2. Build missing JARs if needed
$Services = @(
    @{ Name = "eureka-server";   Port = 8761 },
    @{ Name = "user-service";    Port = 8081 },
    @{ Name = "station-service"; Port = 8082 },
    @{ Name = "session-service"; Port = 8083 },
    @{ Name = "billing-service"; Port = 8084 },
    @{ Name = "api-gateway";     Port = 8080 }
)

$missingJar = $false
foreach ($svc in $Services) {
    $jarPath = Join-Path $RootDir "$($svc.Name)\target\$($svc.Name)-1.0.0.jar"
    if (-not (Test-Path $jarPath)) {
        $missingJar = $true
        break
    }
}

if ($missingJar) {
    Write-Host "Packaging microservices with Maven Wrapper..."
    & (Join-Path $RootDir "mvnw.cmd") package -DskipTests
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Maven package failed."
        exit 1
    }
}

# Stop previously tracked processes if still running
if (Test-Path $PidFile) {
    Stop-VoltGridServices
}

if (-not (Test-Path $LogDir)) {
    New-Item -ItemType Directory -Path $LogDir | Out-Null
}

function Start-Microservice {
    param([string]$Name, [int]$Port)
    $jar = Join-Path $RootDir "$Name\target\$Name-1.0.0.jar"
    $outLog = Join-Path $LogDir "$Name.log"
    $errLog = Join-Path $LogDir "$Name.err.log"

    Write-Host "Starting $Name on port $Port..."
    $proc = Start-Process -FilePath $JavaExe `
        -ArgumentList "-Duser.timezone=UTC", "-jar", "`"$jar`"" `
        -WorkingDirectory $RootDir `
        -RedirectStandardOutput $outLog `
        -RedirectStandardError $errLog `
        -WindowStyle Hidden `
        -PassThru
    Add-Content -Path $PidFile -Value "${Name}:$($proc.Id)"
}

function Wait-ForServiceHealth {
    param([string]$Name, [int]$Port, [int]$Retries = 45)
    Write-Host -NoNewline "Waiting for $Name on port $Port"
    for ($i = 1; $i -le $Retries; $i++) {
        try {
            $resp = Invoke-RestMethod -Uri "http://localhost:$Port/actuator/health" -TimeoutSec 2 -ErrorAction Stop
            if ($resp.status -eq "UP") {
                Write-Host " [UP]"
                return
            }
        } catch {
            # Not ready yet
        }
        Write-Host -NoNewline "."
        Start-Sleep -Seconds 2
    }
    Write-Host " [TIMEOUT]"
    Write-Error "$Name did not become healthy. Check $LogDir\$Name.log and $LogDir\$Name.err.log"
    exit 1
}

# 3. Start Eureka Server first
Start-Microservice -Name "eureka-server" -Port 8761
Wait-ForServiceHealth -Name "eureka-server" -Port 8761

# 4. Start domain services
Start-Microservice -Name "user-service" -Port 8081
Start-Microservice -Name "station-service" -Port 8082
Start-Microservice -Name "session-service" -Port 8083
Start-Microservice -Name "billing-service" -Port 8084

Wait-ForServiceHealth -Name "user-service" -Port 8081
Wait-ForServiceHealth -Name "station-service" -Port 8082
Wait-ForServiceHealth -Name "session-service" -Port 8083
Wait-ForServiceHealth -Name "billing-service" -Port 8084

# 5. Start API Gateway
Start-Microservice -Name "api-gateway" -Port 8080
Wait-ForServiceHealth -Name "api-gateway" -Port 8080

Write-Host ""
Write-Host "VoltGrid Platform is UP!"
Write-Host "  API Gateway : http://localhost:8080"
Write-Host "  Eureka UI   : http://localhost:8761"
Write-Host "  Logs folder : $LogDir"
Write-Host "  Stop all    : .\stop.bat (or .\start.ps1 -Stop)"
