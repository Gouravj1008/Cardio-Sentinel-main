# Wearable Data Schema

<cite>
**Referenced Files in This Document**
- [WearableData.js](file://backend/models/WearableData.js)
- [HealthRecord.js](file://backend/models/HealthRecord.js)
- [User.js](file://backend/models/User.js)
- [wearableController.js](file://backend/controllers/wearableController.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [mlService.js](file://backend/services/mlService.js)
- [WEARABLE_INTEGRATION.md](file://WEARABLE_INTEGRATION.md)
- [API_REFERENCE.md](file://API_REFERENCE.md)
- [testWearableIntegration.js](file://backend/scripts/testWearableIntegration.js)
- [baseline_model.py](file://backend/models/baseline_model.py)
- [deviation_model.py](file://backend/models/deviation_model.py)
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
This document provides comprehensive documentation for the WearableData schema model and its integration within the Cardio Sentinel platform. It covers the real-time health metric structure, timestamp precision, data sampling characteristics, device metadata, validation rules, relationships with HealthRecord and User models, storage optimization strategies for large time-series datasets, indexing strategies for time-series queries, aggregation patterns used by the wearable controller, and practical examples of normal readings, abnormal patterns, and device connectivity scenarios.

## Project Structure
The wearable data lifecycle spans the data ingestion API, persistence model, controller logic, and real-time broadcast. Supporting services and Python-based baselines complement the core schema and analytics.

```mermaid
graph TB
subgraph "API Layer"
Routes["wearableRoutes.js"]
Controller["wearableController.js"]
end
subgraph "Models"
UserModel["User.js"]
WearableModel["WearableData.js"]
HealthRecordModel["HealthRecord.js"]
end
subgraph "Services"
ML["mlService.js"]
Baseline["baseline_model.py"]
Deviation["deviation_model.py"]
end
subgraph "External"
Device["Wearable Device"]
SocketIO["Socket.IO Server"]
end
Device --> Routes
Routes --> Controller
Controller --> WearableModel
Controller --> SocketIO
Controller --> ML
ML --> HealthRecordModel
WearableModel --> UserModel
HealthRecordModel --> UserModel
Baseline --> Deviation
```

**Diagram sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-305](file://backend/controllers/wearableController.js#L1-L305)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)

**Section sources**
- [WEARABLE_INTEGRATION.md:1-503](file://WEARABLE_INTEGRATION.md#L1-L503)
- [API_REFERENCE.md:487-545](file://API_REFERENCE.md#L487-L545)

## Core Components
- WearableData model: Stores real-time metrics from devices, device metadata, and synchronization status. Includes time-series optimization hints for efficient queries.
- HealthRecord model: Aggregates clinical and lifestyle data, including wearable-derived fields for activity, sleep, stress, and environmental metrics.
- User model: Defines roles and identifiers used for authorization and relationships.
- wearableController: Implements ingestion, retrieval, and real-time broadcasting of wearable data; computes risk and anomaly metrics.
- wearableRoutes: Exposes REST endpoints for ingestion, latest data retrieval, history retrieval, and manual updates.
- mlService: Computes a comprehensive 14-domain cardiovascular risk score aligned with WHO/AHA guidelines.
- Python baseline and deviation models: Build patient-specific baselines and flag deviations for vitals.

**Section sources**
- [WearableData.js:4-48](file://backend/models/WearableData.js#L4-L48)
- [HealthRecord.js:4-87](file://backend/models/HealthRecord.js#L4-L87)
- [User.js:5-54](file://backend/models/User.js#L5-L54)
- [wearableController.js:74-305](file://backend/controllers/wearableController.js#L74-L305)
- [wearableRoutes.js:11-23](file://backend/routes/wearableRoutes.js#L11-L23)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baseline_model.py:3-26](file://backend/models/baseline_model.py#L3-L26)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)

## Architecture Overview
The wearable pipeline ingests device data, persists it, emits real-time updates, and supports time-series queries. Risk metrics are computed from the ingested data and can be used to create health records and alerts.

```mermaid
sequenceDiagram
participant Device as "Wearable Device"
participant API as "wearableRoutes.js"
participant Ctrl as "wearableController.js"
participant Model as "WearableData.js"
participant IO as "Socket.IO Server"
Device->>API : "POST /api/wearable/ingest"
API->>Ctrl : "ingestWearableData()"
Ctrl->>Model : "Create WearableData document"
Model-->>Ctrl : "Saved document"
Ctrl->>IO : "emit('wearable_update', payload)"
IO-->>Device : "Live broadcast to subscribers"
Ctrl-->>API : "201 Created response"
```

**Diagram sources**
- [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [WearableData.js:89-107](file://backend/models/WearableData.js#L89-L107)

## Detailed Component Analysis

### WearableData Schema
- Purpose: Persist real-time biometric readings and device metadata.
- Fields:
  - patient: ObjectId referencing User; required.
  - deviceId: String; optional device identifier.
  - deviceType: Enumerated string among smartwatch, fitness-tracker, bp-monitor, glucometer.
  - timestamp: Date; defaults to current time.
  - data: Embedded object containing:
    - heartRate, steps, caloriesBurned, sleepDuration, activeMinutes
    - bloodPressure: embedded object with systolic and diastolic
    - bloodSugar, oxygenLevel, stressScore, skinTemp
  - synced: Boolean; indicates ingestion completion.
- Time-series optimization:
  - timeseries configuration specifies timeField, metaField, and granularity for efficient aggregation and slicing.

```mermaid
erDiagram
WEARABLE_DATA {
objectid _id PK
objectid patient FK
string deviceId
enum deviceType
datetime timestamp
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
datetime createdAt
datetime updatedAt
}
USER {
objectid _id PK
string name
string email
string role
}
WEARABLE_DATA }o--|| USER : "references"
```

**Diagram sources**
- [WearableData.js:4-48](file://backend/models/WearableData.js#L4-L48)
- [User.js:5-54](file://backend/models/User.js#L5-L54)

**Section sources**
- [WearableData.js:4-48](file://backend/models/WearableData.js#L4-L48)

### HealthRecord Schema
- Purpose: Aggregate clinical and lifestyle data, including wearable-derived fields for activity, sleep, stress, and environmental metrics.
- Notable wearable-derived fields:
  - steps, sleepHours, stressScore, aqi, ambientTemp, humidity, altitude.
- Derived fields:
  - vitals.bmi computed via pre-save hook using weight and height.

```mermaid
erDiagram
HEALTH_RECORD {
objectid _id PK
objectid patient FK
objectid doctor FK
datetime recordDate
number vitals_bloodPressure_systolic
number vitals_bloodPressure_diastolic
number vitals_heartRate
number vitals_temperature
number vitals_weight
number vitals_height
number vitals_bmi
number vitals_oxygenSaturation
number labResults_bloodSugar
number labResults_hba1c
number labResults_cholesterol_total
number labResults_cholesterol_ldl
number labResults_cholesterol_hdl
number labResults_cholesterol_triglycerides
number labResults_hemoglobin
number wearable_steps
number wearable_sleepHours
number wearable_stressScore
number wearable_aqi
number wearable_ambientTemp
number wearable_humidity
number wearable_altitude
enum lifestyle_smokingStatus
enum lifestyle_diabetesStatus
boolean lifestyle_familyHistory
enum lifestyle_activityLevel
string_array symptoms
string diagnosis
json_array_medications medications
string notes
json_array_attachments attachments
number riskScore
string aiAnalysis_riskLevel
number aiAnalysis_riskScore
string aiAnalysis_trendDetected
string_array aiAnalysis_riskFactors
string_array aiAnalysis_recommendations
number aiAnalysis_confidence
datetime createdAt
datetime updatedAt
}
USER {
objectid _id PK
}
HEALTH_RECORD }o--|| USER : "references"
```

**Diagram sources**
- [HealthRecord.js:4-87](file://backend/models/HealthRecord.js#L4-L87)
- [User.js:5-54](file://backend/models/User.js#L5-L54)

**Section sources**
- [HealthRecord.js:4-96](file://backend/models/HealthRecord.js#L4-L96)

### User Model
- Purpose: Define identity, roles, and contact information used for authorization and relationships.
- Roles: patient, doctor, admin.
- Security: Password hashing and comparison helpers.

**Section sources**
- [User.js:5-71](file://backend/models/User.js#L5-L71)

### wearableController: Ingestion, Retrieval, and Telemetry
- Ingestion:
  - Validates presence of patientId and data.
  - Constructs WearableData document with device metadata and current timestamp.
  - Saves to database and emits Socket.IO events for real-time updates and telemetry.
- Latest data:
  - Enforces authorization (patient or doctor).
  - Filters synced records within the last 24 hours and returns the most recent.
- History:
  - Supports configurable hours and limit parameters.
  - Returns paginated time-series slices.
- Manual update:
  - Allows authorized users to correct wearable records.

```mermaid
flowchart TD
Start(["ingestWearableData"]) --> Validate["Validate patientId and data"]
Validate --> CreateDoc["Create WearableData document"]
CreateDoc --> Save["Persist to database"]
Save --> Emit["Emit Socket.IO events"]
Emit --> Respond["Return 201 response"]
LatestStart(["getLatestWearableData"]) --> AuthLatest["Authorize caller"]
AuthLatest --> QueryLatest["Find latest synced record (24h window)"]
QueryLatest --> Found{"Found?"}
Found --> |Yes| ReturnLatest["Return latest data"]
Found --> |No| NotFound["Return 404"]
HistoryStart(["getWearableHistory"]) --> AuthHist["Authorize caller"]
AuthHist --> QueryHist["Find records by hours and limit"]
QueryHist --> ReturnHist["Return paginated history"]
```

**Diagram sources**
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [wearableController.js:159-216](file://backend/controllers/wearableController.js#L159-L216)
- [wearableController.js:222-268](file://backend/controllers/wearableController.js#L222-L268)

**Section sources**
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [wearableController.js:159-216](file://backend/controllers/wearableController.js#L159-L216)
- [wearableController.js:222-268](file://backend/controllers/wearableController.js#L222-L268)

### Risk and Anomaly Metrics
- Risk index calculation:
  - Based on heart rate, oxygen saturation, blood pressure, and stress score.
  - Normal ranges: heart rate 60–100 bpm; SpO2 ≥ 95%; BP within normal limits; stress score ≤ 60.
  - Scores are normalized and capped at 100.
- Anomaly rate:
  - Counts deviations from normal ranges and returns percentage.

```mermaid
flowchart TD
A(["calculateRiskIndex"]) --> HR["Assess heartRate"]
A --> O2["Assess oxygenLevel"]
A --> BP["Assess bloodPressure"]
A --> ST["Assess stressScore"]
HR --> Score["Aggregate weighted risk"]
O2 --> Score
BP --> Score
ST --> Score
Score --> Cap["Cap to 0-100"]
B(["calculateAnomalyRate"]) --> Count["Count anomalies"]
Count --> Percent["Compute percentage"]
```

**Diagram sources**
- [wearableController.js:8-44](file://backend/controllers/wearableController.js#L8-L44)
- [wearableController.js:49-67](file://backend/controllers/wearableController.js#L49-L67)

**Section sources**
- [wearableController.js:8-44](file://backend/controllers/wearableController.js#L8-L44)
- [wearableController.js:49-67](file://backend/controllers/wearableController.js#L49-L67)

### Time-Series Queries and Aggregation Patterns
- Latest data retrieval:
  - Uses a 24-hour filter window and sorts by timestamp descending to fetch the most recent record.
- History retrieval:
  - Applies time-range filtering and pagination via hours and limit parameters.
- Indexing strategy:
  - Composite index on patient + timestamp for fast recent-data queries.
  - Composite index on patient + synced for filtering valid records.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Ctrl as "wearableController.js"
participant Model as "WearableData.js"
Client->>Ctrl : "GET /api/wearable/latest/ : patientId"
Ctrl->>Model : "findOne({ patient, synced, timestamp >= t-24h }).sort({ timestamp : -1 }).limit(1)"
Model-->>Ctrl : "Latest record"
Ctrl-->>Client : "200 OK with data"
Client->>Ctrl : "GET /api/wearable/history/ : patientId?hours=24&limit=100"
Ctrl->>Model : "find({ patient, timestamp >= t-hours }).sort({ timestamp : -1 }).limit(limit)"
Model-->>Ctrl : "Array of records"
Ctrl-->>Client : "200 OK with count and data"
```

**Diagram sources**
- [wearableController.js:174-182](file://backend/controllers/wearableController.js#L174-L182)
- [wearableController.js:237-244](file://backend/controllers/wearableController.js#L237-L244)

**Section sources**
- [wearableController.js:174-182](file://backend/controllers/wearableController.js#L174-L182)
- [wearableController.js:237-244](file://backend/controllers/wearableController.js#L237-L244)
- [WEARABLE_INTEGRATION.md:427-430](file://WEARABLE_INTEGRATION.md#L427-L430)

### Device Metadata and Sampling Characteristics
- Device metadata:
  - deviceId: String; optional device identifier.
  - deviceType: Enumerated string among smartwatch, fitness-tracker, bp-monitor, glucometer.
- Timestamp precision:
  - Stored as Date; ingestion sets timestamp to current time.
- Sampling rate:
  - Devices may transmit every 30–60 seconds; backend accommodates frequent updates with rate limiting and efficient indexing.

**Section sources**
- [WearableData.js:10-18](file://backend/models/WearableData.js#L10-L18)
- [WEARABLE_INTEGRATION.md:446-447](file://WEARABLE_INTEGRATION.md#L446-L447)

### Data Validation Rules and Outlier Detection
- Physiological ranges (controller-based checks):
  - Heart rate: critical below 50 or above 120; warning below 60 or above 100.
  - SpO2: critical below 90; warning below 95.
  - Blood pressure: critical hypertensive crisis thresholds; elevated thresholds.
  - Stress score: critical above 80; warning above 60.
- Anomaly detection:
  - Counts deviations across heart rate, SpO2, and blood pressure; returns percentage.
- Additional baseline-based deviation:
  - Python models compute z-score against patient-specific baselines for heart rate, systolic, diastolic, and SpO2.

**Section sources**
- [wearableController.js:12-43](file://backend/controllers/wearableController.js#L12-L43)
- [wearableController.js:53-66](file://backend/controllers/wearableController.js#L53-L66)
- [baseline_model.py:3-26](file://backend/models/baseline_model.py#L3-L26)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)

### Relationship with HealthRecord and User
- WearableData.patient references User; used for authorization and filtering.
- HealthRecord includes wearable-derived fields (steps, sleepHours, stressScore, aqi, ambientTemp, humidity, altitude) enabling cross-model analytics.
- Risk computation integrates wearable metrics with clinical data via mlService.

**Section sources**
- [WearableData.js:5-8](file://backend/models/WearableData.js#L5-L8)
- [HealthRecord.js:41-49](file://backend/models/HealthRecord.js#L41-L49)
- [mlService.js:26-31](file://backend/services/mlService.js#L26-L31)

### Storage Optimization Strategies for Large Time-Series Datasets
- Time-series collection hint:
  - timeseries configuration with timeField, metaField, and granularity enables efficient slicing and aggregation.
- Indexing:
  - Composite index on patient + timestamp for recent-data queries.
  - Composite index on patient + synced for filtering valid records.
- Query patterns:
  - Latest: single-record retrieval with strict time window.
  - History: paginated retrieval with time-range and limit parameters.

**Section sources**
- [WearableData.js:40-45](file://backend/models/WearableData.js#L40-L45)
- [WEARABLE_INTEGRATION.md:427-430](file://WEARABLE_INTEGRATION.md#L427-L430)

### Sample Wearable Data Documents
- Normal readings:
  - Heart rate: within 60–100 bpm.
  - SpO2: ≥95%.
  - Blood pressure: within normal limits.
  - Steps: moderate activity level.
  - Stress score: ≤60.
- Abnormal patterns:
  - Tachycardia or bradycardia.
  - SpO2 below 90%.
  - Elevated or low blood pressure.
  - High stress score.
- Device connectivity issues:
  - Missing patientId or data payload leads to validation errors.
  - No recent data found if ingestion did not occur or outside 24-hour window.

**Section sources**
- [testWearableIntegration.js:36-106](file://backend/scripts/testWearableIntegration.js#L36-L106)
- [API_REFERENCE.md:487-515](file://API_REFERENCE.md#L487-L515)

## Dependency Analysis
- Controllers depend on models for persistence and on Socket.IO for real-time updates.
- Routes define authorization policies enforced by middleware.
- mlService consumes HealthRecord fields and wearable-derived metrics to compute risk.
- Python models support baseline and deviation analysis for vitals.

```mermaid
graph LR
Routes["wearableRoutes.js"] --> Controller["wearableController.js"]
Controller --> WearableModel["WearableData.js"]
Controller --> SocketIO["Socket.IO Events"]
Controller --> ML["mlService.js"]
ML --> HealthRecordModel["HealthRecord.js"]
WearableModel --> UserModel["User.js"]
HealthRecordModel --> UserModel
Baseline["baseline_model.py"] --> Deviation["deviation_model.py"]
```

**Diagram sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-305](file://backend/controllers/wearableController.js#L1-L305)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)

**Section sources**
- [wearableRoutes.js:11-23](file://backend/routes/wearableRoutes.js#L11-L23)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)

## Performance Considerations
- Ingest latency: 50–100 ms.
- Latest data fetch: 10–50 ms; poll every 2–5 seconds for live display.
- History query: 50–200 ms; cache results for over a minute.
- Socket.IO: 5–20 ms; optimal for zero-latency real-time updates.
- Rate limiting: 100 requests per 10 minutes per token; typical devices send every 30–60 seconds.

**Section sources**
- [API_REFERENCE.md:519-545](file://API_REFERENCE.md#L519-L545)

## Troubleshooting Guide
- Missing patientId or data payload:
  - Endpoint returns 400 with a descriptive message.
- No recent data found:
  - Ensure ingestion occurred and data is within the 24-hour window.
- Socket.IO not receiving updates:
  - Verify client connection and backend logs; confirm CORS and event emission.
- High latency:
  - Check network, MongoDB responsiveness, and consider caching strategies.

**Section sources**
- [API_REFERENCE.md:487-515](file://API_REFERENCE.md#L487-L515)
- [WEARABLE_INTEGRATION.md:474-490](file://WEARABLE_INTEGRATION.md#L474-L490)

## Conclusion
The WearableData schema provides a robust foundation for capturing real-time biometric signals, integrating with authorization and real-time broadcast systems, and supporting time-series analytics. Combined with controller-level risk and anomaly computations and Python-based baseline models, it enables comprehensive monitoring and early detection of physiological deviations. Proper indexing, rate limiting, and caching further ensure scalability and responsiveness for large-scale deployments.

## Appendices

### API Reference Highlights
- Ingest wearable data: POST /api/wearable/ingest
- Get latest wearable data: GET /api/wearable/latest/:patientId
- Get wearable history: GET /api/wearable/history/:patientId?hours=24&limit=100
- Update wearable record: PUT /api/wearable/:wearableId

**Section sources**
- [WEARABLE_INTEGRATION.md:150-177](file://WEARABLE_INTEGRATION.md#L150-L177)