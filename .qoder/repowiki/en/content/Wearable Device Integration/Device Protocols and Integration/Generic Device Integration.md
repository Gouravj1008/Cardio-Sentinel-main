# Generic Device Integration

<cite>
**Referenced Files in This Document**
- [WEARABLE_INTEGRATION.md](file://WEARABLE_INTEGRATION.md)
- [QUICKSTART_WEARABLE.md](file://QUICKSTART_WEARABLE.md)
- [wearableController.js](file://backend/controllers/wearableController.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [WearableData.js](file://backend/models/WearableData.js)
- [auth.js](file://backend/middleware/auth.js)
- [errorHandler.js](file://backend/middleware/errorHandler.js)
- [LiveHealthInput.jsx](file://backend/frontend/src/pages/LiveHealthInput.jsx)
- [testWearableIntegration.js](file://backend/scripts/testWearableIntegration.js)
- [server.js](file://backend/server.js)
- [authController.js](file://backend/controllers/authController.js)
- [authRoutes.js](file://backend/routes/authRoutes.js)
- [redis.js](file://backend/redis.js)
- [database.js](file://backend/config/database.js)
- [analyzer.py](file://backend/services/analyzer.py)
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
This document provides comprehensive guidance for integrating generic wearable devices and custom sensors into the Cardio Sentinel platform. It covers standard data formats, authentication, API endpoints, device registration, validation rules, error handling, real-time streaming, batch retrieval, and practical deployment considerations for edge computing and intermittent connectivity. It also includes examples for manual setup, custom sensor formats, and hybrid integrations combining multiple data sources.

## Project Structure
The wearable integration spans three layers:
- Device Layer: Smartwatches, fitness trackers, and custom sensors sending HTTP POST payloads.
- API Layer: Express.js backend exposing REST endpoints and emitting Socket.IO events.
- Frontend Layer: React dashboards (patient and doctor) consuming real-time updates and historical data.

```mermaid
graph TB
subgraph "Device Layer"
D1["Apple Watch / Garmin / Fitbit / Custom Sensor"]
end
subgraph "API Layer"
R["REST Routes (/api/wearable/*)"]
C["Controllers (ingest, latest, history, update)"]
M["Middleware (auth, error handling)"]
S["Socket.IO Server"]
DB["MongoDB WearableData"]
end
subgraph "Frontend Layer"
PF["Patient LiveHealthInput.jsx"]
DF["Doctor Dashboard"]
end
D1 --> R
R --> C
C --> DB
C --> S
S --> PF
S --> DF
PF --> R
DF --> R
M --> R
```

**Diagram sources**
- [server.js:20-36](file://backend/server.js#L20-L36)
- [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)
- [LiveHealthInput.jsx:421-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L464)

**Section sources**
- [WEARABLE_INTEGRATION.md:1-148](file://WEARABLE_INTEGRATION.md#L1-L148)
- [QUICKSTART_WEARABLE.md:1-393](file://QUICKSTART_WEARABLE.md#L1-L393)

## Core Components
- REST endpoints for ingestion, latest retrieval, history retrieval, and manual updates.
- Real-time streaming via Socket.IO for live vitals and telemetry.
- Authentication via JWT with role-based authorization.
- Data validation and sanitization in controllers and models.
- Frontend components that poll and listen to real-time updates.

Key capabilities:
- Accepts standardized wearable payloads with optional fields.
- Emits wearable_update and telemetry_update events.
- Supports manual correction of wearable records.
- Provides historical time-series data for trend analysis.

**Section sources**
- [wearableController.js:74-304](file://backend/controllers/wearableController.js#L74-L304)
- [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)
- [LiveHealthInput.jsx:373-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L373-L464)

## Architecture Overview
The integration pipeline is designed for zero-latency updates and secure, auditable data handling.

```mermaid
sequenceDiagram
participant Device as "Wearable Device"
participant API as "Express Server"
participant Ctrl as "wearableController"
participant DB as "MongoDB"
participant IO as "Socket.IO"
participant Patient as "LiveHealthInput.jsx"
participant Doctor as "Doctor Dashboard"
Device->>API : "POST /api/wearable/ingest" (JSON payload)
API->>Ctrl : "ingestWearableData()"
Ctrl->>DB : "Save WearableData"
Ctrl->>IO : "emit 'wearable_update'"
IO-->>Patient : "Receive wearable_update"
IO-->>Doctor : "Receive wearable_update"
Patient->>API : "GET /api/wearable/latest/ : patientId"
API-->>Patient : "Latest wearable data"
Doctor->>API : "GET /api/wearable/history/ : patientId"
API-->>Doctor : "Time-series data"
```

**Diagram sources**
- [WEARABLE_INTEGRATION.md:21-147](file://WEARABLE_INTEGRATION.md#L21-L147)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [server.js:20-36](file://backend/server.js#L20-L36)
- [LiveHealthInput.jsx:373-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L373-L464)

## Detailed Component Analysis

### API Endpoints and Data Formats
- Ingest wearable data:
  - Method: POST
  - Path: /api/wearable/ingest
  - Auth: Bearer token (patient role)
  - Request body: patientId, deviceId, deviceType, data (fields below)
  - Response: success flag, message, and stored document
- Get latest wearable data:
  - Method: GET
  - Path: /api/wearable/latest/:patientId
  - Auth: Bearer token (patient or doctor)
  - Response: success flag and latest record fields
- Get wearable history:
  - Method: GET
  - Path: /api/wearable/history/:patientId?hours=24&limit=100
  - Auth: Bearer token (patient or doctor)
  - Response: success flag, count, hours, and array of records
- Update wearable record:
  - Method: PUT
  - Path: /api/wearable/:wearableId
  - Auth: Bearer token (patient or doctor)
  - Request body: data (partial update)

Supported data fields:
- heartRate (bpm)
- oxygenLevel (%)
- steps (count)
- sleepDuration (hours)
- stressScore (%)
- skinTemp (°C)
- bloodPressure (object with systolic and diastolic)
- bloodSugar (mg/dL)
- caloriesBurned (kcal)
- activeMinutes (minutes)
- temperature (°C)

Notes:
- Optional fields are accepted; missing fields are stored as null.
- deviceType supports smartwatch, fitness-tracker, bp-monitor, glucometer.

**Section sources**
- [WEARABLE_INTEGRATION.md:150-178](file://WEARABLE_INTEGRATION.md#L150-L178)
- [QUICKSTART_WEARABLE.md:270-289](file://QUICKSTART_WEARABLE.md#L270-L289)
- [WearableData.js:19-33](file://backend/models/WearableData.js#L19-L33)
- [wearableController.js:85-107](file://backend/controllers/wearableController.js#L85-L107)

### Authentication and Authorization
- Authentication: JWT-based Bearer tokens obtained via POST /api/auth/login.
- Authorization:
  - Ingest endpoint requires patient role.
  - Latest and history endpoints allow both patient and doctor roles.
  - Update endpoint allows both patient and doctor roles.
- Middleware:
  - protect(): verifies JWT and attaches user to request.
  - authorize(): enforces role checks.

```mermaid
flowchart TD
Start(["Request"]) --> CheckAuth["Check Authorization Header"]
CheckAuth --> |Missing| AuthError["401 Not Authorized"]
CheckAuth --> |Present| VerifyToken["Verify JWT"]
VerifyToken --> |Invalid| AuthError
VerifyToken --> |Valid| AttachUser["Attach User to Request"]
AttachUser --> RoleGate{"Route Role Requirement"}
RoleGate --> |Allowed| Next["Proceed to Controller"]
RoleGate --> |Denied| Forbidden["403 Forbidden"]
```

**Diagram sources**
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [authController.js:60-108](file://backend/controllers/authController.js#L60-L108)
- [wearableRoutes.js:14-23](file://backend/routes/wearableRoutes.js#L14-L23)

**Section sources**
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [authController.js:60-108](file://backend/controllers/authController.js#L60-L108)
- [authRoutes.js:8-10](file://backend/routes/authRoutes.js#L8-L10)

### Data Validation and Error Handling
- Controller-level validation:
  - Ingest validates presence of patientId and data.
  - Latest and history enforce authorization and time-window filters.
  - Update finds and partially updates a record.
- Model-level schema:
  - Defines allowed deviceType values and optional numeric fields.
  - Includes timestamps and synced flag.
- Global error handling:
  - Converts CastError, duplicate key, and validation errors to appropriate HTTP responses.

```mermaid
flowchart TD
Entry(["Controller Entry"]) --> ValidateReq["Validate Request Params/Body"]
ValidateReq --> Valid{"Valid?"}
Valid --> |No| BadReq["400 Bad Request"]
Valid --> |Yes| Persist["Persist to DB"]
Persist --> PersistOK{"Persist OK?"}
PersistOK --> |No| InternalErr["500 Internal Server Error"]
PersistOK --> |Yes| Emit["Emit Socket.IO Events"]
Emit --> Respond["200/201 Response"]
```

**Diagram sources**
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)
- [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)

**Section sources**
- [wearableController.js:74-304](file://backend/controllers/wearableController.js#L74-L304)
- [WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)
- [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)

### Real-Time Streaming and Frontend Integration
- Backend emits:
  - wearable_update: includes patientId, wearableId, timestamp, data, deviceType.
  - telemetry_update: includes riskIndex, anomalyRate, and selected vitals.
- Frontend:
  - Polls GET /api/wearable/latest/:patientId every 2 seconds in manual mode.
  - Subscribes to wearable_update events via Socket.IO for live updates.
  - Updates live vitals and triggers risk computation when “Analyse Heart Risk” is clicked.

```mermaid
sequenceDiagram
participant Ctrl as "wearableController"
participant IO as "Socket.IO"
participant FE as "LiveHealthInput.jsx"
participant Doc as "Doctor Dashboard"
Ctrl->>IO : "emit 'wearable_update'"
IO-->>FE : "Receive wearable_update"
IO-->>Doc : "Receive wearable_update"
FE->>FE : "Update live vitals"
FE->>FE : "Compute risk on demand"
```

**Diagram sources**
- [wearableController.js:111-138](file://backend/controllers/wearableController.js#L111-L138)
- [LiveHealthInput.jsx:421-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L464)

**Section sources**
- [WEARABLE_INTEGRATION.md:98-147](file://WEARABLE_INTEGRATION.md#L98-L147)
- [LiveHealthInput.jsx:373-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L373-L464)

### Batch Retrieval and Historical Data
- GET /api/wearable/history/:patientId supports:
  - hours query param (default 24)
  - limit query param (default 100)
- Returns time-series of vitals for trend analysis and reporting.

**Section sources**
- [wearableController.js:222-268](file://backend/controllers/wearableController.js#L222-L268)
- [WEARABLE_INTEGRATION.md:166-170](file://WEARABLE_INTEGRATION.md#L166-L170)

### Manual Corrections and Hybrid Integrations
- PUT /api/wearable/:wearableId enables manual correction of wearable records.
- Hybrid integration:
  - Combine real-time device ingestion with manual inputs.
  - Use GET /api/wearable/latest/:patientId polling as a fallback when real-time is unavailable.
  - Merge multiple data sources (e.g., device + manual BP + lab results) before saving to health records.

**Section sources**
- [wearableController.js:274-304](file://backend/controllers/wearableController.js#L274-L304)
- [LiveHealthInput.jsx:373-420](file://backend/frontend/src/pages/LiveHealthInput.jsx#L373-L420)

### Device Registration and Custom Sensor Formats
- Registration:
  - Devices send POST /api/wearable/ingest with patientId and device metadata.
  - deviceType and deviceId are stored for categorization and filtering.
- Custom sensors:
  - Extend supported fields by adding new keys to the data object.
  - Ensure the data remains numeric or structured (e.g., nested bloodPressure).
  - Validate against model schema expectations.

**Section sources**
- [WEARABLE_INTEGRATION.md:23-72](file://WEARABLE_INTEGRATION.md#L23-L72)
- [WearableData.js:19-33](file://backend/models/WearableData.js#L19-L33)

### Data Transformation Pipelines
- Risk calculation:
  - The frontend computes a 14-domain risk score from combined wearable and manual inputs.
  - Backend controllers calculate riskIndex and anomalyRate for telemetry.
- Baseline analysis:
  - Python service compares current vitals to patient-specific baselines and flags deviations.

```mermaid
flowchart TD
Raw["Raw Wearable Data"] --> Normalize["Normalize Units"]
Normalize --> Enrich["Enrich with Manual Inputs"]
Enrich --> Risk["Compute 14-Domain Risk"]
Risk --> Store["Save Health Record"]
Store --> Alert{"Risk Threshold Met?"}
Alert --> |Yes| EmitAlert["Emit Alert via Socket.IO"]
Alert --> |No| Done["Done"]
```

**Diagram sources**
- [LiveHealthInput.jsx:15-154](file://backend/frontend/src/pages/LiveHealthInput.jsx#L15-L154)
- [wearableController.js:8-67](file://backend/controllers/wearableController.js#L8-L67)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)

**Section sources**
- [LiveHealthInput.jsx:15-154](file://backend/frontend/src/pages/LiveHealthInput.jsx#L15-L154)
- [wearableController.js:8-67](file://backend/controllers/wearableController.js#L8-L67)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)

### Testing and Validation
- Use the provided test script to:
  - Ingest sample wearable data.
  - Fetch latest and history.
  - Listen for real-time wearable_update events for 30 seconds.
- The script demonstrates end-to-end flow and helps validate connectivity and permissions.

**Section sources**
- [testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)

## Dependency Analysis
```mermaid
graph LR
A["wearableRoutes.js"] --> B["wearableController.js"]
B --> C["WearableData.js"]
B --> D["Socket.IO (server.js)"]
E["auth.js"] --> A
F["errorHandler.js"] --> A
G["LiveHealthInput.jsx"] --> A
H["server.js"] --> D
H --> I["database.js"]
J["redis.js"] --> H
```

**Diagram sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-305](file://backend/controllers/wearableController.js#L1-L305)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)
- [server.js:1-118](file://backend/server.js#L1-L118)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [database.js:1-23](file://backend/config/database.js#L1-L23)
- [redis.js:1-39](file://backend/redis.js#L1-L39)

**Section sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [server.js:55-76](file://backend/server.js#L55-L76)

## Performance Considerations
- Latency targets:
  - Ingest: ~50–100 ms
  - Latest fetch: ~10–50 ms
  - Socket.IO broadcast: ~5–20 ms
  - Frontend update: <100 ms with socket
- Throughput:
  - Rate limiting: 100 requests per 10 minutes per token.
  - MongoDB indexing on patient + timestamp for fast queries.
- Caching:
  - Redis client initialization is attempted at startup; if available, it can reduce load.

**Section sources**
- [WEARABLE_INTEGRATION.md:444-447](file://WEARABLE_INTEGRATION.md#L444-L447)
- [QUICKSTART_WEARABLE.md:317-326](file://QUICKSTART_WEARABLE.md#L317-L326)
- [server.js:86-97](file://backend/server.js#L86-L97)
- [WearableData.js:41-45](file://backend/models/WearableData.js#L41-L45)

## Troubleshooting Guide
Common issues and resolutions:
- No recent wearable data found:
  - Verify patientId correctness and ingestion logs.
  - Confirm data falls within the 24-hour window.
- Socket.IO not receiving updates:
  - Ensure client connects and listens for wearable_update.
  - Confirm backend emits events upon successful ingestion.
- High latency (>5s):
  - Check network latency and MongoDB responsiveness.
  - Consider enabling Redis caching for hotspots.
- Authentication failures:
  - Ensure Bearer token is valid and not expired.
  - Confirm user role matches route requirements.
- CORS or connectivity problems:
  - Verify CORS configuration and backend availability.

**Section sources**
- [WEARABLE_INTEGRATION.md:474-491](file://WEARABLE_INTEGRATION.md#L474-L491)
- [QUICKSTART_WEARABLE.md:293-302](file://QUICKSTART_WEARABLE.md#L293-L302)
- [server.js:42-53](file://backend/server.js#L42-L53)

## Conclusion
The Cardio Sentinel platform offers a robust, production-ready framework for integrating custom and unsupported wearable devices. By adhering to the standardized data format, leveraging JWT-based authentication, and utilizing real-time Socket.IO updates, teams can deploy reliable, scalable solutions. The included examples, testing utilities, and hybrid integration patterns enable rapid adoption across diverse environments, including edge computing and intermittent connectivity scenarios.

## Appendices

### API Reference Summary
- POST /api/wearable/ingest
  - Auth: Bearer (patient)
  - Body: patientId, deviceId, deviceType, data
- GET /api/wearable/latest/:patientId
  - Auth: Bearer (patient or doctor)
- GET /api/wearable/history/:patientId?hours=24&limit=100
  - Auth: Bearer (patient or doctor)
- PUT /api/wearable/:wearableId
  - Auth: Bearer (patient or doctor)
  - Body: data (partial update)

**Section sources**
- [WEARABLE_INTEGRATION.md:150-178](file://WEARABLE_INTEGRATION.md#L150-L178)

### Example Integration Scenarios
- Manual device setup:
  - Use curl or a simple HTTP client to POST sample data for testing.
- Custom sensor data formats:
  - Add new fields to the data object; ensure numeric values and nested objects (e.g., bloodPressure).
- Hybrid integration:
  - Combine real-time device ingestion with manual inputs; merge before saving health records.

**Section sources**
- [QUICKSTART_WEARABLE.md:203-250](file://QUICKSTART_WEARABLE.md#L203-L250)
- [LiveHealthInput.jsx:485-535](file://backend/frontend/src/pages/LiveHealthInput.jsx#L485-L535)

### Deployment Considerations
- Authentication:
  - Use HTTPS in production; manage JWT expiration and refresh strategies.
- Rate limiting:
  - Respect backend limits to avoid throttling.
- Data privacy:
  - Enforce role-based access and secure transmission.
- Edge computing:
  - Cache frequently accessed latest records locally; sync when connectivity resumes.
- Offline storage and synchronization:
  - Queue local submissions and replay upon reconnection; deduplicate on server.

**Section sources**
- [WEARABLE_INTEGRATION.md:433-471](file://WEARABLE_INTEGRATION.md#L433-L471)
- [QUICKSTART_WEARABLE.md:372-388](file://QUICKSTART_WEARABLE.md#L372-L388)
- [server.js:48-53](file://backend/server.js#L48-L53)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [database.js:1-23](file://backend/config/database.js#L1-L23)