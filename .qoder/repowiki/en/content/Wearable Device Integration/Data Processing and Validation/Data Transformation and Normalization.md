# Data Transformation and Normalization

<cite>
**Referenced Files in This Document**
- [WEARABLE_INTEGRATION.md](file://WEARABLE_INTEGRATION.md)
- [QUICKSTART_WEARABLE.md](file://QUICKSTART_WEARABLE.md)
- [realtime_strategy.md.resolved](file://realtime_strategy.md.resolved)
- [wearableController.js](file://backend/controllers/wearableController.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [WearableData.js](file://backend/models/WearableData.js)
- [LiveHealthInput.jsx](file://backend/frontend/src/pages/LiveHealthInput.jsx)
- [mlService.js](file://backend/services/mlService.js)
- [baselineService.js](file://backend/services/baselineService.js)
- [baseline_model.py](file://backend/models/baseline_model.py)
- [deviation_model.py](file://backend/models/deviation_model.py)
- [analyzer.py](file://backend/services/analyzer.py)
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
This document explains the data transformation and normalization workflows that convert raw device readings into standardized, healthcare-ready formats. It covers unit handling, device-specific mapping, schema standardization, aggregation into health metrics, and continuous monitoring strategies. It also documents how irregular data structures from various wearables are normalized into unified schemas, how timestamps and timezones are handled, and how sampling strategies support continuous monitoring.

## Project Structure
The wearable data pipeline spans backend APIs, models, frontend UI, and analytics services:
- Backend routes define ingestion, retrieval, and update endpoints.
- Controllers transform incoming device payloads into a normalized schema and emit real-time updates.
- Models define the persistent schema for wearable records.
- Frontend listens for real-time updates and polls for fallback data.
- Analytics services compute baselines, deviations, and risk scores from standardized inputs.

```mermaid
graph TB
subgraph "Device"
D1["Smartwatch/Fitness Tracker"]
end
subgraph "Backend"
R["Routes (/api/wearable/*)"]
C["Controller (ingest, fetch, history)"]
M["Model (WearableData)"]
S["Socket.IO (real-time)"]
end
subgraph "Frontend"
F["LiveHealthInput.jsx"]
end
subgraph "Analytics"
B["Baseline Service"]
PYB["Python Baseline Model"]
PYD["Python Deviation Model"]
A["Analyzer (Python)"]
ML["mlService.js (risk scoring)"]
end
D1 --> |"HTTP POST ingest"| R
R --> C
C --> M
C --> S
S --> F
F --> |"Poll latest"| R
F --> |"Save to record"| R
R --> |"Create HealthRecord"| ML
ML --> |"Compute deviations"| A
A --> PYB
A --> PYD
B --> ML
```

**Diagram sources**
- [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [LiveHealthInput.jsx:421-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L464)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [baseline_model.py:11-26](file://backend/models/baseline_model.py#L11-L26)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)

**Section sources**
- [WEARABLE_INTEGRATION.md:1-19](file://WEARABLE_INTEGRATION.md#L1-L19)
- [QUICKSTART_WEARABLE.md:1-17](file://QUICKSTART_WEARABLE.md#L1-L17)

## Core Components
- Ingestion controller: Validates and normalizes device payloads, persists records, and emits real-time updates.
- Routes: Enforce authentication and role-based access for wearable endpoints.
- Model: Defines the canonical wearable record schema and indexing for time-series queries.
- Frontend: Subscribes to real-time updates and falls back to polling for latest data.
- Analytics: Computes patient-specific baselines, deviation categories, and multi-domain risk scores.

Key responsibilities:
- Unit conversions: The system expects standardized units (e.g., bpm, percent, mmHg, kcal, minutes). Converters are not embedded in the backend; ensure upstream devices send compatible units.
- Device-specific mapping: Incoming fields are mapped to a unified schema; missing fields are stored as null.
- Standardization: All persisted records include a device type, device ID, and a normalized data object.
- Aggregation: Risk scoring aggregates multiple domains (BP, cholesterol, HR, SpO2, BMI, glucose, activity, sleep, stress, AQI, environment).
- Sampling: Historical retrieval supports configurable windows and limits; real-time updates occur on ingestion.

**Section sources**
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [LiveHealthInput.jsx:374-420](file://backend/frontend/src/pages/LiveHealthInput.jsx#L374-L420)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)

## Architecture Overview
The end-to-end flow transforms raw device data into actionable health insights:
1. Device sends structured or semi-structured data to the ingest endpoint.
2. Backend validates, normalizes, persists, and emits real-time updates.
3. Frontend receives live updates and optionally polls for latest data.
4. Saved records are processed by analytics services to compute deviations and risk scores.

```mermaid
sequenceDiagram
participant Dev as "Device"
participant API as "Backend API"
participant Ctrl as "Controller"
participant DB as "WearableData"
participant WS as "Socket.IO"
participant FE as "LiveHealthInput.jsx"
Dev->>API : "POST /api/wearable/ingest"
API->>Ctrl : "ingestWearableData()"
Ctrl->>Ctrl : "Normalize payload<br/>Build data object"
Ctrl->>DB : "Save record"
Ctrl->>WS : "emit wearable_update"
WS-->>FE : "Receive wearable_update"
FE->>API : "GET /api/wearable/latest/ : patientId (poll)"
API-->>FE : "Latest record"
```

**Diagram sources**
- [WEARABLE_INTEGRATION.md:21-72](file://WEARABLE_INTEGRATION.md#L21-L72)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [LiveHealthInput.jsx:374-420](file://backend/frontend/src/pages/LiveHealthInput.jsx#L374-L420)

## Detailed Component Analysis

### Data Ingestion and Normalization
- Endpoint: POST /api/wearable/ingest
- Responsibilities:
  - Validate presence of patientId and data.
  - Normalize fields into a canonical data object (e.g., heartRate, steps, caloriesBurned, sleepDuration, activeMinutes, bloodPressure, bloodSugar, oxygenLevel, stressScore, skinTemp).
  - Persist with device metadata and a synced flag.
  - Emit real-time events for live dashboards.

```mermaid
flowchart TD
Start(["Ingest Request"]) --> Validate["Validate patientId and data"]
Validate --> BuildDoc["Build normalized data object"]
BuildDoc --> Save["Persist to WearableData"]
Save --> Emit["Emit wearable_update and telemetry"]
Emit --> Done(["Success Response"])
```

**Diagram sources**
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)

**Section sources**
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)

### Schema Standardization and Device Mapping
- Canonical schema fields:
  - heartRate (bpm), steps (count), caloriesBurned (kcal), sleepDuration (hours), activeMinutes (minutes), bloodPressure (systolic, diastolic in mmHg), bloodSugar (mg/dL), oxygenLevel (%), stressScore (%), skinTemp (°C).
- Device mapping:
  - Devices may expose different field names or units; upstream integrations must map to the canonical schema.
  - Missing fields are stored as null to maintain schema consistency.

**Section sources**
- [WearableData.js:19-35](file://backend/models/WearableData.js#L19-L35)
- [QUICKSTART_WEARABLE.md:270-289](file://QUICKSTART_WEARABLE.md#L270-L289)

### Real-Time Updates and Frontend Integration
- Socket.IO events:
  - wearable_update: broadcast upon successful ingestion.
  - telemetry_update: includes riskIndex and anomalyRate derived from normalized data.
- Frontend behavior:
  - Subscribes to wearable_update for zero-latency updates.
  - Polls GET /api/wearable/latest/:patientId every 2 seconds as a fallback.

```mermaid
sequenceDiagram
participant FE as "LiveHealthInput.jsx"
participant WS as "Socket.IO"
participant API as "Backend API"
WS-->>FE : "wearable_update {data}"
FE->>API : "GET /api/wearable/latest/ : patientId (every 2s)"
API-->>FE : "{heartRate, oxygenSaturation, steps, stressScore, skinTemp}"
```

**Diagram sources**
- [WEARABLE_INTEGRATION.md:98-112](file://WEARABLE_INTEGRATION.md#L98-L112)
- [LiveHealthInput.jsx:421-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L464)

**Section sources**
- [WEARABLE_INTEGRATION.md:98-112](file://WEARABLE_INTEGRATION.md#L98-L112)
- [LiveHealthInput.jsx:374-420](file://backend/frontend/src/pages/LiveHealthInput.jsx#L374-L420)

### Risk Aggregation and Baseline Analytics
- Risk scoring (multi-domain):
  - Uses mlService.js to compute a composite score across BP, cholesterol, HR, SpO2, BMI, glucose, activity, sleep, stress, AQI, environment.
  - Provides risk level, trend detection, risk factors, and recommendations.
- Baseline computation:
  - baselineService.js builds patient-specific baselines from recent records.
  - Python models (baseline_model.py, deviation_model.py) compute mean/std and Z-score categories.
  - analyzer.py orchestrates baseline building and deviation checks.

```mermaid
flowchart TD
Records["Recent Health Records"] --> Build["build_patient_baseline()"]
Build --> MeanStd["Compute mean & std"]
MeanStd --> Compare["check_deviation(current, baseline)"]
Compare --> Category{"Category"}
Category --> |stable| OK["No deviation"]
Category --> |moderate| MOD["Moderate deviation"]
Category --> |significant| SIG["Significant deviation"]
```

**Diagram sources**
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [baseline_model.py:11-26](file://backend/models/baseline_model.py#L11-L26)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)

**Section sources**
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [baseline_model.py:11-26](file://backend/models/baseline_model.py#L11-L26)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)

### Timezone Handling and Timestamp Normalization
- Timestamps:
  - Ingestion sets timestamp to the server’s local time upon receipt.
  - Frontend displays human-readable time strings derived from the server timestamp.
- Timezone considerations:
  - The system does not perform explicit timezone conversion; ensure device timestamps are either UTC or consistently aligned with the server’s timezone.
  - For downstream analytics, normalize timestamps to UTC before aggregation.

**Section sources**
- [wearableController.js:89-106](file://backend/controllers/wearableController.js#L89-L106)
- [wearableController.js:125-130](file://backend/controllers/wearableController.js#L125-L130)

### Sampling Strategies for Continuous Monitoring
- Real-time:
  - Devices send periodic samples (e.g., every 30–60 seconds).
  - Backend emits wearable_update immediately upon ingestion.
- Historical retrieval:
  - GET /api/wearable/history/:patientId supports configurable hours and limit for time-series analysis.
- Recommendations:
  - For continuous monitoring, prefer higher-frequency ingestion and window-based analytics.
  - Use sliding windows for trend detection and anomaly scoring.

**Section sources**
- [WEARABLE_INTEGRATION.md:329-355](file://WEARABLE_INTEGRATION.md#L329-L355)
- [wearableController.js:222-268](file://backend/controllers/wearableController.js#L222-L268)
- [realtime_strategy.md.resolved:12-25](file://realtime_strategy.md.resolved#L12-L25)

### Transforming Irregular Data Structures
Examples of mapping diverse wearable inputs to the unified schema:
- Apple HealthKit: Heart rate samples mapped to heartRate; optional sleep/stress fields mapped accordingly.
- Garmin: Heart rate, steps, sleep duration, stress mapped to canonical fields.
- Android Health Connect: Samples aggregated and posted with heartRate and optional extras.
- Fitbit: Activity summaries and heart rate values mapped to steps, caloriesBurned, and heartRate.

```mermaid
flowchart TD
Raw["Raw Device Payload"] --> Map["Map to Canonical Fields"]
Map --> Validate["Validate Required Fields"]
Validate --> Persist["Persist to WearableData"]
Persist --> Emit["Emit wearable_update"]
```

**Diagram sources**
- [WEARABLE_INTEGRATION.md:183-318](file://WEARABLE_INTEGRATION.md#L183-L318)
- [QUICKSTART_WEARABLE.md:24-200](file://QUICKSTART_WEARABLE.md#L24-L200)

**Section sources**
- [WEARABLE_INTEGRATION.md:183-318](file://WEARABLE_INTEGRATION.md#L183-L318)
- [QUICKSTART_WEARABLE.md:24-200](file://QUICKSTART_WEARABLE.md#L24-L200)

## Dependency Analysis
The ingestion pipeline depends on route protection, controller logic, persistence, and real-time broadcasting. Analytics services depend on persisted records and Python models.

```mermaid
graph LR
Routes["wearableRoutes.js"] --> Controller["wearableController.js"]
Controller --> Model["WearableData.js"]
Controller --> Socket["Socket.IO"]
Frontend["LiveHealthInput.jsx"] --> Routes
ML["mlService.js"] --> Records["Health Records"]
Analyzer["analyzer.py"] --> PyBaseline["baseline_model.py"]
Analyzer --> PyDeviat["deviation_model.py"]
BaselineSvc["baselineService.js"] --> ML
```

**Diagram sources**
- [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [LiveHealthInput.jsx:421-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L464)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)
- [baseline_model.py:11-26](file://backend/models/baseline_model.py#L11-L26)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)

**Section sources**
- [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [LiveHealthInput.jsx:421-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L464)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)
- [baseline_model.py:11-26](file://backend/models/baseline_model.py#L11-L26)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)

## Performance Considerations
- Ingest latency: <100 ms for typical ingest and save operations.
- Real-time broadcast latency: ~5–20 ms for Socket.IO emission.
- Frontend update latency: <100 ms with Socket.IO; polling adds ~2 s intervals.
- Recommendations:
  - Prefer Socket.IO for near-real-time dashboards.
  - Use rate limiting appropriate for device cadence (e.g., 30–60 seconds).
  - Index WearableData on patient + timestamp for fast queries.

**Section sources**
- [WEARABLE_INTEGRATION.md:317-326](file://WEARABLE_INTEGRATION.md#L317-L326)
- [WearableData.js:39-43](file://backend/models/WearableData.js#L39-L43)

## Troubleshooting Guide
Common issues and resolutions:
- No recent wearable data found:
  - Verify patientId correctness and ingestion within the allowed window.
- Socket.IO not receiving updates:
  - Confirm client connection and that data is being ingested.
  - Check CORS and backend logs.
- High latency:
  - Validate network and MongoDB responsiveness; consider caching for high load.
- Authorization failures:
  - Ensure valid Bearer token and correct roles.

**Section sources**
- [WEARABLE_INTEGRATION.md:474-490](file://WEARABLE_INTEGRATION.md#L474-L490)
- [QUICKSTART_WEARABLE.md:293-302](file://QUICKSTART_WEARABLE.md#L293-L302)

## Conclusion
The system provides a robust pipeline for transforming raw wearable data into standardized, normalized records and deriving actionable insights through risk scoring and baseline analytics. By enforcing a canonical schema, emitting real-time updates, and supporting flexible sampling strategies, it enables continuous monitoring and timely clinical decision-making.

## Appendices

### API Reference: Wearable Endpoints
- POST /api/wearable/ingest
  - Headers: Authorization: Bearer <token>, Content-Type: application/json
  - Body: { patientId, deviceId, deviceType, data }
- GET /api/wearable/latest/:patientId
  - Headers: Authorization: Bearer <token>
- GET /api/wearable/history/:patientId?hours=24&limit=100
  - Headers: Authorization: Bearer <token>
- PUT /api/wearable/:wearableId
  - Headers: Authorization: Bearer <token>
  - Body: { data: { /* updated fields */ } }

**Section sources**
- [WEARABLE_INTEGRATION.md:150-178](file://WEARABLE_INTEGRATION.md#L150-L178)
- [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)

### Example Workflows
- Ingest and verify:
  - Use the test script to ingest, fetch latest, retrieve history, and observe real-time updates.
- Live monitoring:
  - Toggle “Wearable Live” mode to receive Socket.IO updates and poll for fallback.

**Section sources**
- [testWearableIntegration.js:257-295](file://backend/scripts/testWearableIntegration.js#L257-L295)
- [LiveHealthInput.jsx:346-420](file://backend/frontend/src/pages/LiveHealthInput.jsx#L346-L420)