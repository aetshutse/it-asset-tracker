# IT Asset Tracker — Living Architecture & Engineering Guide

> [!IMPORTANT]
> **Document Purpose:** This is the deep technical manual and learning reference for **IT Asset Tracker**. While `README.md` stays concise for quick onboarding, this guide documents **the system at large**, **the engineering reasoning ("the why")** behind every architectural choice, and a **layer-by-layer, file-by-file walkthrough** of the entire codebase—from MySQL 8.0 constraints and Hibernate 7 mappings up to the React 19 + TypeScript custody dashboard.

- **Current Milestone:** Full-Stack Core Complete (Steps 1–10 Delivered & Verified; Legacy Desktop Client Archived on `legacy-swing` Tag)
- **Last Updated:** December 2026

---

## Table of Contents

1. [Project Overview at Large](#1-project-overview-at-large)
   - [1.1 Product Vision, Domain Problem & Migration from Legacy Swing](#11-product-vision-domain-problem--migration-from-legacy-swing)
   - [1.2 10-Step Engineering Delivery Summary](#12-10-step-engineering-delivery-summary)
   - [1.3 Non-Negotiable Engineering Rules](#13-non-negotiable-engineering-rules)
   - [1.4 System Architecture & Asset Custody State Machine](#14-system-architecture--asset-custody-state-machine)
2. [Deep Dive — Infrastructure & Database Layer](#2-deep-dive--infrastructure--database-layer)
   - [2.1 Loopback-Secured Docker MySQL 8.0 & `.env` Hygiene](#21-loopback-secured-docker-mysql-80--env-hygiene)
   - [2.2 Flyway Schema Migrations & Hibernate `validate`](#22-flyway-schema-migrations--hibernate-validate)
   - [2.3 Core 3-Table Database Schema (`V1__init_schema.sql`)](#23-core-3-table-database-schema-v1__init_schemasql)
3. [Deep Dive — Spring Boot Backend (Layer by Layer)](#3-deep-dive--spring-boot-backend-layer-by-layer)
   - [3.1 Build, Dependencies & Runtime Config (`pom.xml`, `application.yml`)](#31-build-dependencies--runtime-config-pomxml-applicationyml)
   - [3.2 Entry Point & Component Scanning (`BackendApplication.java`)](#32-entry-point--component-scanning-backendapplicationjava)
   - [3.3 The `entity` Layer — JPA Domain Mapping for MySQL 8.0](#33-the-entity-layer--jpa-domain-mapping-for-mysql-80)
   - [3.4 The `repository` Layer — Uniqueness Guards, FK Checks & `@EntityGraph`](#34-the-repository-layer--uniqueness-guards-fk-checks--entitygraph)
   - [3.5 The `dto` Layer — Immutable Java `record`s & Bean Validation](#35-the-dto-layer--immutable-java-records--bean-validation)
   - [3.6 The `service` Layer — Atomic Checkouts, Returns & Custody Invariants](#36-the-service-layer--atomic-checkouts-returns--custody-invariants)
   - [3.7 The `exception` Layer — `ConflictException` & `@RestControllerAdvice`](#37-the-exception-layer--conflictexception--restcontrolleradvice)
   - [3.8 The `config` & `controller` Layers — CORS, REST API & Swagger UI](#38-the-config--controller-layers--cors-rest-api--swagger-ui)
   - [3.9 Automated Verification (`BackendApplicationTests` & `ApiIntegrationTests`)](#39-automated-verification-backendapplicationtests--apiintegrationtests)
4. [Deep Dive — React + TypeScript + Tailwind CSS v4 Frontend](#4-deep-dive--react--typescript--tailwind-css-v4-frontend)
   - [4.1 Frontend Tooling, Strict TypeScript & Windows 11 Rollup Setup](#41-frontend-tooling-strict-typescript--windows-11-rollup-setup)
   - [4.2 Typed API Layer (`types/api.ts` & `api/client.ts`)](#42-typed-api-layer-typesapits--apiclientts)
   - [4.3 UI Components & UX Engineering (Workspace, Feature Pages & Shared UI)](#43-ui-components--ux-engineering-workspace-feature-pages--shared-ui)
5. [Repository Structure & Developer Runbook](#5-repository-structure--developer-runbook)
6. [Future Production Roadmap](#6-future-production-roadmap)

---

## 1. Project Overview at Large

### 1.1 Product Vision, Domain Problem & Migration from Legacy Swing

**IT Asset Tracker** is an internal hardware inventory and employee custody management application built for IT operations teams tracking laptops, monitors, docking stations, mobile devices, and network gear.

Originally built as a single-user **Java Swing + NetBeans + raw JDBC** desktop application (preserved permanently on the `legacy-swing` Git tag), the legacy version had four structural limitations common to early desktop prototypes:
1. **Unenforced Custody Lifecycle:** Anyone could flip an asset's `JComboBox` dropdown to `"In Use"` or `"Available"` without recording *which employee* took the device or *when* it was checked out or returned.
2. **Unwired Schema Tables:** Although `employees` and `allocations` existed in the old manual `database_setup.sql`, the Swing UI only talked to `assets`.
3. **Fragile Local Setup:** It relied on a manual SQL setup script (`INT AUTO_INCREMENT` IDs), an absolute local JAR path in `nbproject/project.properties`, and silent `e.printStackTrace()` error handling.
4. **No HTTP API or Browser Access:** Only a machine with JDK + NetBeans + local JDBC access could open the Swing `JFrame`.

The modernized full-stack architecture replaces that desktop client with a **Spring Boot 4.2.1 REST API**, **Flyway-versioned MySQL 8.0 schema**, and a **React 19 + TypeScript + Tailwind CSS v4 SPA** that enforces strict hardware custody invariants end-to-end.

### 1.2 10-Step Engineering Delivery Summary

| Step | Layer | Delivered Artifact(s) |
| :--- | :--- | :--- |
| **Step 1** | Infrastructure & Scaffold | `docker-compose.yml` (MySQL 8.0 bound to `127.0.0.1`), `.env.example`, `backend/pom.xml` (Java 21, Spring Boot 4.2.1, Springdoc 3.3.0), `application.yml`. |
| **Step 2** | Database DDL | Flyway `V1__init_schema.sql` (`employees`, `assets`, `allocations` with UUID keys, `ON DELETE RESTRICT`, `CHECK` constraints, and indexes). |
| **Step 3** | Domain Entities | `AssetStatus`, `Employee`, `Asset`, `Allocation` verified via Hibernate `ddl-auto: validate`. |
| **Step 4** | Data Access | `EmployeeRepository`, `AssetRepository`, `AllocationRepository` with `@EntityGraph(attributePaths = {"asset", "employee"})`. |
| **Step 5** | API Contracts & Errors | 8 Java `record` DTOs with Jakarta Bean Validation + `ConflictException`, `ApiErrorResponse`, and `GlobalExceptionHandler`. |
| **Step 6** | Business Logic | `@Transactional` `EmployeeService`, `AssetService`, and `AllocationService` enforcing atomic checkouts, returns, and delete guards. |
| **Step 7** | HTTP & OpenAPI | `CorsConfig`, `EmployeeController`, `AssetController`, `AllocationController`, `/swagger-ui.html`, and `@Transactional` `ApiIntegrationTests`. |
| **Step 8** | Frontend Foundation | Vite 7 (`@rollup/wasm-node`), Tailwind CSS v4, strict TypeScript, `src/types/api.ts`, and centralized Axios `src/api/client.ts`. |
| **Step 9** | Frontend UI | `App.tsx` (workspace navigation + connection warning), feature pages for assets, allocations, and employees, shared dialogs and form modals. |
| **Step 10** | Cleanup & Docs | Removed legacy Swing root files from `main`, hardened `.gitignore`, completed `README.md`, and passed full Git history secret audit. |

### 1.3 Non-Negotiable Engineering Rules

1. **Custody State Machine Integrity:** An asset can **never** enter `IN_USE` without creating an active `Allocation` tied to a real `Employee`, and an `IN_USE` asset can **never** be manually flipped back to `AVAILABLE`, `MAINTENANCE`, or `RETIRED` until its active allocation is returned (`409 Conflict`).
2. **Audit History Preservation (`ON DELETE RESTRICT`):** Once an employee or an asset has *any* allocation history (active or returned), deleting that employee or asset is blocked at both the Service layer (`409 Conflict` with actionable guidance to mark retired hardware `RETIRED`) and the MySQL foreign key layer (`ON DELETE RESTRICT`).
3. **Flyway Owns Schema (`ddl-auto: validate`):** Hibernate is strictly forbidden from mutating MySQL tables; it only validates Java `@Entity` mappings against Flyway's SQL schema at boot.
4. **No Open-Session-In-View (`open-in-view: false`):** All SQL queries and lazy-relationship joins execute inside `@Transactional` service methods—never inside controllers or Jackson JSON serialization.
5. **Strict DTO Boundary:** Controllers accept and return immutable Java `record` DTOs only; JPA entities never cross the HTTP boundary.
6. **UTC Audit Timestamps + SAST Calendar Dates:** Entity audit fields (`created_at`, `updated_at`) use UTC `Instant`, while human custody calendar dates (`checkout_date`, `return_date`) use `LocalDate` defaulted explicitly to South African Standard Time (`Africa/Johannesburg`, `UTC+2`) on both backend and frontend.
7. **Zero Secrets in Git & Loopback Database Binding:** `DB_PASSWORD` has no default fallback in `application.yml`, `.env` is gitignored across all history, and Docker MySQL binds strictly to `127.0.0.1:3306`.

### 1.4 System Architecture & Asset Custody State Machine

#### Full-Stack Component Architecture

```mermaid
flowchart LR
    subgraph Browser ["Frontend — React 19 + TypeScript + Vite 7 (Port 5173)"]
        APP["App.tsx (Workspace + Connection Banner)"]
        ASSETS["Assets Page + Asset Form"]
        ALLOCATIONS["Allocations Page + Checkout Form"]
        EMPLOYEES["Employees Page + Employee Form"]
        UI["Shared UI Components"]
        AX["Axios Client (src/api/client.ts)"]
        APP --> ASSETS
        APP --> ALLOCATIONS
        APP --> EMPLOYEES
        ASSETS --> UI
        ALLOCATIONS --> UI
        EMPLOYEES --> UI
        ASSETS --> AX
        ALLOCATIONS --> AX
        EMPLOYEES --> AX
    end

    subgraph Spring ["Backend — Spring Boot 4.2.1 + Java 21 (Port 8080)"]
        CORS["CorsConfig (Allows localhost:5173 on /api/**)"]
        CTRL["REST Controllers + @Valid (/api/v1/*)"]
        ADV["@RestControllerAdvice (GlobalExceptionHandler)"]
        SVC["@Transactional Services (Employee, Asset, Allocation)"]
        REPO["Spring Data JPA Repositories (@EntityGraph)"]
        FLY["Flyway Migrator (V1__init_schema.sql)"]

        CORS --> CTRL
        CTRL --> SVC
        SVC --> REPO
        CTRL -. "400 / 404 / 409 / 500" .-> ADV
    end

    subgraph Docker ["Database — Docker Loopback (127.0.0.1:3306)"]
        MYSQL[("MySQL 8.0 (it_asset_db)")]
    end

    AX -- "JSON Record DTOs over HTTP" --> CORS
    REPO -- "Hibernate 7.4 (ddl-auto: validate)" --> MYSQL
    FLY -- "Applies & validates SQL DDL on boot" --> MYSQL
```

#### Enforced Asset Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> AVAILABLE: POST /api/v1/assets (default)
    [*] --> MAINTENANCE: POST /api/v1/assets
    [*] --> RETIRED: POST /api/v1/assets

    AVAILABLE --> IN_USE: POST /api/v1/allocations/checkout (Atomic)
    IN_USE --> AVAILABLE: PATCH /api/v1/allocations/{id}/return (Atomic)

    AVAILABLE --> MAINTENANCE: PATCH /api/v1/assets/{id}/status
    MAINTENANCE --> AVAILABLE: PATCH /api/v1/assets/{id}/status
    AVAILABLE --> RETIRED: PATCH /api/v1/assets/{id}/status
    MAINTENANCE --> RETIRED: PATCH /api/v1/assets/{id}/status
    RETIRED --> AVAILABLE: PATCH /api/v1/assets/{id}/status
    RETIRED --> MAINTENANCE: PATCH /api/v1/assets/{id}/status
```

> [!NOTE]
> Notice what is **absent** from the state diagram above: there is **no** direct arrow from `[Create] -> IN_USE`, **no** direct `PATCH /assets/{id}/status` arrow into `IN_USE`, and **no** direct arrow out of `IN_USE` except through `PATCH /allocations/{id}/return`. Every illegal shortcut returns `409 Conflict` with a human-readable explanation.

---

## 2. Deep Dive — Infrastructure & Database Layer

### 2.1 Loopback-Secured Docker MySQL 8.0 & `.env` Hygiene

- **Files:** `docker-compose.yml`, `.env.example`, `.env` (gitignored)
- **How `docker-compose.yml` is hardened:**
  1. **Loopback Port Binding (`"127.0.0.1:${DB_PORT:-3306}:3306"`):** By default, writing `"3306:3306"` in Docker binds `0.0.0.0:3306`, exposing your database port to everyone on the same Wi-Fi/LAN network (often bypassing host firewall rules). Prefixing `127.0.0.1:` restricts TCP connections strictly to processes running on your local machine.
  2. **Environment-Driven Secrets:** `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, and `MYSQL_ROOT_PASSWORD` are injected from `.env`—zero credentials are hardcoded in `docker-compose.yml`.
  3. **Container Healthcheck:** Runs `mysqladmin ping -h 127.0.0.1 -u$$MYSQL_USER -p$$MYSQL_PASSWORD --silent` every `10s` (note the double `$$` so Docker Compose passes `$MYSQL_USER` through to the container shell instead of interpolating it on the host).
  4. **Named Volume (`mysql_data`):** Persists `/var/lib/mysql` across container restarts.

### 2.2 Flyway Schema Migrations & Hibernate `validate`

When Spring Boot starts:
1. **Spring Config Import** loads `../.env` (when launched from `backend/`) or `.env` (when launched from root) as properties.
2. **HikariCP** opens a pooled JDBC connection to `${DB_URL}` (`jdbc:mysql://localhost:3306/it_asset_db`) using the least-privileged application account (`it_asset_app`), not `root`.
3. **Flyway** inspects `flyway_schema_history`, verifies the CRC32 checksum of `V1__init_schema.sql`, and applies any new `V{N}__*.sql` migrations in numerical order.
4. **Hibernate ORM `7.4.18`** runs `ddl-auto: validate`, querying MySQL's `information_schema` to prove every `@Entity` class matches the exact SQL column names, lengths, and data types.

### 2.3 Core 3-Table Database Schema (`V1__init_schema.sql`)

- **File:** `backend/src/main/resources/db/migration/V1__init_schema.sql`

```mermaid
erDiagram
    EMPLOYEES ||--o{ ALLOCATIONS : "assigned via (ON DELETE RESTRICT)"
    ASSETS ||--o{ ALLOCATIONS : "checked out via (ON DELETE RESTRICT)"

    EMPLOYEES {
        varchar_36 id PK
        varchar_100 full_name
        varchar_50 department
        varchar_100 email UK
        datetime_6 created_at
        datetime_6 updated_at
    }
    ASSETS {
        varchar_36 id PK
        varchar_50 asset_tag UK
        varchar_50 device_type
        varchar_100 model_name
        varchar_100 serial_number UK
        varchar_20 status
        text notes
        datetime_6 created_at
        datetime_6 updated_at
    }
    ALLOCATIONS {
        varchar_36 id PK
        varchar_36 asset_id FK
        varchar_36 employee_id FK
        date checkout_date
        date return_date
        varchar_255 notes
        datetime_6 created_at
    }
```

#### Key MySQL 8.0 Design Decisions & *Why* They Exist

1. **`VARCHAR(36)` UUID Primary Keys + `utf8mb4_unicode_ci`:**
   - Every table uses 36-character canonical UUID strings (`xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`) with `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci` (full Unicode support and ACID row-level locking).
2. **Nullable `UNIQUE` on `assets.serial_number` (`uq_assets_serial_number`):**
   - Some peripherals (like unserialized monitors or docks) lack a manufacturer serial number (`NULL`), while serialized laptops must never share the same serial number. In SQL (`ANSI` & MySQL `InnoDB`), a `UNIQUE` index allows **multiple `NULL` rows** while strictly forbidding duplicate non-null values! (That is also why `AssetService` normalizes blank `""` serial numbers to `null` before saving—two empty strings `""` would collide on `UNIQUE`, whereas two `NULL`s do not!)
3. **MySQL 8.0.16+ Enforced `CHECK` Constraints:**
   - `chk_assets_status CHECK (status IN ('AVAILABLE', 'IN_USE', 'MAINTENANCE', 'RETIRED'))`: Blocks invalid lifecycle states even from direct SQL clients.
   - `chk_allocations_dates CHECK (return_date IS NULL OR return_date >= checkout_date)`: Guarantees an asset can never be recorded as returned earlier than the day it was checked out.
4. **Three Targeted Indexes:**
   - `idx_assets_status ON assets(status)`: Accelerates `?status=AVAILABLE` filtering.
   - `idx_allocations_asset_return ON allocations(asset_id, return_date)`: **Composite index** tailored specifically to our two hottest custody queries—checking whether an asset has an active unreturned checkout (`WHERE asset_id = ? AND return_date IS NULL`) and checking whether an asset has any history before deletion (`WHERE asset_id = ?`, using the leftmost prefix `asset_id`)!
   - `idx_allocations_employee_id ON allocations(employee_id)`: Accelerates employee deletion guard checks (`existsByEmployeeId`).

---

## 3. Deep Dive — Spring Boot Backend (Layer by Layer)

Dependencies flow strictly in one direction:
`Controller -> DTO -> Service -> Repository -> Entity -> MySQL` (with `GlobalExceptionHandler` acting as cross-cutting error advice).

### 3.1 Build, Dependencies & Runtime Config (`pom.xml`, `application.yml`)

- **`backend/pom.xml`:**
  - **Spring Boot `4.2.1`** targeting **Java `21`** (`<java.version>21</java.version>`).
  - `spring-boot-starter-webmvc` (Tomcat + Spring MVC + Jackson), `spring-boot-starter-data-jpa` (Hibernate 7.4 + HikariCP), `spring-boot-starter-validation` (Jakarta Bean Validation), `spring-boot-starter-flyway` + `flyway-mysql`, `mysql-connector-j` (`runtime`), and `springdoc-openapi-starter-webmvc-ui` (`3.3.0`).
  - Modular Spring Boot 4 test starters: `spring-boot-starter-webmvc-test`, `spring-boot-starter-data-jpa-test`, `spring-boot-starter-validation-test`, `spring-boot-starter-flyway-test`.
- **`backend/src/main/resources/application.yml`:**
  - `spring.config.import: optional:file:../.env[.properties], optional:file:.env[.properties]` loads local `.env` secrets automatically.
  - `spring.datasource.password: ${DB_PASSWORD}` deliberately omits a default value so misconfigured environments fail immediately at startup.
  - `spring.jpa.hibernate.ddl-auto: validate` and `spring.jpa.open-in-view: false`.

### 3.2 Entry Point & Component Scanning (`BackendApplication.java`)

- **File:** `backend/src/main/java/com/itmanager/backend/BackendApplication.java`
- Rooted at `com.itmanager.backend`, scanning all sub-packages (`config`, `controller`, `dto`, `entity`, `exception`, `repository`, `service`).

### 3.3 The `entity` Layer — JPA Domain Mapping for MySQL 8.0

**Location:** `backend/src/main/java/com/itmanager/backend/entity/`

| File | Table | Key Mappings & Responsibilities |
| :--- | :--- | :--- |
| `AssetStatus.java` | — | Enum (`AVAILABLE`, `IN_USE`, `MAINTENANCE`, `RETIRED`) matching `chk_assets_status`. |
| `Employee.java` | `employees` | UUID PK (`VARCHAR(36)`), `fullName`, `department`, unique `email`, UTC `createdAt` & `updatedAt` (`Instant`). |
| `Asset.java` | `assets` | UUID PK, unique `assetTag`, `deviceType`, `modelName`, nullable unique `serialNumber`, `AssetStatus` (`EnumType.STRING`), `TEXT` `notes`, UTC timestamps. |
| `Allocation.java` | `allocations` | UUID PK, `LAZY` `@ManyToOne` to `Asset` and `Employee`, `LocalDate checkoutDate`, nullable `LocalDate returnDate`, `notes` (`length = 255`), UTC `createdAt`. |

#### Crucial Hibernate 7 + MySQL Mapping Details
- **`@JdbcTypeCode(SqlTypes.VARCHAR)` on `UUID` and `@Enumerated(EnumType.STRING)`:** By default in Hibernate 6/7, a `java.util.UUID` maps to `BINARY(16)` on MySQL, and `@Enumerated(EnumType.STRING)` maps to MySQL's `ENUM(...)` column type—both of which would fail `ddl-auto: validate` against `VARCHAR(36)` and `VARCHAR(20)`! Adding `@JdbcTypeCode(SqlTypes.VARCHAR)` explicitly binds them as standard `VARCHAR` strings.
- **`@Column(name = "notes", columnDefinition = "TEXT")`:** Matches MySQL's `TEXT` type cleanly during schema validation.
- **`@ManyToOne(fetch = FetchType.LAZY, optional = false)` on `Allocation`:** Overrides JPA's dangerous `EAGER` default on `@ManyToOne` associations so `Asset` and `Employee` are only joined when explicitly requested via `@EntityGraph`.

### 3.4 The `repository` Layer — Uniqueness Guards, FK Checks & `@EntityGraph`

**Location:** `backend/src/main/java/com/itmanager/backend/repository/`

1. **`EmployeeRepository.java`:**
   - `findAllByOrderByCreatedAtDesc()` — Newest-first directory listing.
   - `existsByEmailIgnoreCase(String email)` — Pre-check on `POST` so duplicate emails return a clean domain `409 Conflict` message instead of a raw SQL constraint trace.
   - `existsByEmailIgnoreCaseAndIdNot(String email, UUID id)` — Pre-check on `PUT` allowing an employee to save updates while keeping *their own* email address unchanged, while blocking collisions with *other* employees!
2. **`AssetRepository.java`:**
   - `findAllByOrderByCreatedAtDesc()` & `findAllByStatusOrderByCreatedAtDesc(AssetStatus status)` — Powers both unfiltered and `?status=...` filtered asset listings.
   - `existsByAssetTagIgnoreCase` / `AndIdNot` and `existsBySerialNumberIgnoreCase` / `AndIdNot` — Case-insensitive duplicate tag & serial checks on create and update.
3. **`AllocationRepository.java`:**
   - `@EntityGraph(attributePaths = {"asset", "employee"})` on `findAllByOrderByCreatedAtDesc()`, `findAllByReturnDateIsNullOrderByCheckoutDateDesc()`, and `findWithDetailsById(UUID id)` — Hydrates `Allocation` + `Asset` + `Employee` in **one SQL `LEFT JOIN` query**, completely eliminating the `2N + 1` query problem under `open-in-view: false`.
   - `@EntityGraph(attributePaths = {"employee"})` on `findFirstByAssetIdAndReturnDateIsNull(UUID assetId)` — Fetches the active assignee for a single asset in one query.
   - `existsByAssetId(UUID)`, `existsByEmployeeId(UUID)`, `existsByAssetIdAndReturnDateIsNull(UUID)` — Fast `SELECT 1` guards for deletion protection and double-checkout prevention.

### 3.5 The `dto` Layer — Immutable Java `record`s & Bean Validation

**Location:** `backend/src/main/java/com/itmanager/backend/dto/`

| Record | Direction | Key Validation & Design Choices |
| :--- | :--- | :--- |
| `EmployeeRequest` | Inbound (`POST`/`PUT`) | `@NotBlank @Size(max=100) fullName`, `@Size(max=50) department`, `@NotBlank @Email @Size(max=100) email`. |
| `EmployeeResponse` | Outbound | `id`, `fullName`, `department`, `email`, `createdAt`, `updatedAt`. |
| `AssetRequest` | Inbound (`POST`/`PUT`) | `@NotBlank @Size(max=50) assetTag`, `@NotBlank @Size(max=50) deviceType`, `@NotBlank @Size(max=100) modelName`, `@Size(max=100) serialNumber`, optional `status`, `@Size(max=2000) notes`. |
| `AssetResponse` | Outbound | Includes flattened `assignedEmployeeId` and `assignedEmployeeName` (populated from active allocations!) so the Assets table displays *who* holds each laptop without extra frontend API calls. |
| `AssetStatusUpdateRequest` | Inbound (`PATCH`) | `@NotNull AssetStatus status`. |
| `CheckoutRequest` | Inbound (`POST /checkout`) | `@NotNull UUID assetId`, `@NotNull UUID employeeId`, `@NotNull LocalDate checkoutDate`, `@Size(max=255) notes`. |
| `ReturnAllocationRequest` | Inbound (`PATCH /return`) | Optional `LocalDate returnDate` (when omitted or null, backend defaults to today in SAST). |
| `AllocationResponse` | Outbound | Flattens `assetId`, `assetTag`, `assetModelName`, `employeeId`, `employeeName`, `employeeEmail`, `checkoutDate`, `returnDate`, `notes`, `createdAt`. |

### 3.6 The `service` Layer — Atomic Checkouts, Returns & Custody Invariants

**Location:** `backend/src/main/java/com/itmanager/backend/service/`

1. **`EmployeeService.java`:**
   - Normalizes emails (`trim().toLowerCase(Locale.ROOT)`) and converts blank optional `department` strings (`"   "`) to `null`.
   - `deleteEmployee(UUID id)` checks `allocationRepository.existsByEmployeeId(id)` and throws `ConflictException("Cannot delete employee with existing allocations")`.
2. **`AssetService.java`:**
   - **O(N) Batch Active-Assignee Enrichment in `getAllAssets`:** Instead of querying `allocations` once *per asset* in a loop (which would be an N+1 query!), `getAllAssets` runs **one** query (`findAllByReturnDateIsNullOrderByCheckoutDateDesc()`), indexes active assignees into a `Map<UUID, Employee>` keyed by `asset.id`, and attaches `assignedEmployeeId` + `assignedEmployeeName` to every `AssetResponse` in `O(1)` memory lookup time (`2` SQL queries total whether you have 5 assets or 5,000!).
   - **`createAsset` Invariant:** Blocks `targetStatus == AssetStatus.IN_USE` with `ConflictException("New assets cannot be created as IN_USE; create as AVAILABLE and check out via Allocations")`.
   - **`validateStatusTransition(boolean hasActiveAllocation, AssetStatus targetStatus)`:** Shared by both `updateAsset` (`PUT`) and `updateAssetStatus` (`PATCH`):
     - If `hasActiveAllocation && targetStatus != AssetStatus.IN_USE` -> throws `409 Conflict` (*"Asset is currently checked out; return the active allocation first"*).
     - If `!hasActiveAllocation && targetStatus == AssetStatus.IN_USE` -> throws `409 Conflict` (*"Use the Allocations checkout action to assign an employee and mark an asset IN_USE"*).
   - **`deleteAsset` Invariant:** Blocks deleting any asset with allocation history and advises setting status to `RETIRED` instead.
3. **`AllocationService.java`:**
   - **`checkoutAsset(CheckoutRequest)` (`@Transactional`):** Verifies both `Asset` and `Employee` exist (`404` if not), verifies `asset.getStatus() == AssetStatus.AVAILABLE` AND `!allocationRepository.existsByAssetIdAndReturnDateIsNull(asset.getId())` (`409` if unavailable), creates the `Allocation`, updates `asset.setStatus(AssetStatus.IN_USE)`, and flushes both inside a single atomic database transaction.
   - **`returnAsset(UUID allocationId, ReturnAllocationRequest)` (`@Transactional`):** Loads the allocation with `@EntityGraph`, rejects double-returns (`allocation.getReturnDate() != null` -> `409 Conflict`), resolves `returnDate` (defaulting to `LocalDate.now(ZoneId.of("Africa/Johannesburg"))` when omitted), rejects `returnDate.isBefore(checkoutDate)` (`400 Bad Request`), stamps `returnDate`, and restores `asset.setStatus(AssetStatus.AVAILABLE)` atomically.

### 3.7 The `exception` Layer — `ConflictException` & `@RestControllerAdvice`

**Location:** `backend/src/main/java/com/itmanager/backend/exception/`

- **`ConflictException.java`:** Clean domain `RuntimeException` representing HTTP `409 Conflict` business rule violations without coupling services to web or JDBC classes.
- **`ApiErrorResponse.java`:** `record(int status, String message, Instant timestamp, Map<String, String> errors)`.
- **`GlobalExceptionHandler.java`:** Maps:
  - `MethodArgumentNotValidException` -> `400 Bad Request` with per-field `errors` map.
  - `IllegalArgumentException`, `HttpMessageNotReadableException`, `MethodArgumentTypeMismatchException` -> `400 Bad Request` (e.g., `returnDate < checkoutDate`, invalid UUID in URL, unknown enum string).
  - `EntityNotFoundException` -> `404 Not Found`.
  - `ConflictException` & `DataIntegrityViolationException` -> `409 Conflict`.
  - `Exception` -> `500 Internal Server Error` (logs stack trace via SLF4J server-side, returns generic safe message to client).

### 3.8 The `config` & `controller` Layers — CORS, REST API & Swagger UI

- **`CorsConfig.java` (`config/`):** Permits `http://localhost:5173` on `/api/**` across `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS` (critically including `PATCH` for inline status updates and asset returns).
- **Controllers (`controller/`):** `EmployeeController` (`/api/v1/employees`), `AssetController` (`/api/v1/assets`), and `AllocationController` (`/api/v1/allocations`) annotated with OpenAPI `@Tag` and `@Operation` summaries for `http://localhost:8080/swagger-ui.html`.

| Method | Endpoint | Request Payload | Success | Description |
| :--- | :--- | :--- | :---: | :--- |
| `GET` | `/api/v1/employees` | — | `200` | List all employees newest-first. |
| `GET` | `/api/v1/employees/{id}` | — | `200` | Fetch single employee by UUID. |
| `POST` | `/api/v1/employees` | `@Valid EmployeeRequest` | `201` | Create employee (`409` on duplicate email). |
| `PUT` | `/api/v1/employees/{id}` | `@Valid EmployeeRequest` | `200` | Update employee (`409` on duplicate email). |
| `DELETE` | `/api/v1/employees/{id}` | — | `204` | Delete employee (`409` if allocations exist). |
| `GET` | `/api/v1/assets` | Optional `?status=...` | `200` | List assets enriched with active assignee info. |
| `GET` | `/api/v1/assets/{id}` | — | `200` | Fetch single asset with active assignee info. |
| `POST` | `/api/v1/assets` | `@Valid AssetRequest` | `201` | Register asset (`409` on duplicate tag/SN or `IN_USE`). |
| `PUT` | `/api/v1/assets/{id}` | `@Valid AssetRequest` | `200` | Update asset metadata & validated status. |
| `PATCH` | `/api/v1/assets/{id}/status` | `@Valid AssetStatusUpdateRequest` | `200` | Inline status transition (`409` if checked out / `IN_USE`). |
| `DELETE` | `/api/v1/assets/{id}` | — | `204` | Delete asset (`409` if allocation history exists). |
| `GET` | `/api/v1/allocations` | Optional `?activeOnly=true` | `200` | List active checkouts or full custody history. |
| `GET` | `/api/v1/allocations/{id}` | — | `200` | Fetch single allocation by UUID. |
| `POST` | `/api/v1/allocations/checkout` | `@Valid CheckoutRequest` | `201` | Atomically check out `AVAILABLE` asset -> `IN_USE`. |
| `PATCH` | `/api/v1/allocations/{id}/return` | Optional `ReturnAllocationRequest` | `200` | Atomically return active allocation -> `AVAILABLE`. |

### 3.9 Automated Verification (`BackendApplicationTests` & `ApiIntegrationTests`)

**Location:** `backend/src/test/java/com/itmanager/backend/`

- **`BackendApplicationTests.java`:** Verifies full Spring application context startup, Flyway migration validation, and Hibernate `ddl-auto: validate` against MySQL 8.0.
- **`ApiIntegrationTests.java` (`@SpringBootTest`, `@AutoConfigureMockMvc`, `@Transactional`):**
  1. `swaggerUiAndOpenApiDocsAreAccessible`: Asserts `/swagger-ui.html` redirects (`3xx`), `/swagger-ui/index.html` returns `200 OK`, and `/v3/api-docs` exposes `/api/v1/employees`, `/api/v1/assets`, and `/api/v1/allocations/checkout`.
  2. `corsAllowsViteFrontendOriginOnApiEndpoints`: Simulates a browser `OPTIONS /api/v1/assets` preflight from `Origin: http://localhost:5173` requesting `PATCH` and verifies `Access-Control-Allow-Origin` and `Access-Control-Allow-Methods`.
  3. `endToEndCheckoutGuardAndReturnLifecycle`: Executes the full HTTP lifecycle—creates employee -> creates asset (`AVAILABLE`) -> checks out asset (`IN_USE`, verifies `assignedEmployeeName` appears on `GET /api/v1/assets?status=IN_USE`) -> verifies manual `PATCH /status` to `AVAILABLE` is blocked (`409`) -> verifies `DELETE /employees/{id}` is blocked (`409`) -> executes bodyless one-click `PATCH /allocations/{id}/return` (`200`) -> verifies asset is restored to `AVAILABLE`. Because the test class is `@Transactional`, Spring rolls back every inserted test row automatically so your development database stays spotless!
  4. `validationErrorsReturnUniformBadRequestPayload`: Verifies blank `fullName` + invalid `email` returns `400 Bad Request` with `errors.fullName` and `errors.email`.

---

## 4. Deep Dive — React + TypeScript + Tailwind CSS v4 Frontend

### 4.1 Frontend Tooling, Strict TypeScript & Windows 11 Rollup Setup

- **Files:** `frontend/package.json`, `frontend/vite.config.ts`, `frontend/tsconfig.app.json`, `frontend/eslint.config.js`, `frontend/src/index.css`
- **Stack:** React `19.1`, TypeScript `5.8`, Vite `7.3` (`port: 5173`, `strictPort: true`), Tailwind CSS `4.1` (`@tailwindcss/vite`), Axios `1.9`, ESLint `9`.
- **Windows 11 Compatibility:** `"overrides": { "rollup": "npm:@rollup/wasm-node@^4.40.0" }` ensures Rollup uses its cross-platform WebAssembly bundle rather than platform-specific native binaries that can fail under Windows 11 Smart App Control or missing C++ runtimes.
- **Strict Type Safety:** `tsconfig.app.json` enforces `"strict": true`, `"noUnusedLocals": true`, `"noUnusedParameters": true`, `"verbatimModuleSyntax": true`, and `"erasableSyntaxOnly": true`.

### 4.2 Typed API Layer (`types/api.ts` & `api/client.ts`)

- **`frontend/src/types/api.ts`:** Mirrors every Java `record` DTO and `AssetStatus` literal union (`'AVAILABLE' | 'IN_USE' | 'MAINTENANCE' | 'RETIRED'`), plus `ASSET_STATUSES` constant array.
- **`frontend/src/api/client.ts`:**
  - Configures one `apiClient` Axios instance (`baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1'`, `10s` timeout).
  - Exports typed `employeeApi`, `assetApi`, and `allocationApi` modules.
  - Exports `isNetworkError(error)` (true when Axios receives no HTTP response because `localhost:8080` is down) and `getApiErrorMessage(error)` (joins field-level `ApiErrorResponse.errors` or returns `ApiErrorResponse.message`).

### 4.3 UI Components & UX Engineering (Workspace, Feature Pages & Shared UI)

1. **`frontend/src/App.tsx` (Workspace Coordinator):**
   - Loads `assets`, `allocations`, and `employees` concurrently via `Promise.all([assetApi.list(), allocationApi.list(false), employeeApi.list()])`.
   - Provides workspace navigation, the shared backend connection warning with retry, and a checkout modal available from both Assets and Custody.
2. **`frontend/src/features/assets/AssetsPage.tsx` and `AssetFormModal.tsx`:**
   - Shows a compact inventory status summary and keyword/status filters; search covers asset tag, device type, model, serial number, and custodian.
   - The add/edit form includes device-type suggestions. `IN_USE` is read-only and can only be changed through checkout/return; manual status choices exclude it.
   - Inline status changes use `PATCH /api/v1/assets/{id}/status` and display API errors in the page alert.
3. **`frontend/src/features/allocations/AllocationsPage.tsx` and `CheckoutModal.tsx`:**
   - **`getTodaySastIsoDate()`:** Uses `Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Johannesburg', ... }).formatToParts(new Date())` so the checkout date picker and one-click return payload always default to today's South African calendar date—even between midnight and `02:00` SAST when UTC is still on the previous day.
   - **Checkout Form:** Filters the asset selector strictly to `AVAILABLE` assets and displays contextual guidance if no available assets or employees exist yet.
   - **Custody Log Table:** Toggles between `Active Checkouts` and `Full History`, with a per-row loading-guarded **Return** button (`PATCH /api/v1/allocations/{id}/return`) that frees the asset back to `AVAILABLE` in one click.
4. **`frontend/src/features/employees/EmployeesPage.tsx` and `EmployeeFormModal.tsx`:**
   - Provides live search across name, email, and department, active assignment counts, and a separate add/edit form.
   - Employee deletion is confirmed and surfaces `409 Conflict` protection alerts when an employee has custody records.
5. **`frontend/src/components/ui/`:**
   - Contains shared `Modal`, `ConfirmDialog`, and icon components. The modal manages keyboard focus, traps Tab navigation, closes on Escape when idle, and restores focus on close.

---

## 5. Repository Structure & Developer Runbook

### Repository Layout

```text
it-asset-tracker/
├── .env                              # Local DB secrets (gitignored — never committed)
├── .env.example                      # Safe template for DB & Spring datasource variables
├── .gitignore
├── docker-compose.yml                # MySQL 8.0 (it-asset-mysql on 127.0.0.1:3306)
├── README.md                         # Concise 98-line engineering overview & API table
├── docs/
│   └── PROJECT_GUIDE.md              # This living architecture & engineering manual
├── backend/                          # Spring Boot 4.2.1 (Java 21 target, Maven Wrapper)
│   ├── pom.xml
│   ├── mvnw / mvnw.cmd
│   └── src/
│       ├── main/
│       │   ├── java/com/itmanager/backend/
│       │   │   ├── BackendApplication.java
│       │   │   ├── config/           # CorsConfig.java
│       │   │   ├── controller/       # EmployeeController, AssetController, AllocationController
│       │   │   ├── dto/              # 8 Java record Request/Response DTOs
│       │   │   ├── entity/           # AssetStatus, Employee, Asset, Allocation
│       │   │   ├── exception/        # ConflictException, ApiErrorResponse, GlobalExceptionHandler
│       │   │   ├── repository/       # EmployeeRepository, AssetRepository, AllocationRepository
│       │   │   └── service/          # EmployeeService, AssetService, AllocationService
│       │   └── resources/
│       │       ├── application.yml
│       │       └── db/migration/
│       │           └── V1__init_schema.sql
│       └── test/
│           └── java/com/itmanager/backend/
│               ├── BackendApplicationTests.java
│               └── ApiIntegrationTests.java
└── frontend/                         # React 19 + TypeScript 5.8 + Vite 7 + Tailwind v4
    ├── index.html
    ├── package.json
    ├── vite.config.ts
    └── src/
        ├── App.tsx
        ├── index.css
        ├── main.tsx
        ├── api/
        │   └── client.ts             # Centralized Axios client & error helpers
        ├── components/
        │   └── ui/
        │       ├── ConfirmDialog.tsx
        │       ├── Icons.tsx
        │       └── Modal.tsx
        ├── features/
        │   ├── allocations/
        │   │   ├── AllocationsPage.tsx
        │   │   └── CheckoutModal.tsx
        │   ├── assets/
        │   │   ├── AssetFormModal.tsx
        │   │   ├── AssetsPage.tsx
        │   │   └── assetStatus.ts
        │   └── employees/
        │       ├── EmployeeFormModal.tsx
        │       └── EmployeesPage.tsx
        └── types/
            └── api.ts                # TypeScript mirrors of Java record DTOs
```

### Daily Startup & Verification Commands (Windows PowerShell)

```powershell
# 1. Start MySQL 8.0 in Docker (from repo root)
cd C:\Users\pc\Documents\it-asset-tracker
docker compose up -d

# 2. Terminal Tab 1 — Start Spring Boot Backend (Port 8080 + Swagger UI)
cd C:\Users\pc\Documents\it-asset-tracker\backend
.\mvnw.cmd spring-boot:run
# API Base:   http://localhost:8080/api/v1
# Swagger UI: http://localhost:8080/swagger-ui.html

# 3. Terminal Tab 2 — Start React + Vite Frontend (Port 5173)
cd C:\Users\pc\Documents\it-asset-tracker\frontend
npm.cmd run dev
# Web App:    http://localhost:5173

# 4. Run Automated Quality & Integration Checks Anytime
cd C:\Users\pc\Documents\it-asset-tracker\backend; .\mvnw.cmd test
cd C:\Users\pc\Documents\it-asset-tracker\frontend; npm.cmd run lint; npm.cmd run build
```

---

## 6. Future Production Roadmap

When extending **IT Asset Tracker** beyond a single-team local tool into a multi-admin enterprise deployment, evolve it in these four clean increments:

1. **Authentication & Role-Based Access Control (Spring Security + JWT):**
   - Add `users` table (`V2__add_auth_users.sql`) with `ADMIN` (can mutate assets/checkouts) and `AUDITOR` (read-only) roles, stateless JWT access tokens + `HttpOnly` refresh cookies, and restrict `/swagger-ui.html` in production (`springdoc.swagger-ui.enabled=false`).
2. **Optimistic Concurrency & Database-Level Active Checkout Uniqueness:**
   - Add `@Version` optimistic locking (`V3__add_asset_version.sql`) on `Asset` so simultaneous checkout clicks by two IT admins deterministically fail the second transaction with `409 Conflict`.
3. **Server-Side Pagination & CSV Custody Export:**
   - Add `Pageable` endpoints (`?page=0&size=25`) for large hardware fleets (10,000+ assets) and a streaming CSV audit report endpoint (`GET /api/v1/allocations/export.csv`) for annual hardware compliance audits.
4. **Testcontainers MySQL & GitHub Actions CI/CD:**
   - Add `org.testcontainers:mysql` with Spring Boot `@ServiceConnection` so `.\mvnw.cmd test` spins up its own disposable MySQL 8.0 container automatically inside GitHub Actions on every push.
