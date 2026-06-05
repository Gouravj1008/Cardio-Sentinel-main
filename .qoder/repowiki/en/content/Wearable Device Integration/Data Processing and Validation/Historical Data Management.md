# Historical Data Management

<cite>
**Referenced Files in This Document**
- [WearableData.js](file://backend/models/WearableData.js)
- [database.js](file://backend/config/database.js)
- [wearableController.js](file://backend/controllers/wearableController.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [HealthRecord.js](file://backend/models/HealthRecord.js)
- [Baseline.js](file://backend/models/Baseline.js)
- [baselineService.js](file://backend/services/baselineService.js)
- [analyzer.py](file://backend/services/analyzer.py)
- [risk_model.py](file://ml-models/models/risk_model.py)
- [server.js](file://backend/server.js)
- [redis.js](file://backend/redis.js)
- [auditLogger.js](file://backend/utils/auditLogger.js)
- [testWearableIntegration.js](file://backend/scripts/testWearableIntegration.js)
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
10. [Appendices](#appendices)

## Introduction
This document explains the historical wearable data management system in the Cardio Sentinel platform. It covers the time-series data storage architecture, indexing strategies for efficient querying, and lifecycle management of continuous health metrics. It also documents the database schema for storing wearable-derived vitals, query optimization techniques for large datasets, pagination strategies for historical retrieval, aging policies, cleanup procedures, and backup strategies. Examples of time-based queries, aggregation functions, and analytical reporting capabilities are included, along with data retention and compliance considerations for healthcare environments.

## Project Structure
The wearable data management spans several backend modules:
- Data model: a Mongoose schema optimized for time-series ingestion and querying
- API layer: Express routes and controllers for ingestion, retrieval, and updates
- Analytics: baseline modeling and deviation detection
- Infrastructure: database connectivity, Redis caching, and audit logging
- Real-time: Socket.IO integration for live telemetry emission

```mermaid
graph TB
subgraph "API Layer"
R["Routes: wearableRoutes.js"]
C["Controller: wearableController.js"]
end
subgraph "Data Layer"
M["Model: WearableData.js"]
HR["Model: HealthRecord.js"]
BL["Model: Baseline.js"]
end
subgraph "Services"
BS["Service: baselineService.js"]
AZ["Analyzer: analyzer.py"]
RM["Risk Model: risk_model.py"]
end
subgraph "Infrastructure"
DB["Config: database.js"]
SV["Server: server.js"]
RD["Redis: redis.js"]
AL["Audit: auditLogger.js"]
end
R --> C
C --> M
C --> HR
BS --> BL
BS --> HR
AZ --> BL
RM --> AZ
DB --> SV
RD --> SV
AL --> C
```

**Diagram sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-305](file://backend/controllers/wearableController.js#L1-L305)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [database.js:1-24](file://backend/config/database.js#L1-L24)
- [server.js:1-118](file://backend/server.js#L1-L118)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)

**Section sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-305](file://backend/controllers/wearableController.js#L1-L305)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [database.js:1-24](file://backend/config/database.js#L1-L24)
- [server.js:1-118](file://backend/server.js#L1-L118)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)

## Core Components
- WearableData model: stores continuous health metrics with time-series optimization and per-patient partitioning metadata
- Wearable ingestion controller: validates and persists incoming data, emits real-time telemetry
- History retrieval controller: paginated time-range queries with authorization checks
- Baseline model and service: maintain patient-specific baselines for deviation analysis
- Analyzer and risk model: compute deviations and risk scores aligned with WHO guidelines
- Database and Redis: connection management and optional caching
- Audit logger: non-blocking audit trail construction

Key implementation references:
- [WearableData schema definition:4-46](file://backend/models/WearableData.js#L4-L46)
- [Wearable ingestion endpoint:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [Latest data retrieval:159-216](file://backend/controllers/wearableController.js#L159-L216)
- [History retrieval with pagination:222-268](file://backend/controllers/wearableController.js#L222-L268)
- [Baseline calculation service:4-33](file://backend/services/baselineService.js#L4-L33)
- [Analyzer using baseline:4-19](file://backend/services/analyzer.py#L4-L19)
- [Risk model scoring:3-40](file://ml-models/models/risk_model.py#L3-L40)
- [Database connection:8-21](file://backend/config/database.js#L8-L21)
- [Redis client:5-34](file://backend/redis.js#L5-L34)
- [Audit logging:7-47](file://backend/utils/auditLogger.js#L7-L47)

**Section sources**
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)
- [wearableController.js:74-268](file://backend/controllers/wearableController.js#L74-L268)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [database.js:1-24](file://backend/config/database.js#L1-L24)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)

## Architecture Overview
The system integrates ingestion, persistence, analytics, and real-time telemetry:
- Clients POST wearable data to the ingestion endpoint
- The controller validates payload, persists to the WearableData collection, and emits Socket.IO events
- Consumers can GET latest or history endpoints with time-range and limit controls
- Baseline and deviation analysis enrich insights
- Risk scoring aligns with clinical guidelines

```mermaid
sequenceDiagram
participant Client as "Client"
participant Router as "Routes"
participant Controller as "WearableController"
participant Model as "WearableData Model"
participant IO as "Socket.IO"
Client->>Router : "POST /api/wearable/ingest"
Router->>Controller : "ingestWearableData()"
Controller->>Controller : "validate payload"
Controller->>Model : "create WearableData"
Model-->>Controller : "saved document"
Controller->>IO : "emit wearable_update"
Controller->>IO : "emit telemetry_update"
Controller-->>Client : "201 Created"
```

**Diagram sources**
- [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)
- [server.js:20-36](file://backend/server.js#L20-L36)

**Section sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [server.js:1-118](file://backend/server.js#L1-L118)

## Detailed Component Analysis

### WearableData Schema and Time-Series Design
The WearableData schema is optimized for time-series ingestion and querying:
- Composite time-series configuration with a time field, per-series metadata, and granularity
- Embedded data structure for heart rate, steps, calories, sleep, activity minutes, blood pressure, blood sugar, oxygen saturation, stress score, and skin temperature
- Indexing for patient and timestamp enables efficient range queries and sorting

```mermaid
erDiagram
WEARABLE_DATA {
objectid _id
objectid patient
string deviceId
enum deviceType
date timestamp
number heartRate
number steps
number caloriesBurned
number sleepDuration
number activeMinutes
number bloodPressure_systolic
number bloodPressure_diastolic
number bloodSugar
number oxygenLevel
number stressScore
number skinTemp
boolean synced
date createdAt
date updatedAt
}
USER {
objectid _id
string email
string role
}
WEARABLE_DATA }o--|| USER : "references"
```

**Diagram sources**
- [WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)
- [HealthRecord.js:4-87](file://backend/models/HealthRecord.js#L4-L87)

**Section sources**
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)

### Ingestion Pipeline and Real-Time Telemetry
The ingestion pipeline:
- Validates presence of patient identifier and data payload
- Constructs a WearableData document with embedded vitals
- Saves to the database and emits two Socket.IO events:
  - wearable_update: broadcast for live dashboards
  - telemetry_update: risk metrics derived from real-time vitals

```mermaid
sequenceDiagram
participant Controller as "WearableController"
participant Model as "WearableData Model"
participant IO as "Socket.IO"
Controller->>Controller : "calculateRiskIndex()"
Controller->>Controller : "calculateAnomalyRate()"
Controller->>Model : "save()"
Model-->>Controller : "document"
Controller->>IO : "emit wearable_update"
Controller->>IO : "emit telemetry_update"
```

**Diagram sources**
- [wearableController.js:8-67](file://backend/controllers/wearableController.js#L8-L67)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)

**Section sources**
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)

### Latest Data Retrieval
The latest endpoint:
- Enforces authorization (patient or doctor)
- Queries the latest synced record within the last 24 hours
- Sorts by timestamp descending and limits to one result

```mermaid
flowchart TD
Start(["GET /api/wearable/latest/:patientId"]) --> Auth["Authorize caller"]
Auth --> Query["Find latest synced record<br/>within last 24 hours"]
Query --> Sort["Sort by timestamp desc"]
Sort --> Limit["Limit to 1"]
Limit --> Found{"Found?"}
Found --> |Yes| Return["Return latest record"]
Found --> |No| NotFound["Return 404"]
```

**Diagram sources**
- [wearableController.js:159-216](file://backend/controllers/wearableController.js#L159-L216)

**Section sources**
- [wearableController.js:159-216](file://backend/controllers/wearableController.js#L159-L216)

### Historical Data Retrieval and Pagination
The history endpoint:
- Accepts hours and limit query parameters
- Enforces authorization (patient or doctor)
- Filters by patient and time range, sorts descending, and applies limit

```mermaid
flowchart TD
Start(["GET /api/wearable/history/:patientId?hours=&limit="]) --> Auth["Authorize caller"]
Auth --> Params["Parse hours and limit"]
Params --> Query["Find records by patient and timestamp >= now - hours"]
Query --> Sort["Sort by timestamp desc"]
Sort --> Limit["Apply limit"]
Limit --> Return["Return paginated results"]
```

**Diagram sources**
- [wearableController.js:222-268](file://backend/controllers/wearableController.js#L222-L268)

**Section sources**
- [wearableController.js:222-268](file://backend/controllers/wearableController.js#L222-L268)

### Baseline Modeling and Deviation Detection
Baseline service:
- Builds a rolling baseline from recent health records
- Computes mean and standard deviation for selected vitals
- Stores baseline per patient for deviation analysis

Analyzer:
- Compares current vitals against patient-specific baseline
- Produces deviation indicators for actionable insights

```mermaid
flowchart TD
Start(["Update Baseline"]) --> Load["Load recent HealthRecords for patient"]
Load --> Compute["Compute mean and std for vitals"]
Compute --> Upsert["Upsert Baseline document"]
Upsert --> Ready["Baseline ready"]
Deviation(["Analyze Current Vitals"]) --> Compare["Compare vitals vs baseline"]
Compare --> Report["Produce deviation report"]
```

**Diagram sources**
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)
- [Baseline.js:3-36](file://backend/models/Baseline.js#L3-L36)
- [HealthRecord.js:18-84](file://backend/models/HealthRecord.js#L18-L84)

**Section sources**
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)

### Risk Scoring and Clinical Alignment
Risk model:
- Calculates a composite risk score based on heart rate, blood pressure thresholds, oxygen saturation, and BMI
- Returns risk score and contributing factors aligned with WHO guidelines

```mermaid
flowchart TD
Start(["Calculate Cardio Risk"]) --> Inputs["Read vitals: HR, Sys/Dia, SpO2, BMI"]
Inputs --> Factors["Evaluate thresholds"]
Factors --> Sum["Sum risk factors"]
Sum --> Clamp["Clamp to 0-100"]
Clamp --> Output["Return riskScore and riskFactors"]
```

**Diagram sources**
- [risk_model.py:3-40](file://ml-models/models/risk_model.py#L3-L40)

**Section sources**
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)

### Database Connectivity and Infrastructure
Database:
- Connects to MongoDB Atlas using environment-provided URI
- Uses Google DNS servers for reliable hostname resolution
- Graceful handling of connection failures in production

Redis:
- Optional caching layer for session or transient metrics
- Non-blocking connection attempts with error logging

Audit logging:
- Non-invasive audit trail builder capturing user actions, IP, and user agent
- Can be extended to persist audits to a dedicated collection

**Section sources**
- [database.js:1-24](file://backend/config/database.js#L1-L24)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)

## Dependency Analysis
The wearable data module depends on:
- Routes and controllers for API exposure and authorization
- Mongoose model for persistence and time-series optimization
- Socket.IO for real-time telemetry
- Baseline and analyzer services for contextual insights
- Risk model for clinical scoring

```mermaid
graph LR
Routes["wearableRoutes.js"] --> Controller["wearableController.js"]
Controller --> Model["WearableData.js"]
Controller --> IO["server.js (Socket.IO)"]
Controller --> Health["HealthRecord.js"]
BaselineSvc["baselineService.js"] --> BaselineModel["Baseline.js"]
BaselineSvc --> Health
Analyzer["analyzer.py"] --> BaselineModel
Risk["risk_model.py"] --> Analyzer
DB["database.js"] --> Server["server.js"]
Redis["redis.js"] --> Server
Audit["auditLogger.js"] --> Controller
```

**Diagram sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-305](file://backend/controllers/wearableController.js#L1-L305)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [database.js:1-24](file://backend/config/database.js#L1-L24)
- [server.js:1-118](file://backend/server.js#L1-L118)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)

**Section sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-305](file://backend/controllers/wearableController.js#L1-L305)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [database.js:1-24](file://backend/config/database.js#L1-L24)
- [server.js:1-118](file://backend/server.js#L1-L118)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)

## Performance Considerations
- Time-series indexing: The WearableData schema defines a time-series configuration with a time field and granularity suitable for minute-level data. This supports efficient range scans and aggregation over time windows.
- Query patterns:
  - Latest record: filter by patient and timestamp within the last 24 hours, sort descending, limit 1
  - History: filter by patient and timestamp within a configurable hours window, sort descending, apply limit
- Pagination: The history endpoint accepts a limit parameter to constrain result size; combine with hours to bound dataset size.
- Sorting and limits: Both latest and history endpoints rely on a descending sort on timestamp and a limit to keep memory and network usage predictable.
- Caching: Redis can cache frequently accessed baselines or recent summaries to reduce database load.
- Network and throughput: Socket.IO emits events on ingestion; batch or throttle emissions if ingestion rates spike to avoid overwhelming clients.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Database connectivity failures:
  - The database connection logs errors and exits in production; in non-production, it continues without MongoDB. Verify the MongoDB URI and network connectivity.
- Socket.IO real-time updates:
  - Ensure the server initializes Socket.IO and attaches it to the app instance. Confirm clients connect with proper authorization headers.
- Authorization errors:
  - Latest and history endpoints enforce authorization; confirm the caller is either the patient or a doctor.
- Audit logging:
  - Audit logging is non-blocking; failures are logged but do not interrupt main operations.

**Section sources**
- [database.js:8-21](file://backend/config/database.js#L8-L21)
- [server.js:20-36](file://backend/server.js#L20-L36)
- [wearableController.js:159-216](file://backend/controllers/wearableController.js#L159-L216)
- [auditLogger.js:7-47](file://backend/utils/auditLogger.js#L7-L47)

## Conclusion
The historical wearable data management system leverages a time-series optimized schema, robust ingestion and retrieval endpoints, and integrated analytics for deviation detection and risk scoring. With explicit authorization, pagination, and real-time telemetry, it supports scalable historical data access while maintaining performance and observability. Baseline modeling and clinical risk scoring provide actionable insights aligned with established guidelines.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Time-Based Queries and Aggregation Examples
- Latest record within 24 hours:
  - Filter by patient and timestamp greater than or equal to now minus 24 hours
  - Sort by timestamp descending and limit to 1
  - Reference: [Latest endpoint implementation:174-182](file://backend/controllers/wearableController.js#L174-L182)
- Historical range with pagination:
  - Filter by patient and timestamp greater than or equal to now minus hours
  - Sort by timestamp descending and apply limit
  - Reference: [History endpoint implementation:237-244](file://backend/controllers/wearableController.js#L237-L244)
- Real-time telemetry:
  - On ingestion, emit wearable_update and telemetry_update events
  - Reference: [Telemetry emission:111-138](file://backend/controllers/wearableController.js#L111-L138)

**Section sources**
- [wearableController.js:174-182](file://backend/controllers/wearableController.js#L174-L182)
- [wearableController.js:237-244](file://backend/controllers/wearableController.js#L237-L244)
- [wearableController.js:111-138](file://backend/controllers/wearableController.js#L111-L138)

### Data Lifecycle Management and Aging Policies
- Ingestion: New wearable records are created with timestamps and marked as synced upon successful save
- Retention windows: The latest endpoint restricts to the last 24 hours; history endpoint accepts hours parameter to bound queries
- Cleanup: No automated cleanup procedures are present in the referenced code; implement TTL collections or scheduled jobs externally if needed
- Backup: No backup logic is present in the referenced code; implement regular database backups and consider snapshotting time-series collections

**Section sources**
- [WearableData.js:34-37](file://backend/models/WearableData.js#L34-L37)
- [wearableController.js:174-182](file://backend/controllers/wearableController.js#L174-L182)
- [wearableController.js:237-244](file://backend/controllers/wearableController.js#L237-L244)

### Compliance and Security Considerations
- Access control: Routes enforce authorization (patient or doctor) for sensitive endpoints
- Audit logging: Non-blocking audit trail builder captures user actions and metadata
- Security headers: Helmet is enabled; rate limiting is configured; CORS is enabled for cross-origin requests
- Data minimization: Only necessary fields are returned in responses; consider redacting sensitive fields in logs

**Section sources**
- [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [auditLogger.js:7-47](file://backend/utils/auditLogger.js#L7-L47)
- [server.js:45-53](file://backend/server.js#L45-L53)

### Integration Testing References
- End-to-end test script demonstrates ingestion, latest retrieval, history retrieval, and Socket.IO real-time listening
- References:
  - [Ingest test:36-106](file://backend/scripts/testWearableIntegration.js#L36-L106)
  - [Latest retrieval test:111-157](file://backend/scripts/testWearableIntegration.js#L111-L157)
  - [History retrieval test:162-211](file://backend/scripts/testWearableIntegration.js#L162-L211)
  - [Socket.IO listener test:216-255](file://backend/scripts/testWearableIntegration.js#L216-L255)

**Section sources**
- [testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)