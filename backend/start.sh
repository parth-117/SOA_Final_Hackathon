#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

LOG_DIR="$ROOT_DIR/logs"
PID_FILE="$ROOT_DIR/.voltgrid.pids"

DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5433}"
DB_USER="${DB_USER:-postgres}"
DB_PASSWORD="${DB_PASSWORD:-postgres}"

export DB_HOST DB_PORT DB_USER DB_PASSWORD

stop_services() {
  if [[ -f "$PID_FILE" ]]; then
    echo "Stopping VoltGrid microservices..."
    while IFS=: read -r name pid; do
      if [[ -n "${pid:-}" ]] && kill -0 "$pid" 2>/dev/null; then
        echo "  Stopping $name (PID $pid)"
        kill "$pid" 2>/dev/null || true
      fi
    done < "$PID_FILE"
    rm -f "$PID_FILE"
    echo "All VoltGrid services stopped."
  else
    echo "No PID file found ($PID_FILE). Nothing to stop."
  fi
}

if [[ "${1:-}" == "stop" ]]; then
  stop_services
  exit 0
fi

# Detect JAVA_HOME / Java binary (supports Linux, Git Bash, and WSL)
if [[ -z "${JAVA_HOME:-}" ]]; then
  for candidate in "/c/Program Files/Eclipse Adoptium"/jdk-* "/mnt/c/Program Files/Eclipse Adoptium"/jdk-*; do
    if [[ -d "$candidate" ]]; then
      export JAVA_HOME="$candidate"
      break
    fi
  done
fi

JAVA_BIN=""
if command -v java >/dev/null 2>&1; then
  JAVA_BIN="java"
elif [[ -n "${JAVA_HOME:-}" && -x "$JAVA_HOME/bin/java" ]]; then
  JAVA_BIN="$JAVA_HOME/bin/java"
elif [[ -n "${JAVA_HOME:-}" && -x "$JAVA_HOME/bin/java.exe" ]]; then
  JAVA_BIN="$JAVA_HOME/bin/java.exe"
elif command -v java.exe >/dev/null 2>&1; then
  JAVA_BIN="java.exe"
fi

if [[ -z "$JAVA_BIN" ]]; then
  echo "ERROR: Java not found. Install Java 21+ or set JAVA_HOME."
  exit 1
fi

# Note: if running via WSL using Windows java.exe, convert /mnt/c/... paths to C:\...
to_java_path() {
  local p="$1"
  if [[ "$JAVA_BIN" == *.exe ]] && command -v wslpath >/dev/null 2>&1; then
    wslpath -w "$p"
  else
    printf '%s' "$p"
  fi
}

is_port_open() {
  local host="$1"
  local port="$2"
  if command -v curl >/dev/null 2>&1; then
    curl -sf "http://${host}:${port}/actuator/health" >/dev/null 2>&1 && return 0
  fi
  (echo > "/dev/tcp/${host}/${port}") >/dev/null 2>&1
}

wait_for_health() {
  local name="$1"
  local port="$2"
  local retries="${3:-45}"
  echo -n "Waiting for $name on port $port"
  for ((i = 1; i <= retries; i++)); do
    if command -v curl >/dev/null 2>&1; then
      if curl -sf "http://localhost:${port}/actuator/health" >/dev/null 2>&1; then
        echo " [UP]"
        return 0
      fi
    elif (echo > "/dev/tcp/localhost/${port}") >/dev/null 2>&1; then
      echo " [OPEN]"
      return 0
    fi
    echo -n "."
    sleep 2
  done
  echo " [TIMEOUT]"
  echo "Check logs in $LOG_DIR/${name}.log"
  return 1
}

# 1. Ensure PostgreSQL is running via Docker Desktop (or local PostgreSQL)
DOCKER_BIN=""
if command -v docker >/dev/null 2>&1; then
  DOCKER_BIN="docker"
elif command -v docker.exe >/dev/null 2>&1; then
  DOCKER_BIN="docker.exe"
fi

if [[ -n "$DOCKER_BIN" ]] && "$DOCKER_BIN" info >/dev/null 2>&1; then
  echo "Starting PostgreSQL via Docker Compose..."
  "$DOCKER_BIN" compose up -d
  echo -n "Waiting for PostgreSQL to be ready"
  for ((i = 1; i <= 30; i++)); do
    if "$DOCKER_BIN" exec voltgrid-postgres pg_isready -U "$DB_USER" >/dev/null 2>&1; then
      echo " [READY]"
      break
    fi
    echo -n "."
    sleep 2
  done
elif (echo > "/dev/tcp/${DB_HOST}/${DB_PORT}") >/dev/null 2>&1; then
  echo "PostgreSQL is already reachable at ${DB_HOST}:${DB_PORT}."
else
  echo "ERROR: Docker Desktop is not running and PostgreSQL is not reachable at ${DB_HOST}:${DB_PORT}."
  echo "Please open Docker Desktop until it says 'Engine running', then re-run ./start.sh."
  exit 1
fi

# 2. Build JARs if any are missing
SERVICES=(
  "eureka-server:8761"
  "user-service:8081"
  "station-service:8082"
  "session-service:8083"
  "billing-service:8084"
  "api-gateway:8080"
)

MISSING_JAR=false
for entry in "${SERVICES[@]}"; do
  svc="${entry%%:*}"
  if [[ ! -f "$ROOT_DIR/$svc/target/${svc}-1.0.0.jar" ]]; then
    MISSING_JAR=true
    break
  fi
done

if [[ "$MISSING_JAR" == "true" ]]; then
  echo "Packaging microservices with Maven Wrapper..."
  ./mvnw package -DskipTests
fi

# Stop previously tracked processes if still running
if [[ -f "$PID_FILE" ]]; then
  stop_services
fi

mkdir -p "$LOG_DIR"
: > "$PID_FILE"

start_service() {
  local name="$1"
  local port="$2"
  local jar
  jar="$(to_java_path "$ROOT_DIR/$name/target/${name}-1.0.0.jar")"
  local log_file="$LOG_DIR/${name}.log"

  echo "Starting $name on port $port..."
  nohup "$JAVA_BIN" -Duser.timezone=UTC -jar "$jar" > "$log_file" 2>&1 &
  local pid=$!
  echo "${name}:${pid}" >> "$PID_FILE"
}

# 3. Start Eureka Server first
start_service "eureka-server" "8761"
wait_for_health "eureka-server" "8761" 45

# 4. Start domain microservices
start_service "user-service" "8081"
start_service "station-service" "8082"
start_service "session-service" "8083"
start_service "billing-service" "8084"

wait_for_health "user-service" "8081" 45
wait_for_health "station-service" "8082" 45
wait_for_health "session-service" "8083" 45
wait_for_health "billing-service" "8084" 45

# 5. Start API Gateway
start_service "api-gateway" "8080"
wait_for_health "api-gateway" "8080" 45

echo ""
echo "VoltGrid Platform is UP!"
echo "  API Gateway : http://localhost:8080"
echo "  Eureka UI   : http://localhost:8761"
echo "  Logs folder : $LOG_DIR"
echo "  Stop all    : ./start.sh stop"
