# Data Access Patterns

<cite>
**Referenced Files in This Document**
- [database.js](file://backend/config/database.js)
- [server.js](file://backend/server.js)
- [redis.js](file://backend/redis.js)
- [User.js](file://backend/models/User.js)
- [HealthRecord.js](file://backend/models/HealthRecord.js)
- [WearableData.js](file://backend/models/WearableData.js)
- [Alert.js](file://backend/models/Alert.js)
- [Baseline.js](file://backend/models/Baseline.js)
- [healthController.js](file://backend/controllers/healthController.js)
- [wearableController.js](file://backend/controllers/wearableController.js)
- [alertController.js](file://backend/controllers/alertController.js)
- [baselineService.js](file://backend/services/baselineService.js)
- [alertService.js](file://backend/services/alertService.js)
- [healthRoutes.js](file://backend/routes/healthRoutes.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Dependency Analysis](#dependency-analysis)
7. [Performance Considerations](#performance-considerations)
8. [Troubleshooting Guide](#troubleshooting-guide)
9. [Conclusion](#conclusion)

## Introduction
This document describes data access patterns and query optimization strategies used in the Cardio Sentinel database for cardiovascular health monitoring. It covers CRUD operations, aggregation pipelines, analytical queries, real-time retrieval, historical trend analysis, and batch workflows. It also documents pagination strategies, sorting and filtering approaches, Redis caching integration, query result optimization, data transformation patterns, performance benchmarking, monitoring techniques, and consistency considerations for distributed healthcare data.

## Project Structure
The backend uses Express.js with Mongoose ODM for MongoDB. Controllers orchestrate requests, services encapsulate domain logic, models define schemas, and routes expose endpoints. Real-time updates leverage Socket.IO. Redis is integrated for optional caching.

```mermaid
graph TB
subgraph "Backend"
S["server.js"]
RDS["redis.js"]
DB["database.js"]
HC["healthController.js"]
WC["wearableController.js"]
AC["alertController.js"]
HS["healthRoutes.js"]
WS["wearableRoutes.js"]
UM["User.js"]
HR["HealthRecord.js"]
WD["WearableData.js"]
AL["Alert.js"]
BL["Baseline.js"]
end
S --> HS
S --> WS
S --> RDS
S --> DB
HC --> HR
HC --> BL
HC --> AL
WC --> WD
AC --> AL
HR --> UM
WD --> UM
AL --> UM
BL --> UM
```

**Diagram sources**
- [server.js:1-130](file://backend/server.js#L1-L130)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [alertController.js:1-45](file://backend/controllers/alertController.js#L1-L45)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [database.js:1-24](file://backend/config/database.js#L1-L24)

**Section sources**
- [server.js:1-130](file://backend/server.js#L1-L130)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)

## Core Components
- Data persistence: MongoDB via Mongoose with explicit schemas for Users, Health Records, Wearable Data, Alerts, and Baseline profiles.
- Real-time streaming: Socket.IO emits wearable updates to connected clients.
- Optional caching: Redis client initialization and health checks.
- Authentication and authorization: Middleware applied to routes to enforce roles and permissions.
- Domain services: Alert evaluation and baseline calculation services.

Key data access patterns:
- CRUD on HealthRecord and WearableData with population and selective field projection.
- Filtering by patient and temporal windows for wearable history.
- Sorting by timestamps for chronological order.
- Upsert and aggregation-like computations for baseline profiles.

**Section sources**
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [alertController.js:1-45](file://backend/controllers/alertController.js#L1-L45)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)

## Architecture Overview
The system integrates REST APIs, real-time streaming, and optional caching. Controllers handle requests, services encapsulate domain logic, and models define data structures. Redis is initialized at startup and can be leveraged for caching strategies.

```mermaid
graph TB
Client["Client Apps"]
API["REST API Layer<br/>Express Routes"]
Ctlr["Controllers"]
Svc["Services"]
Model["Mongoose Models"]
DBMS["MongoDB"]
Cache["Redis"]
WS["Socket.IO"]
Client --> API
API --> Ctlr
Ctlr --> Svc
Ctlr --> Model
Svc --> Model
Model --> DBMS
Ctlr --> Cache
Ctlr --> WS
```

**Diagram sources**
- [server.js:1-130](file://backend/server.js#L1-L130)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [alertController.js:1-45](file://backend/controllers/alertController.js#L1-L45)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [database.js:1-24](file://backend/config/database.js#L1-L24)

## Detailed Component Analysis

### Health Records: CRUD, Aggregation, and Analytics
- Creation: Controllers assign patient/doctor context, persist HealthRecord, compute AI analysis, update risk score, optionally trigger alerts, and recalculate baseline asynchronously.
- Retrieval: List records per patient sorted by reverse chronological order; populate doctor/patient references; fetch single record with population; longitudinal analysis endpoint filters by date range and projects selected fields before sending to ML service.
- Updates: Doctor can edit records; baseline recalculated afterward.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Route as "healthRoutes.js"
participant Ctrl as "healthController.js"
participant Model as "HealthRecord.js"
participant Svc as "baselineService.js"
participant AlertSvc as "alertService.js"
Client->>Route : POST /api/health/records
Route->>Ctrl : createHealthRecord()
Ctrl->>Model : create(record)
Ctrl->>Ctrl : analyzeHealthRecord()
Ctrl->>Model : save(aiAnalysis, riskScore)
Ctrl->>Svc : updateBaseline(patientId)
alt riskScore threshold met
Ctrl->>AlertSvc : evaluateAndCreateAlert()
end
Ctrl-->>Client : 201 HealthRecord
```

**Diagram sources**
- [healthRoutes.js:14-16](file://backend/routes/healthRoutes.js#L14-L16)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)

Common query patterns:
- Sort by recordDate descending for recent-first lists.
- Populate foreign keys for human-readable references.
- Select subsets of fields for analytics endpoints to reduce payload size.
- Filter by date range for longitudinal analysis.

Pagination and limits:
- Controllers apply sort and limit where appropriate (e.g., baseline computation uses a small fixed limit).
- For large datasets, consider cursor-based pagination or server-side paging with skip/take.

Filtering and sorting:
- Use patient ID equality filter.
- Use date range filters on recordDate.
- Sort by timestamps for time-series order.

Aggregation pipeline ideas (conceptual):
- Group vitals by month/year for trend charts.
- Compute rolling averages for heart rate or blood pressure.
- Derive categorical risk bins for dashboards.

**Section sources**
- [healthController.js:80-150](file://backend/controllers/healthController.js#L80-L150)
- [healthController.js:157-214](file://backend/controllers/healthController.js#L157-L214)
- [healthRoutes.js:14-26](file://backend/routes/healthRoutes.js#L14-L26)
- [HealthRecord.js:14-87](file://backend/models/HealthRecord.js#L14-L87)

### Wearable Data: Real-Time Ingestion and Historical Queries
- Ingestion: Accepts device payloads, validates required fields, persists WearableData, and emits a real-time update via Socket.IO to subscribed clients.
- Latest data: Returns the most recent synced record within the last 24 hours for a given patient.
- History: Returns paginated time-series data for a given window, sorted by timestamp descending.

```mermaid
sequenceDiagram
participant Device as "Wearable Device"
participant Route as "wearableRoutes.js"
participant Ctrl as "wearableController.js"
participant Model as "WearableData.js"
participant WS as "Socket.IO"
Device->>Route : POST /api/wearable/ingest
Route->>Ctrl : ingestWearableData()
Ctrl->>Model : save(document)
Ctrl->>WS : emit("wearable_update", payload)
Ctrl-->>Device : 201 success
```

**Diagram sources**
- [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [server.js:20-48](file://backend/server.js#L20-L48)

Time-series optimization:
- Schema defines a timeseries configuration with timeField and granularity suitable for time-series indexing.

Pagination and limits:
- History endpoint supports configurable hours window and limit.

Filtering and sorting:
- Equality filter on patient.
- Timestamp range filter.
- Sort by timestamp descending for newest-first.

**Section sources**
- [wearableController.js:76-185](file://backend/controllers/wearableController.js#L76-L185)
- [wearableRoutes.js:16-23](file://backend/routes/wearableRoutes.js#L16-L23)
- [WearableData.js:36-44](file://backend/models/WearableData.js#L36-L44)

### Alerts: Doctor Notifications and Read Status
- Retrieve alerts for a doctor, sorted by creation time descending, with patient metadata populated.
- Mark an alert as read by updating isRead.

```mermaid
sequenceDiagram
participant Client as "Doctor Client"
participant Route as "alertRoutes.js"
participant Ctrl as "alertController.js"
participant Model as "Alert.js"
Client->>Route : GET /api/alerts
Route->>Ctrl : getDoctorAlerts()
Ctrl->>Model : find(doctor=userId).sort(-createdAt).populate(patient)
Ctrl-->>Client : 200 alerts
Client->>Route : PUT /api/alerts/ : id/read
Route->>Ctrl : markAlertRead()
Ctrl->>Model : findByIdAndUpdate(isRead=true)
Ctrl-->>Client : 200 updated alert
```

**Diagram sources**
- [alertController.js:8-44](file://backend/controllers/alertController.js#L8-L44)
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)

**Section sources**
- [alertController.js:1-45](file://backend/controllers/alertController.js#L1-L45)

### Baseline Profiles: Batch Computation and Upserts
- Computes recent baselines from the latest N health records per patient and stores means and standard deviations for selected vitals.
- Uses findOneAndUpdate with upsert to maintain a single baseline per patient.

```mermaid
flowchart TD
Start(["Start updateBaseline(patientId)"]) --> Fetch["Fetch recent records<br/>sort(recordDate asc)<br/>limit(20)"]
Fetch --> Enough{"Enough records?<br/>>= 3"}
Enough --> |No| EndNoop["Exit without changes"]
Enough --> |Yes| Extract["Extract vitals:<br/>heartRate, systolic, diastolic, oxygenSaturation"]
Extract --> Compute["Compute mean and std per vital"]
Compute --> Upsert["findOneAndUpdate<br/>upsert=true<br/>update vitals, sampleCount, lastUpdated"]
Upsert --> EndOk["Done"]
```

**Diagram sources**
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)

**Section sources**
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)

### Alerts Evaluation: Risk-Based Thresholds
- Evaluates AI risk score and creates alerts with severity categories and metadata.

```mermaid
flowchart TD
A["evaluateAndCreateAlert(params)"] --> Check["Check aiAnalysis.riskScore exists"]
Check --> |No| Exit["Return without alert"]
Check --> |Yes| Decide["Compare riskScore thresholds"]
Decide --> Critical{">= 80?"}
Critical --> |Yes| CreateC["Create critical alert"]
Critical --> |No| Warn{">= 60?"}
Warn --> |Yes| CreateW["Create warning alert"]
Warn --> |No| Mild{">= 40?"}
Mild --> |Yes| CreateI["Create info alert"]
Mild --> |No| Exit
CreateC --> Done["Done"]
CreateW --> Done
CreateI --> Done
```

**Diagram sources**
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)

**Section sources**
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)

## Dependency Analysis
- Controllers depend on models and services.
- Services depend on models for data access.
- Routes depend on controllers.
- Server initializes database and Redis connections and attaches Socket.IO.

```mermaid
graph LR
Routes["Routes"] --> Controllers["Controllers"]
Controllers --> Services["Services"]
Controllers --> Models["Models"]
Services --> Models
Server["server.js"] --> Routes
Server --> Redis["redis.js"]
Server --> DB["database.js"]
```

**Diagram sources**
- [server.js:1-130](file://backend/server.js#L1-L130)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [alertController.js:1-45](file://backend/controllers/alertController.js#L1-L45)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [database.js:1-24](file://backend/config/database.js#L1-L24)

**Section sources**
- [server.js:1-130](file://backend/server.js#L1-L130)

## Performance Considerations
- Indexing recommendations:
  - Compound indexes for frequent filters: (patient, recordDate), (patient, timestamp, synced).
  - TTL collections for wearable history if retention policies are enforced.
- Query optimization:
  - Use projections to limit returned fields for list views.
  - Prefer sort-and-limit for recent-first queries.
  - Avoid N+1 queries by populating where necessary but selectively.
- Caching strategies with Redis:
  - Cache frequently accessed lists (e.g., recent health records per patient) with short TTLs.
  - Cache computed analytics results keyed by patient and date range.
  - Use optimistic concurrency for cache entries to avoid stale reads.
- Asynchronous processing:
  - Defer non-critical tasks (baseline recomputation, alert generation) to prevent blocking primary requests.
- Monitoring and observability:
  - Track slow queries and timeouts.
  - Monitor Socket.IO connection counts and emit rates.
  - Observe Redis hit ratio and latency.
- Benchmarking:
  - Measure p50/p95/p99 latency for CRUD endpoints.
  - Stress-test ingestion endpoints under load.
  - Validate aggregation performance with larger time windows.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Database connectivity:
  - Startup logs indicate MongoDB connection status; offline mode continues with limited functionality.
- Redis availability:
  - Redis client attempts to connect and performs a health check; if unavailable, the system continues without caching.
- Error handling:
  - Centralized error handler middleware ensures consistent error responses.
- Common issues:
  - Missing patient context in ingestion: ensure patientId is present.
  - Unauthorized access: verify role-based authorization middleware is applied.
  - Slow queries: confirm proper indexes and avoid unnecessary population.

**Section sources**
- [database.js:8-21](file://backend/config/database.js#L8-L21)
- [server.js:92-114](file://backend/server.js#L92-L114)
- [redis.js:5-34](file://backend/redis.js#L5-L34)

## Conclusion
Cardio Sentinel employs straightforward, well-encapsulated data access patterns leveraging Mongoose models, controller-driven workflows, and optional Redis caching. Real-time ingestion and streaming complement batch analytics and historical trend analysis. To scale, prioritize targeted indexing, selective projections, asynchronous processing, and robust monitoring. Apply consistent authorization and ensure resilient fallbacks when external systems (database, Redis) are unavailable.