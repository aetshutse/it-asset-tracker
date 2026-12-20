# IT Asset Tracker

A full-stack IT hardware inventory and custody tracking web application built with Spring Boot, React, TypeScript, and MySQL 8.0. It replaces manual spreadsheets and the earlier Java Swing desktop client (archived on the `legacy-swing` Git tag) with a transactional REST API and browser dashboard for managing assets, employees, checkouts, and returns.

**[Project Guide](./docs/PROJECT_GUIDE.md)** · **Demo:** TODO (`./docs/demo.gif` — web UI walkthrough pending; legacy desktop recording preserved on the `legacy-swing` tag)

## Key Features

- **Hardware Inventory & Lifecycle Management:** Create, edit, filter, search, and retire hardware records across four enforced states (`AVAILABLE`, `IN_USE`, `MAINTENANCE`, `RETIRED`), with inline status updates and live KPI counts.
- **Atomic Asset Checkouts & One-Click Returns:** Checking out an `AVAILABLE` asset creates an allocation record and transitions the asset to `IN_USE` in a single `@Transactional` unit; returning an allocation stamps the return date (defaulting to `Africa/Johannesburg` SAST) and restores the asset to `AVAILABLE`.
- **Custody Integrity Guards:** Rejects deleting employees or assets that have allocation history (`409 Conflict`), blocks creating new assets directly as `IN_USE`, and prevents resetting a checked-out asset to `AVAILABLE` without returning its active allocation.
- **Uniform Validation & Error Payloads:** Validates inbound Java `record` DTOs via Jakarta Bean Validation and maps `400`, `404`, `409`, and `500` responses to `{ status, message, timestamp, errors }` JSON through `GlobalExceptionHandler`.
- **Resilient Dashboard UX:** Displays a connection warning banner with one-click retry when the Spring Boot backend is unreachable, surfaces backend field validation and conflict messages inline, and exposes interactive OpenAPI docs at `/swagger-ui.html`.

## Architecture & Tech Stack

The React SPA (`http://localhost:5173`) communicates with the Spring Boot REST API (`http://localhost:8080/api/v1`) through a typed Axios client (`frontend/src/api/client.ts`), with CORS restricted to `http://localhost:5173` on `/api/**`. On the backend, `spring.jpa.open-in-view` is disabled (`false`) so persistence stays strictly inside `@Transactional` service methods (`AssetService`, `AllocationService`, `EmployeeService`), while `@EntityGraph(attributePaths = {"asset", "employee"})` on `AllocationRepository` fetches custody joins eagerly without N+1 queries. Flyway owns DDL via `V1__init_schema.sql` (`VARCHAR(36)` UUID keys, `ON DELETE RESTRICT` foreign keys, and SQL `CHECK` constraints), verified at startup by Hibernate `ddl-auto: validate`. See [docs/PROJECT_GUIDE.md](./docs/PROJECT_GUIDE.md) for deep layer-by-layer architectural notes and diagrams.

- **Frontend / UI:** React 19, TypeScript 5.8 (`strict: true`), Vite 7 (`@rollup/wasm-node` Rollup override for Windows compatibility), Tailwind CSS v4 (`@tailwindcss/vite`), Axios
- **Backend / Core:** Java 21, Spring Boot 4.2.1 (Spring WebMVC, Spring Data JPA / Hibernate 7.4, Jakarta Bean Validation), Springdoc OpenAPI 3.3.0
- **Database / Storage:** MySQL 8.0 (Docker Compose bound to `127.0.0.1`), Flyway database migrations, MySQL Connector/J

## Getting Started

### Prerequisites

- Java 21+ (`pom.xml` targets `<java.version>21</java.version>`)
- Node.js 20.19+ or 22.12+ and npm (for Vite 7)
- Docker Desktop (or a local MySQL 8.0 instance on port `3306`)

### Local Setup

1. Clone the repository:
   ```powershell
   git clone https://github.com/aetshutse/it-asset-tracker.git
   cd it-asset-tracker
   ```
2. Configure environment variables (`DB_PASSWORD` has no default fallback in `application.yml`):
   ```powershell
   Copy-Item .env.example .env
   ```
   Edit `.env` and replace placeholder passwords before starting MySQL:
   - `DB_PORT`: Host loopback port mapped to MySQL container port `3306` (default `3306`).
   - `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD`: MySQL 8.0 container initialization credentials used by `docker-compose.yml`.
   - `DB_URL`, `DB_USER`, `DB_PASSWORD`: Spring Boot JDBC datasource settings imported from `.env` by `backend/src/main/resources/application.yml`.
3. Start MySQL 8.0 and install frontend dependencies:
   ```powershell
   docker compose up -d
   cd frontend
   npm.cmd install
   cd ..
   ```
