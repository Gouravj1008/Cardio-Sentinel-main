# Data Processing and Validation

<cite>
**Referenced Files in This Document**
- [WearableData.js](file://backend/models/WearableData.js)
- [wearableController.js](file://backend/controllers/wearableController.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [server.js](file://backend/server.js)
- [database.js](file://backend/config/database.js)
- [errorHandler.js](file://backend/middleware/errorHandler.js)
- [testWearableIntegration.js](file://backend/scripts/testWearableIntegration.js)
- [analyzer.py](file://backend/services/analyzer.py)
- [baseline_model.py](file://backend/models/baseline_model.py)
- [deviation_model.py](file://backend/models/deviation_model.py)
- [HealthRecord.js](file://backend/models/HealthRecord.js)
- [risk_model.py](file://ml-models/models/risk_model.py)
- [trend_model.py](file://ml-models/models/trend_model.py)
- [analyzer.py (ML)](file://ml-models/services/analyzer.py)
- [schemes.py](file://backend/schemes.py)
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
This document describes the wearable data processing and validation workflows in the Cardio Sentinel system. It covers the ingestion pipeline from raw device readings to structured MongoDB documents, quality assurance checks, anomaly detection and deviation analysis, normalization and unit conversions, time-series storage and indexing, query optimization, data aging and cleanup, and backup strategies. It also provides examples of custom validation rules and data correction workflows.

## Project Structure
The wearable data lifecycle spans the backend API, database models, real-time streaming, and machine learning services:
- API layer: routes and controllers for ingestion, retrieval, and updates
- Data layer: Mongoose models for wearable and health records
- Streaming: Socket.IO for real-time alerts
- Analytics: Python-based baseline and deviation analysis, plus risk and trend models
- Scripts: Integration tests demonstrating the end-to-end flow

```mermaid
graph TB
subgraph "API Layer"
R["Routes (/api/wearable/*)"]
C["Controller (ingest/getLatest/getHistory/update)"]
end
subgraph "Data Layer"
M["Mongoose Model: WearableData"]
H["Mongoose Model: HealthRecord"]
end
subgraph "Streaming"
S["Socket.IO Server"]
end
subgraph "Analytics"
A["Analyzer (Python)"]
BL["Baseline Model"]
DV["Deviation Model"]
RM["Risk Model (ML)"]
TM["Trend Model (ML)"]
end
subgraph "Config"
DB["MongoDB Config"]
EH["Error Handler"]
end
R --> C
C --> M
C --> S
A --> BL
A --> DV
RM --> TM
DB --> M
EH --> C
```

**Diagram sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)
- [baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)
- [database.js:1-24](file://backend/config/database.js#L1-L24)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)

**Section sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [database.js:1-24](file://backend/config/database.js#L1-L24)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)

## Core Components
- WearableData model: Defines the schema for wearable measurements, including device metadata, timestamps, and normalized vitals. It includes a time-series configuration optimized for minute-granularity aggregation.
- Wearable controller: Implements ingestion, latest retrieval, history retrieval, and manual update endpoints with authorization and validation.
- Routes: Expose protected endpoints for ingestion, latest, history, and update operations.
- Real-time streaming: Socket.IO emits wearable updates to connected clients.
- Analytics services: Python-based baseline and deviation analysis, and ML models for risk and trend detection.
- HealthRecord model: Provides a broader clinical context for longitudinal analysis and risk scoring.

Key implementation references:
- [WearableData schema and time-series config:4-44](file://backend/models/WearableData.js#L4-L44)
- [Ingest endpoint and real-time emit:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [Latest and history queries:76-185](file://backend/controllers/wearableController.js#L76-L185)
- [Update endpoint:187-222](file://backend/controllers/wearableController.js#L187-L222)
- [Route protections:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [Socket.IO setup:20-33](file://backend/server.js#L20-L33)
- [Baseline and deviation analysis:4-19](file://backend/services/analyzer.py#L4-L19)
- [Risk and trend models:4-26](file://ml-models/services/analyzer.py#L4-L26)

**Section sources**
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)

## Architecture Overview
The wearable data pipeline integrates ingestion, validation, persistence, real-time streaming, and analytics.

```mermaid
sequenceDiagram
participant D as "Device/Client"
participant API as "Express API"
participant CTRL as "Wearable Controller"
participant MODEL as "WearableData Model"
participant DB as "MongoDB"
participant WS as "Socket.IO"
D->>API : "POST /api/wearable/ingest"
API->>CTRL : "ingestWearableData()"
CTRL->>CTRL : "Validate payload fields"
CTRL->>MODEL : "Create WearableData document"
MODEL->>DB : "Save document"
DB-->>MODEL : "Saved document"
MODEL-->>CTRL : "Saved document"
CTRL->>WS : "Emit 'wearable_update'"
CTRL-->>API : "201 Created"
API-->>D : "Success response"
```

**Diagram sources**
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [server.js:20-33](file://backend/server.js#L20-L33)

## Detailed Component Analysis

### Data Ingestion Pipeline
- Endpoint: POST /api/wearable/ingest
- Responsibilities:
  - Validate presence of patientId and data payload
  - Normalize incoming vitals into the WearableData schema
  - Persist to MongoDB
  - Emit real-time update via Socket.IO

```mermaid
flowchart TD
Start(["Ingest Request"]) --> Validate["Validate patientId and data"]
Validate --> FieldsOK{"Fields present?"}
FieldsOK -- "No" --> Err400["Return 400 Bad Request"]
FieldsOK -- "Yes" --> BuildDoc["Build WearableData document<br/>with device metadata and vitals"]
BuildDoc --> Save["Save to MongoDB"]
Save --> Saved{"Saved?"}
Saved -- "No" --> Err500["Return 500 Internal Error"]
Saved -- "Yes" --> Emit["Emit 'wearable_update' via Socket.IO"]
Emit --> Done(["201 Created"])
```

**Diagram sources**
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [server.js:20-33](file://backend/server.js#L20-L33)

**Section sources**
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [server.js:20-33](file://backend/server.js#L20-L33)

### Quality Assurance and Validation
- Schema-level validation:
  - Required fields: patient, deviceType enum, timestamp, data block
  - Optional fields: deviceId, synced flag
- Controller-level validation:
  - Presence check for patientId and data
  - Partial data handling: fields set to null if missing
- Authorization:
  - Ingestion: patient role
  - Latest/history: patient or doctor
- Error handling:
  - Centralized error handler maps CastError, ValidationError, and duplicate keys to appropriate HTTP codes

References:
- [WearableData schema:4-44](file://backend/models/WearableData.js#L4-L44)
- [Ingest validation and save:13-42](file://backend/controllers/wearableController.js#L13-L42)
- [Route authorizations:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [Error handler:1-33](file://backend/middleware/errorHandler.js#L1-L33)

**Section sources**
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [wearableController.js:13-42](file://backend/controllers/wearableController.js#L13-L42)
- [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)

### Anomaly Detection and Deviation Analysis
- Baseline computation:
  - Compute mean and standard deviation for heart rate, systolic, diastolic, and oxygen saturation across historical records
- Deviation classification:
  - Stable vs. moderate vs. significant deviation based on Z-score thresholds
- Integration:
  - Analyzer orchestrates baseline building and deviation checks against current vitals

```mermaid
flowchart TD
Start(["Current Vitals"]) --> LoadRecs["Load historical records"]
LoadRecs --> BuildBL["Build patient baseline<br/>mean/std per vitals"]
BuildBL --> CheckVitals{"Vitals present?"}
CheckVitals -- "No" --> ReturnNone["Return no deviation"]
CheckVitals -- "Yes" --> ZCalc["Compute Z-score"]
ZCalc --> Classify{"Z-score thresholds"}
Classify --> |< 1| Stable["Stable"]
Classify --> |< 2| Moderate["Moderate deviation"]
Classify --> |>= 2| Significant["Significant deviation"]
Stable --> Out(["Deviation result"])
Moderate --> Out
Significant --> Out
```

**Diagram sources**
- [baseline_model.py:3-26](file://backend/models/baseline_model.py#L3-L26)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)

**Section sources**
- [baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)

### Data Normalization and Units Conversion
- Current schema supports:
  - Heart rate in beats per minute
  - Blood pressure as systolic/diastolic
  - Oxygen saturation as percentage
  - Sleep duration in hours
  - Steps, calories burned, active minutes as counts
- Unit normalization:
  - The schema defines canonical units; downstream consumers should convert units if devices report differently
- Recommendations:
  - Add explicit unit fields and conversion factors in the schema
  - Implement a normalization service to transform device-reported units to canonical units during ingestion

[No sources needed since this section provides general guidance]

### Historical Data Management and Time-Series Storage
- Time-series collection:
  - WearableData uses a time-series configuration with minute granularity and a patient metadata field
- Indexing:
  - Compound index on patient + timestamp for efficient time-range queries
- Queries:
  - Latest record within the last 24 hours
  - History within configurable hours with pagination limit
- Query optimization:
  - Sort by timestamp descending and limit results
  - Use projection to return only required fields for history

```mermaid
erDiagram
WEARABLE_DATA {
objectid _id PK
objectid patient FK
string deviceId
string deviceType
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
boolean synced
date createdAt
date updatedAt
}
USER {
objectid _id PK
string email
string role
}
WEARABLE_DATA }o--|| USER : "belongs to"
```

**Diagram sources**
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)

**Section sources**
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [wearableController.js:90-106](file://backend/controllers/wearableController.js#L90-L106)
- [wearableController.js:154-161](file://backend/controllers/wearableController.js#L154-L161)

### Real-Time Streaming and Alerts
- Socket.IO server is initialized and emits periodic telemetry updates
- On successful ingestion, the controller emits a wearable_update event containing device type, vitals, and timestamp
- Clients can listen for wearable_update events for live dashboards and alerts

```mermaid
sequenceDiagram
participant CTRL as "Wearable Controller"
participant WS as "Socket.IO"
participant CL as "Connected Clients"
CTRL->>WS : "emit('wearable_update', payload)"
WS-->>CL : "Broadcast wearable_update"
CL->>CL : "Render live vitals"
```

**Diagram sources**
- [wearableController.js:44-55](file://backend/controllers/wearableController.js#L44-L55)
- [server.js:20-33](file://backend/server.js#L20-L33)

**Section sources**
- [server.js:20-33](file://backend/server.js#L20-L33)
- [wearableController.js:44-55](file://backend/controllers/wearableController.js#L44-L55)

### Machine Learning Risk and Trend Analysis
- Risk model:
  - Computes a cardiovascular risk score based on heart rate, blood pressure, oxygen saturation, and BMI
- Trend model:
  - Detects increasing patterns in heart rate and systolic blood pressure over time
- Analyzer:
  - Orchestrates risk and trend analysis for single records and longitudinal sequences

```mermaid
flowchart TD
Start(["Health Record"]) --> Risk["calculate_cardio_risk(vitals)"]
Risk --> Trends["detect_trends(records)"]
Trends --> Output(["Risk Score + Factors + Trends"])
```

**Diagram sources**
- [risk_model.py:3-40](file://ml-models/models/risk_model.py#L3-L40)
- [trend_model.py:3-28](file://ml-models/models/trend_model.py#L3-L28)
- [analyzer.py (ML):4-26](file://ml-models/services/analyzer.py#L4-L26)

**Section sources**
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)
- [analyzer.py (ML):1-27](file://ml-models/services/analyzer.py#L1-L27)

### Data Aging, Cleanup, and Backups
- Data aging policy:
  - Latest query restricts to the last 24 hours
  - History query accepts hours and limit parameters
- Cleanup procedures:
  - Implement TTL collections for short-lived telemetry or batch jobs to remove outdated wearables
  - Archive historical data to cold storage or separate collections
- Backup strategies:
  - Use MongoDB Atlas backups or automated snapshots
  - Maintain offsite backups and test restore procedures

[No sources needed since this section provides general guidance]

### Examples: Custom Validation Rules and Correction Workflows
- Custom validation rules:
  - Enforce deviceType enum values
  - Range checks for heartRate, bloodPressure, oxygenLevel, BMI
  - Consistency checks (e.g., systolic >= diastolic)
- Correction workflow:
  - Use PUT /api/wearable/:wearableId to update data
  - Apply runValidators to enforce schema constraints
  - Re-run deviation or risk analysis after correction

References:
- [DeviceType enum and schema:11-14](file://backend/models/WearableData.js#L11-L14)
- [Update endpoint:187-222](file://backend/controllers/wearableController.js#L187-L222)
- [Run validators on update:196-200](file://backend/controllers/wearableController.js#L196-L200)

**Section sources**
- [WearableData.js:11-14](file://backend/models/WearableData.js#L11-L14)
- [wearableController.js:187-222](file://backend/controllers/wearableController.js#L187-L222)

## Dependency Analysis
- Controllers depend on models and Socket.IO instances attached to the Express app
- Routes apply authentication middleware before invoking controllers
- Analytics services depend on baseline and deviation models
- ML services depend on risk and trend models
- Database connection is centralized and handles DNS resolution and offline fallback

```mermaid
graph LR
WR["wearableRoutes.js"] --> WC["wearableController.js"]
WC --> WD["WearableData.js"]
WC --> IO["server.js (Socket.IO)"]
WC --> EH["errorHandler.js"]
AN["analyzer.py"] --> BL["baseline_model.py"]
AN --> DV["deviation_model.py"]
ML["analyzer.py (ML)"] --> RM["risk_model.py"]
ML --> TM["trend_model.py"]
DB["database.js"] --> WD
```

**Diagram sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)
- [baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [analyzer.py (ML):1-27](file://ml-models/services/analyzer.py#L1-L27)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)
- [database.js:1-24](file://backend/config/database.js#L1-L24)

**Section sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)
- [baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [analyzer.py (ML):1-27](file://ml-models/services/analyzer.py#L1-L27)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)
- [database.js:1-24](file://backend/config/database.js#L1-L24)

## Performance Considerations
- Indexing:
  - Ensure compound index on {patient: 1, timestamp: -1} for fast time-series queries
  - Consider partial indexes for synced=true to optimize ingestion filtering
- Query limits:
  - Cap history hours and limit parameters to prevent large scans
- Real-time scaling:
  - Use Redis for session or rate-limiting if traffic increases
- Storage:
  - Enable MongoDB compression and aggregation pipeline optimizations for time-series
- Caching:
  - Cache frequently accessed latest records in Redis with TTL

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Common errors:
  - Missing patientId or data payload: handled with 400 responses
  - Unauthorized access: route-level authorization denies requests
  - Validation failures: mapped to 400 with field-specific messages
  - Cast errors (invalid ObjectId): mapped to 404
- Diagnostics:
  - Use the integration test script to simulate ingestion, latest retrieval, history, and Socket.IO events
  - Monitor Socket.IO connections and telemetry emissions
  - Verify database connectivity and offline fallback behavior

References:
- [Integration test harness:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)
- [Route authorizations:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [Error handler mapping:8-24](file://backend/middleware/errorHandler.js#L8-L24)
- [Database connection and offline mode:8-20](file://backend/config/database.js#L8-L20)

**Section sources**
- [testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)
- [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [errorHandler.js:8-24](file://backend/middleware/errorHandler.js#L8-L24)
- [database.js:8-20](file://backend/config/database.js#L8-L20)

## Conclusion
The Cardio Sentinel system provides a robust pipeline for wearable data ingestion, validation, normalization, and real-time streaming. Quality assurance relies on schema constraints, controller-level checks, and authorization middleware. Anomaly detection leverages patient-specific baselines and deviation thresholds, while ML models support risk and trend analysis. Time-series storage and indexing enable efficient historical queries, and the integration test script demonstrates end-to-end workflows. For production hardening, implement TTL-based cleanup, comprehensive backups, and performance tuning around indexing and aggregation.

## Appendices
- Pydantic schemes for request modeling:
  - Vitals, HealthRecord, AnalyzeRequest, LongitudinalRequest
- HealthRecord model includes comprehensive vitals and lifestyle data for broader analysis

**Section sources**
- [schemes.py:1-25](file://backend/schemes.py#L1-L25)
- [HealthRecord.js:4-99](file://backend/models/HealthRecord.js#L4-L99)