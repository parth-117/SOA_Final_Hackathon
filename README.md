# VoltGrid Infrastructure — Distributed EV Charging & Grid Load Balancing Platform

Spring Boot 3.3.4 + Spring Cloud 2023.0.3 microservices platform implementing stateless JWT authentication, Netflix Eureka service discovery, Spring Cloud Gateway routing, client-side load balancing (Spring Cloud LoadBalancer + OpenFeign), Bean Validation, asynchronous session-to-billing dispatch, and PostgreSQL CRUD persistence.

## Architecture & Ports

| Service | Port | PostgreSQL Database | Responsibilities |
| :--- | :--- | :--- | :--- |
| `eureka-server` | `8761` | — | Netflix Eureka Service Discovery registry |
| `api-gateway` | `8080` | — | Reactive API Gateway (`lb://` routing, global JWT validation, CORS) |
| `user-service` | `8081` | `voltgrid_users` | Registration, login, JWT issuance, User CRUD & RBAC (`USER`, `OPERATOR`, `ADMIN`) |
| `station-service` | `8082` | `voltgrid_stations` | Charging Station CRUD, grid load summary, load allocation & release |
| `session-service` | `8083` | `voltgrid_sessions` | Plug-in workflow, energy consumption updates, plug-out, async billing event |
| `billing-service` | `8084` | `voltgrid_billing` | Dynamic peak-multiplier invoicing, Billing CRUD, idempotent payment processing |

## Prerequisites

1. **Java 21+** (uses included `./mvnw` / `.\mvnw.cmd` Maven Wrapper)
2. **Docker Desktop** running PostgreSQL 16 on `localhost:5433` (default credentials `postgres` / `postgres`, configurable via `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`)
   - Start PostgreSQL with Docker Compose (initializes all 4 databases via `postgres-init/01-init-databases.sql`):
     ```bash
     docker compose up -d
     ```
   - Or run `./start.sh` in Git Bash / WSL to start PostgreSQL and all 6 services automatically.

## Build & Run Tests

```powershell
.\mvnw.cmd test
```

## Start Services (Order)

Open separate terminals (or run packaged JARs after `.\mvnw.cmd package -DskipTests`):

```powershell
# 1. Eureka Server (wait until started on :8761)
.\mvnw.cmd -pl eureka-server spring-boot:run

# 2. Core Microservices
.\mvnw.cmd -pl user-service spring-boot:run
.\mvnw.cmd -pl station-service spring-boot:run
.\mvnw.cmd -pl session-service spring-boot:run
.\mvnw.cmd -pl billing-service spring-boot:run

# 3. API Gateway (:8080)
.\mvnw.cmd -pl api-gateway spring-boot:run
```

### Demonstrating Load Balancing
You can launch a second instance of any service on another port (e.g. `station-service` on `8092`):
```powershell
.\mvnw.cmd -pl station-service spring-boot:run -Dspring-boot.run.arguments="--server.port=8092"
```
Eureka will register both instances, and both `api-gateway` (`lb://station-service`) and `session-service` (`@FeignClient(name = "station-service")`) will round-robin requests via Spring Cloud LoadBalancer.

## Testing in Postman

1. Import `VoltGrid-Postman-Collection.json` into Postman.
2. Run requests in folder order through `http://localhost:8080`:
   - **1. Auth & User Service**: `Register Admin` -> `Register EV Driver` (tokens & IDs are automatically saved to collection variables).
   - **2. Station Service**: `Create Charging Station` -> `Get Available Stations` -> `Get Grid Load Summary`.
   - **3. Session Service**: `Plug-In & Start Charging Session` -> `Update Energy Consumption` -> `Complete Session`.
   - **4. Billing Service**: `Get Billing by Session ID` -> `Pay Billing`.