4. Run the backend and frontend in two terminals:
   ```powershell
   # Terminal 1 — Spring Boot API (http://localhost:8080, Swagger UI at http://localhost:8080/swagger-ui.html)
   cd backend
   .\mvnw.cmd spring-boot:run
   ```
   ```powershell
   # Terminal 2 — Vite dev server (http://localhost:5173)
   cd frontend
   npm.cmd run dev
   ```

## API / Usage Overview

All endpoints are prefixed with `/api/v1` and accept/return `application/json`. Interactive documentation is served at `http://localhost:8080/swagger-ui.html` (`/v3/api-docs`).

| Method | Endpoint | Purpose | Limits / Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/employees` | List all employees newest-first | — |
| `GET` | `/api/v1/employees/{id}` | Get a single employee by UUID | `404` if not found |
| `POST` | `/api/v1/employees` | Create employee (`201 Created`) | `fullName` <= 100, `department` <= 50, valid unique `email` <= 100 |
| `PUT` | `/api/v1/employees/{id}` | Update employee details | `409` on duplicate email |
| `DELETE` | `/api/v1/employees/{id}` | Delete employee (`204 No Content`) | `409` if employee has any allocations |
| `GET` | `/api/v1/assets` | List assets (with active assignee info) | Optional `?status=AVAILABLE\|IN_USE\|MAINTENANCE\|RETIRED` |
| `GET` | `/api/v1/assets/{id}` | Get a single asset by UUID | `404` if not found |
| `POST` | `/api/v1/assets` | Register hardware asset (`201 Created`) | `assetTag` <= 50 (unique), `deviceType` <= 50, `modelName` <= 100, `serialNumber` <= 100 (unique), `notes` <= 2000; cannot start as `IN_USE` |
| `PUT` | `/api/v1/assets/{id}` | Update asset metadata | Enforces checkout/status transition rules |
| `PATCH` | `/api/v1/assets/{id}/status` | Inline status update (`{ "status": "..." }`) | `409` if checked out or manually setting `IN_USE` |
| `DELETE` | `/api/v1/assets/{id}` | Delete asset (`204 No Content`) | `409` if asset has allocation history |
| `GET` | `/api/v1/allocations` | List custody allocations | Optional `?activeOnly=true` (default `false`) |
| `GET` | `/api/v1/allocations/{id}` | Get a single allocation by UUID | `404` if not found |
| `POST` | `/api/v1/allocations/checkout` | Check out `AVAILABLE` asset (`201 Created`) | Requires `assetId`, `employeeId`, `checkoutDate` (`YYYY-MM-DD`); `notes` <= 255 |
| `PATCH` | `/api/v1/allocations/{id}/return` | Return active allocation | Optional `{ "returnDate": "YYYY-MM-DD" }` (defaults to SAST today; must be >= `checkoutDate`) |

## Checks & Testing

- `cd backend; .\mvnw.cmd test` — Runs `BackendApplicationTests` and `ApiIntegrationTests` (`@SpringBootTest`, `@AutoConfigureMockMvc`, `@Transactional`) against the running MySQL 8.0 database (`it_asset_db`), verifying Flyway/Hibernate schema validation, `/swagger-ui.html` and `/v3/api-docs`, CORS preflight headers, `400` validation errors, `409` conflict guards, and checkout/return rollback. Requires `docker compose up -d` and `.env`.
- `cd frontend; npm.cmd run lint` — Runs ESLint 9 (`typescript-eslint` + `eslint-plugin-react-hooks`) across all `.ts` and `.tsx` files.
- `cd frontend; npm.cmd run build` — Runs strict project-reference type checking (`tsc -b`) followed by `vite build`.

## Limitations & Future Improvements

- **No authentication or role-based access control:** All `/api/v1/**` endpoints and `/swagger-ui.html` are currently unauthenticated for local single-team operation; a multi-user deployment would add Spring Security (JWT or OIDC) and restrict Swagger UI in production (`springdoc.swagger-ui.enabled=false`).
- **Unpaginated list endpoints:** `GET /api/v1/assets`, `/employees`, and `/allocations` return full collections ordered by creation/checkout date (`List<*Response>`), which fits small-to-midsize IT inventories but should move to `Pageable` cursor/page queries once records scale into the thousands.
- **Tests require live MySQL rather than Testcontainers/CI:** `ApiIntegrationTests` connects to the configured MySQL 8.0 datasource (rolling back via `@Transactional`), and no GitHub Actions workflow is configured yet; adding Testcontainers MySQL and a CI pipeline would make test runs self-contained on clean runners.
- **Optimistic concurrency on simultaneous checkouts:** Checkout verifies `asset.status == AVAILABLE` and `existsByAssetIdAndReturnDateIsNull` inside a transaction, but adding `@Version` optimistic locking (or `SELECT ... FOR UPDATE`) on `Asset` would harden concurrent checkout requests under high contention.
