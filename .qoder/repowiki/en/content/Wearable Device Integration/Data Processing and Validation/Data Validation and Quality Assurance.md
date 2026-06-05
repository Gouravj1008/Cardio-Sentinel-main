# Data Validation and Quality Assurance

<cite>
**Referenced Files in This Document**
- [WearableData.js](file://backend/models/WearableData.js)
- [wearableController.js](file://backend/controllers/wearableController.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [errorHandler.js](file://backend/middleware/errorHandler.js)
- [auth.js](file://backend/middleware/auth.js)
- [server.js](file://backend/server.js)
- [baseline_model.py](file://backend/models/baseline_model.py)
- [deviation_model.py](file://backend/models/deviation_model.py)
- [analyzer.py](file://backend/services/analyzer.py)
- [mlService.js](file://backend/services/mlService.js)
- [risk_model.py](file://ml-models/models/risk_model.py)
- [auditLogger.js](file://backend/utils/auditLogger.js)
- [testWearableIntegration.js](file://backend/scripts/testWearableIntegration.js)
- [WEARABLE_INTEGRATION.md](file://WEARABLE_INTEGRATION.md)
- [design.md](file://design.md)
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
This document describes the wearable data validation and quality assurance processes in the Cardio Sentinel system. It covers input validation mechanisms, required field handling, data type and range checks for vital signs, quality assurance filtering and consistency checks, error handling for malformed or missing data, and the data correction workflow with manual overrides for healthcare professionals. It also outlines validation rules for heart rate, blood pressure, and activity metrics, and explains how baselines and deviations are used to detect anomalies.

## Project Structure
The wearable data pipeline spans the backend API, data models, controllers, middleware, analytics services, and supporting scripts. The system ingests raw wearable data, validates and normalizes it, emits real-time telemetry, and supports manual corrections.

```mermaid
graph TB
subgraph "API Layer"
R["Routes<br/>wearableRoutes.js"]
C["Controller<br/>wearableController.js"]
M1["Middleware<br/>auth.js"]
M2["Middleware<br/>errorHandler.js"]
end
subgraph "Data Layer"
MD["Model<br/>WearableData.js"]
end
subgraph "Analytics"
S1["Service<br/>mlService.js"]
S2["Analyzer<br/>analyzer.py"]
P1["Baseline Model<br/>baseline_model.py"]
P2["Deviation Model<br/>deviation_model.py"]
P3["Risk Model<br/>risk_model.py"]
end
subgraph "Infrastructure"
SVR["Server<br/>server.js"]
AUD["Audit Logger<br/>auditLogger.js"]
TST["Integration Test<br/>testWearableIntegration.js"]
end
R --> C
C --> M1
C --> M2
C --> MD
C --> S1
S2 --> P1
S2 --> P2
S1 --> P3
SVR --> R
SVR --> AUD
TST --> R
```

**Diagram sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-305](file://backend/controllers/wearableController.js#L1-L305)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)
- [baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [server.js:1-118](file://backend/server.js#L1-L118)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)

**Section sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [server.js:58-76](file://backend/server.js#L58-L76)

## Core Components
- Input validation and ingestion: The controller validates presence of required fields and normalizes numeric fields to null when absent, ensuring downstream logic can handle missing data gracefully.
- Risk and anomaly scoring: Built-in scoring functions evaluate heart rate, oxygen saturation, and blood pressure against established thresholds.
- Baseline and deviation detection: Python-based models compute patient-specific baselines and flag deviations using z-scores.
- Manual correction workflow: Authorized users can update wearable records to correct errors or incorporate verified measurements.
- Real-time telemetry: Socket.IO streams wearable updates and derived telemetry to connected clients.

**Section sources**
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [mlService.js:59-80](file://backend/services/mlService.js#L59-L80)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)
- [baseline_model.py:3-9](file://backend/models/baseline_model.py#L3-L9)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [wearableController.js:274-304](file://backend/controllers/wearableController.js#L274-L304)
- [server.js:20-36](file://backend/server.js#L20-L36)

## Architecture Overview
The wearable ingestion flow integrates device data, performs validation, persists the record, and emits real-time telemetry. Quality assurance is applied through built-in scoring and baseline deviation analysis.

```mermaid
sequenceDiagram
participant D as "Device/Client"
participant API as "Express Route<br/>wearableRoutes.js"
participant CTRL as "Controller<br/>wearableController.js"
participant AUTH as "Auth Middleware<br/>auth.js"
participant ERR as "Error Handler<br/>errorHandler.js"
participant MODEL as "Model<br/>WearableData.js"
participant IO as "Socket.IO<br/>server.js"
D->>API : "POST /api/wearable/ingest"
API->>AUTH : "protect + authorize('patient')"
AUTH-->>API : "authorized"
API->>CTRL : "ingestWearableData(req)"
CTRL->>CTRL : "validate required fields"
CTRL->>MODEL : "save WearableData"
MODEL-->>CTRL : "saved record"
CTRL->>IO : "emit 'wearable_update'"
IO-->>D : "real-time update"
CTRL-->>API : "201 response"
API-->>D : "success payload"
CTRL->>IO : "emit 'telemetry_update'"
IO-->>D : "telemetry payload"
CTRL-->>API : "error path handled"
API->>ERR : "errorHandler(err)"
ERR-->>D : "standardized error response"
```

**Diagram sources**
- [wearableRoutes.js:14](file://backend/routes/wearableRoutes.js#L14)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [WearableData.js:89-107](file://backend/models/WearableData.js#L89-L107)
- [server.js:20-36](file://backend/server.js#L20-L36)
- [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)

## Detailed Component Analysis

### Input Validation and Required Field Checking
- Required fields enforced during ingestion:
  - patientId and data are mandatory.
  - Missing optional fields are normalized to null to avoid undefined values downstream.
- Device metadata:
  - deviceId defaults to a placeholder if omitted.
  - deviceType is constrained to a predefined set.

```mermaid
flowchart TD
Start(["Ingest Request"]) --> CheckReq["Check patientId and data present"]
CheckReq --> Valid{"Valid?"}
Valid --> |No| Err["400 Bad Request"]
Valid --> |Yes| Normalize["Normalize fields to null if absent"]
Normalize --> Save["Persist WearableData"]
Save --> Emit["Emit Socket Events"]
Emit --> Done(["Success"])
Err --> Done
```

**Diagram sources**
- [wearableController.js:78-107](file://backend/controllers/wearableController.js#L78-L107)
- [WearableData.js:10-14](file://backend/models/WearableData.js#L10-L14)

**Section sources**
- [wearableController.js:78-107](file://backend/controllers/wearableController.js#L78-L107)
- [WearableData.js:10-14](file://backend/models/WearableData.js#L10-L14)

### Data Type Validation and Range Verification for Vital Signs
- Data types:
  - Numeric fields are stored as Number; absence is represented as null.
- Heart rate:
  - Normal range: 60–100 bpm; elevated risk for values outside 50–120 bpm.
  - Additional scoring considers values below 60 or above 100 as moderate risk.
- Oxygen saturation:
  - Normal range: 95–100%; severe risk for values below 90; mild risk for below 95.
- Blood pressure:
  - Severe hypertension: systolic > 180 or diastolic > 120.
  - Stage 2: systolic > 140 or diastolic > 90.
  - Stage 1/elevated: systolic ≥ 140 or diastolic ≥ 90; borderline ≥ 130/85.
- Activity metrics:
  - Steps, calories, sleep duration, active minutes are captured as-is; scoring logic in the ML service evaluates activity levels.

**Section sources**
- [wearableController.js:12-44](file://backend/controllers/wearableController.js#L12-L44)
- [mlService.js:38-44](file://backend/services/mlService.js#L38-L44)
- [mlService.js:59-71](file://backend/services/mlService.js#L59-L71)
- [mlService.js:96-103](file://backend/services/mlService.js#L96-L103)

### Quality Assurance Pipeline: Filtering, Missing Data, and Consistency Checks
- Filtering invalid readings:
  - Risk scoring functions flag extreme values and compute anomaly rates.
- Handling missing data:
  - Absent fields are normalized to null; scoring functions skip missing values.
- Consistency checks:
  - Baseline model builds patient-specific means and standard deviations for heart rate, systolic, diastolic, and oxygen saturation.
  - Deviation model computes z-scores; values with |z-score| > 2 are flagged as significant deviations.
  - Analyzer aggregates deviation statuses per vitals domain.

```mermaid
flowchart TD
A["Records + Current Record"] --> B["Build Baseline<br/>baseline_model.py"]
B --> C["Compute Z-Score<br/>deviation_model.py"]
C --> D{"|Z-Score| > 2?"}
D --> |Yes| E["Flag Significant Deviation"]
D --> |No| F["Stable/Minor Deviation"]
E --> G["Analyzer Report<br/>analyzer.py"]
F --> G
G --> H["Clinical Note & Status"]
```

**Diagram sources**
- [baseline_model.py:11-26](file://backend/models/baseline_model.py#L11-L26)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-19)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)

**Section sources**
- [baseline_model.py:3-9](file://backend/models/baseline_model.py#L3-L9)
- [baseline_model.py:11-26](file://backend/models/baseline_model.py#L11-L26)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)

### Error Handling Strategies
- Standardized error responses:
  - Cast errors, duplicate keys, and validation errors are normalized to consistent 4xx/5xx messages.
- Authentication and authorization:
  - Requests without a valid bearer token receive 401; insufficient roles receive 403.
- Operational resilience:
  - Startup checks ensure database and Redis connectivity; graceful handling of unhandled rejections.

```mermaid
flowchart TD
X["Error Thrown"] --> Y["errorHandler.js"]
Y --> Z{"Error Type?"}
Z --> |CastError| A["404 Resource Not Found"]
Z --> |Duplicate Key| B["400 Duplicate Field"]
Z --> |ValidationError| C["400 Validation Error"]
Z --> |Other| D["500 Server Error"]
A --> E["JSON Response"]
B --> E
C --> E
D --> E
```

**Diagram sources**
- [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)
- [auth.js:12-28](file://backend/middleware/auth.js#L12-L28)

**Section sources**
- [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)
- [auth.js:12-28](file://backend/middleware/auth.js#L12-L28)
- [server.js:80-107](file://backend/server.js#L80-L107)

### Data Correction Workflows and Manual Override Procedures
- Authorized access:
  - Update endpoint requires protection and authorization for doctors and patients.
- Update semantics:
  - The update operation replaces the data payload for a given wearable record.
- Audit trail:
  - Audit logger captures user actions for compliance and traceability.

```mermaid
sequenceDiagram
participant U as "Authorized User"
participant API as "Route<br/>wearableRoutes.js"
participant CTRL as "Controller<br/>wearableController.js"
participant AUTH as "Auth Middleware<br/>auth.js"
participant MODEL as "Model<br/>WearableData.js"
participant AUD as "Audit Logger<br/>auditLogger.js"
U->>API : "PUT /api/wearable/ : wearableId"
API->>AUTH : "protect + authorize('doctor'|'patient')"
AUTH-->>API : "authorized"
API->>CTRL : "updateWearableData(req)"
CTRL->>MODEL : "findByIdAndUpdate(data, {new : true, runValidators : true})"
MODEL-->>CTRL : "updated record"
CTRL->>AUD : "logAudit(metadata)"
CTRL-->>API : "200 OK"
API-->>U : "updated record"
```

**Diagram sources**
- [wearableRoutes.js:23](file://backend/routes/wearableRoutes.js#L23)
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- [wearableController.js:274-304](file://backend/controllers/wearableController.js#L274-L304)
- [auditLogger.js:7-42](file://backend/utils/auditLogger.js#L7-L42)

**Section sources**
- [wearableRoutes.js:23](file://backend/routes/wearableRoutes.js#L23)
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- [wearableController.js:274-304](file://backend/controllers/wearableController.js#L274-L304)
- [auditLogger.js:7-42](file://backend/utils/auditLogger.js#L7-L42)

### Real-Time Telemetry and QA Signals
- Real-time updates:
  - On successful ingestion, the controller emits wearable and telemetry updates via Socket.IO.
- Telemetry signals:
  - Risk index and anomaly rate computed from the ingested data are included in the telemetry payload.

```mermaid
sequenceDiagram
participant CTRL as "Controller<br/>wearableController.js"
participant IO as "Socket.IO<br/>server.js"
participant CL as "Connected Clients"
CTRL->>IO : "emit 'wearable_update'"
IO-->>CL : "deviceType, data, timestamp"
CTRL->>IO : "emit 'telemetry_update'"
IO-->>CL : "riskIndex, anomalyRate, vitals"
```

**Diagram sources**
- [wearableController.js:112-138](file://backend/controllers/wearableController.js#L112-L138)
- [server.js:20-36](file://backend/server.js#L20-L36)

**Section sources**
- [wearableController.js:112-138](file://backend/controllers/wearableController.js#L112-L138)
- [server.js:20-36](file://backend/server.js#L20-L36)

## Dependency Analysis
The wearable ingestion path depends on routing, authentication, controller logic, the persistence model, and real-time broadcasting. Analytics services depend on baseline and deviation models.

```mermaid
graph LR
R["routes/wearableRoutes.js"] --> C["controllers/wearableController.js"]
C --> M["models/WearableData.js"]
C --> S1["services/mlService.js"]
S1 --> P3["ml-models/models/risk_model.py"]
C --> S2["services/analyzer.py"]
S2 --> P1["models/baseline_model.py"]
S2 --> P2["models/deviation_model.py"]
C --> AUTH["middleware/auth.js"]
C --> ERR["middleware/errorHandler.js"]
SVR["server.js"] --> R
SVR --> IO["Socket.IO"]
```

**Diagram sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-305](file://backend/controllers/wearableController.js#L1-L305)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)
- [baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [server.js:1-118](file://backend/server.js#L1-L118)

**Section sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-305](file://backend/controllers/wearableController.js#L1-L305)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)
- [baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [server.js:1-118](file://backend/server.js#L1-L118)

## Performance Considerations
- Data normalization to null prevents unnecessary type coercion overhead and simplifies downstream logic.
- Baseline computation requires sufficient historical samples; ensure adequate data volume before enabling deviation alerts.
- Real-time telemetry is lightweight; avoid emitting excessive updates to reduce bandwidth and client processing load.
- Use limits on history queries to control payload sizes and database load.

## Troubleshooting Guide
- Missing required fields:
  - Symptom: 400 response indicating missing patientId or data.
  - Action: Verify request payload includes patientId and a data object.
- Authorization failures:
  - Symptom: 401 for missing token or 403 for insufficient role.
  - Action: Ensure a valid Bearer token is provided and the user has the required role.
- Validation errors:
  - Symptom: 400 with validation error messages.
  - Action: Review field types and ranges; ensure numeric fields are numbers and within expected bounds.
- Device data anomalies:
  - Symptom: Elevated risk index or anomaly rate.
  - Action: Confirm sensor placement, device calibration, and patient movement; consider manual override if verified incorrect values were recorded.
- Real-time updates not received:
  - Symptom: No wearable or telemetry events.
  - Action: Confirm Socket.IO connection and that the ingestion endpoint was called successfully.

**Section sources**
- [wearableController.js:78-83](file://backend/controllers/wearableController.js#L78-L83)
- [auth.js:12-28](file://backend/middleware/auth.js#L12-L28)
- [errorHandler.js:20-24](file://backend/middleware/errorHandler.js#L20-L24)
- [server.js:20-36](file://backend/server.js#L20-L36)

## Conclusion
The Cardio Sentinel system implements robust validation and quality assurance for wearable health data. It enforces required fields, normalizes missing data, applies clinical thresholds for heart rate, oxygen saturation, and blood pressure, and leverages baseline-derived deviations to detect anomalies. The controller emits real-time telemetry and supports manual corrections with audit logging, ensuring traceability and safety for healthcare workflows.

## Appendices

### Validation Rules Summary
- Heart rate:
  - Normal: 60–100 bpm; moderate risk for 50–120 bpm; severe risk outside 50–120 bpm.
- Oxygen saturation:
  - Normal: 95–100%; mild risk for <95%; severe risk for <90%.
- Blood pressure:
  - Severe hypertension: systolic > 180 or diastolic > 120.
  - Stage 2: systolic > 140 or diastolic > 90.
  - Stage 1/elevated: systolic ≥ 140 or diastolic ≥ 90; borderline ≥ 130/85.
- Activity metrics:
  - Steps evaluated for sedentary/extremely low activity thresholds in the ML scoring service.

**Section sources**
- [wearableController.js:12-44](file://backend/controllers/wearableController.js#L12-L44)
- [mlService.js:38-44](file://backend/services/mlService.js#L38-L44)
- [mlService.js:59-71](file://backend/services/mlService.js#L59-L71)
- [mlService.js:96-103](file://backend/services/mlService.js#L96-L103)

### Example Device Integration
- Example requests demonstrate sending smartwatch data to the ingestion endpoint, including device metadata and vitals.

**Section sources**
- [WEARABLE_INTEGRATION.md:220-249](file://WEARABLE_INTEGRATION.md#L220-L249)
- [testWearableIntegration.js:36-106](file://backend/scripts/testWearableIntegration.js#L36-L106)