# Wearable Device Integration

<cite>
**Referenced Files in This Document**
- [WEARABLE_INTEGRATION.md](file://WEARABLE_INTEGRATION.md)
- [QUICKSTART_WEARABLE.md](file://QUICKSTART_WEARABLE.md)
- [wearableController.js](file://backend/controllers/wearableController.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [WearableData.js](file://backend/models/WearableData.js)
- [server.js](file://backend/server.js)
- [LiveHealthInput.jsx](file://backend/frontend/src/pages/LiveHealthInput.jsx)
- [testWearableIntegration.js](file://backend/scripts/testWearableIntegration.js)
- [mlService.js](file://backend/services/mlService.js)
- [alertService.js](file://backend/services/alertService.js)
- [Alert.js](file://backend/models/Alert.js)
- [errorHandler.js](file://backend/middleware/errorHandler.js)
- [redis.js](file://backend/redis.js)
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
This document explains how to integrate real-world wearable and cardiovascular monitoring devices into the Cardio Sentinel platform. It covers supported device protocols, data formats, real-time streaming via WebSocket, ingestion pipeline, data transformation, quality assurance, anomaly detection, historical data retrieval, and operational best practices. It includes step-by-step integration guides for Android Health Connect, Apple HealthKit, and Fitbit Cloud, along with API endpoints, frontend integration, and troubleshooting guidance.

## Project Structure
The wearable integration spans backend APIs, real-time streaming, data models, and a React frontend that displays live vitals and risk scores.

```mermaid
graph TB
subgraph "Devices"
A1["Apple Watch (HealthKit)"]
A2["Garmin Smartwatch"]
A3["Android Phone (Health Connect)"]
A4["Fitbit Device"]
end
subgraph "Backend"
B1["Express Server"]
B2["Socket.IO Server"]
B3["Wearable Routes"]
B4["Wearable Controller"]
B5["WearableData Model"]
B6["Redis Cache"]
end
subgraph "Frontend"
F1["LiveHealthInput.jsx"]
end
subgraph "Analytics"
M1["mlService.js"]
M2["alertService.js"]
M3["Alert Model"]
M4["analyzer.py"]
end
A1 --> B3
A2 --> B3
A3 --> B3
A4 --> B3
B3 --> B4
B4 --> B5
B4 --> B2
B2 --> F1
F1 --> B3
B3 --> M1
M1 --> M2
M2 --> M3
B1 --> B6
```

**Diagram sources**
- [server.js:20-33](file://backend/server.js#L20-L33)
- [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)
- [redis.js:5-34](file://backend/redis.js#L5-L34)

**Section sources**
- [WEARABLE_INTEGRATION.md:7-19](file://WEARABLE_INTEGRATION.md#L7-L19)
- [QUICKSTART_WEARABLE.md:1-17](file://QUICKSTART_WEARABLE.md#L1-L17)

## Core Components
- Wearable ingestion API: Receives device data, validates fields, persists to MongoDB, and emits real-time updates.
- Real-time streaming: Socket.IO broadcasts wearable updates to connected clients.
- Frontend live display: Polls latest data and listens to Socket.IO for zero-latency updates.
- Risk computation: 14-domain scoring aligns with WHO/ACC/AHA guidelines.
- Alerts: Automated alerts for high-risk health records.
- Data model: Structured schema for wearable metrics with indexing for time-series queries.
- Quality assurance: Error handling middleware, rate limiting, and Redis health checks.

**Section sources**
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [server.js:20-33](file://backend/server.js#L20-L33)
- [LiveHealthInput.jsx:371-418](file://backend/frontend/src/pages/LiveHealthInput.jsx#L371-L418)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)
- [redis.js:5-34](file://backend/redis.js#L5-L34)

## Architecture Overview
The integration follows a real-time ingestion pipeline:
- Devices send data to the ingest endpoint.
- Backend validates and persists the record.
- Socket.IO emits a wearable_update event to all clients.
- Frontend updates the live display and risk analysis.
- On user action, health records are created and analyzed; alerts are generated for elevated risk.

```mermaid
sequenceDiagram
participant D as "Wearable Device"
participant API as "Wearable Routes"
participant C as "Wearable Controller"
participant DB as "WearableData Model"
participant WS as "Socket.IO Server"
participant FE as "LiveHealthInput.jsx"
D->>API : "POST /api/wearable/ingest"
API->>C : "ingestWearableData()"
C->>DB : "save()"
C->>WS : "emit('wearable_update')"
WS-->>FE : "receive 'wearable_update'"
FE->>FE : "update live vitals"
FE->>API : "GET /api/wearable/latest/ : patientId"
API-->>FE : "latest vitals"
```

**Diagram sources**
- [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [server.js:20-33](file://backend/server.js#L20-L33)
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)

## Detailed Component Analysis

### Wearable Ingestion Pipeline
- Endpoint: POST /api/wearable/ingest
- Validation: patientId and data are required; selected vitals are extracted and normalized.
- Persistence: Saves to WearableData with device metadata and synced flag.
- Real-time: Emits wearable_update to all clients.

```mermaid
flowchart TD
Start(["Ingest Request"]) --> Validate["Validate patientId and data fields"]
Validate --> Valid{"Valid?"}
Valid --> |No| Err["Return 400 Bad Request"]
Valid --> |Yes| BuildDoc["Build WearableData document"]
BuildDoc --> Save["Persist to MongoDB"]
Save --> Emit["Emit 'wearable_update' via Socket.IO"]
Emit --> Done(["201 Created"])
Err --> Done
```

**Diagram sources**
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [server.js:44-55](file://backend/server.js#L44-L55)

**Section sources**
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)

### Real-Time Streaming with Socket.IO
- Server initializes Socket.IO and emits periodic telemetry for testing.
- Controller attaches io to app and emits wearable_update on successful ingest.
- Frontend connects to Socket.IO and listens for wearable_update to update live vitals.

```mermaid
sequenceDiagram
participant S as "server.js"
participant C as "wearableController.js"
participant F as "LiveHealthInput.jsx"
S->>S : "io.on('connection')"
C->>S : "req.app.io.emit('wearable_update', payload)"
S-->>F : "socket.on('wearable_update', handler)"
F->>F : "set live vitals"
```

**Diagram sources**
- [server.js:20-33](file://backend/server.js#L20-L33)
- [wearableController.js:44-55](file://backend/controllers/wearableController.js#L44-L55)
- [LiveHealthInput.jsx:435-451](file://backend/frontend/src/pages/LiveHealthInput.jsx#L435-L451)

**Section sources**
- [server.js:20-33](file://backend/server.js#L20-L33)
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)

### Frontend Live Display and Risk Engine
- Live mode toggles between real wearable data and manual input.
- Every 2 seconds, frontend polls latest data and applies gentle drift when no real data arrives.
- Socket.IO listener updates vitals immediately upon receiving wearable_update.
- Risk engine computes a 14-domain score aligned with WHO/ACC/AHA guidelines and supports saving to health records.

```mermaid
flowchart TD
Toggle["Toggle Live/Manual"] --> Poll["Poll GET /api/wearable/latest/:patientId every 2s"]
Poll --> UpdateForm["Update form fields"]
Poll --> Drift["Apply gentle drift if no data"]
Socket["Socket.IO 'wearable_update'"] --> UpdateForm
UpdateForm --> Risk["Compute 14-domain risk"]
Risk --> Save["POST /api/health/records (optional)"]
```

**Diagram sources**
- [LiveHealthInput.jsx:371-418](file://backend/frontend/src/pages/LiveHealthInput.jsx#L371-L418)
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)
- [LiveHealthInput.jsx:468-529](file://backend/frontend/src/pages/LiveHealthInput.jsx#L468-L529)

**Section sources**
- [LiveHealthInput.jsx:371-418](file://backend/frontend/src/pages/LiveHealthInput.jsx#L371-L418)
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)
- [LiveHealthInput.jsx:468-529](file://backend/frontend/src/pages/LiveHealthInput.jsx#L468-L529)

### Data Transformation and Risk Analysis
- mlService.js transforms health record inputs into a 14-domain risk score with severity classification and recommendations.
- analyzer.py performs baseline modeling and deviation detection for vitals against patient-specific baselines.

```mermaid
flowchart TD
Input["Health Record Payload"] --> Transform["Normalize vitals, labs, lifestyle, wearable"]
Transform --> Domains["Compute 14 risk domains"]
Domains --> Score["Aggregate risk score and severity"]
Score --> Output["Risk factors, recommendations, confidence"]
Input --> Baseline["Baseline model (Python analyzer.py)"]
Baseline --> Deviation["Deviation detection"]
Deviation --> Output
```

**Diagram sources**
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)

**Section sources**
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)

### Alerts and Doctor Notifications
- On saving a health record, alertService evaluates risk and creates an alert with severity and action requirement.
- Socket.IO emits new_alert to the doctor’s dashboard for instant visibility.

```mermaid
sequenceDiagram
participant FE as "LiveHealthInput.jsx"
participant API as "Health Routes"
participant ML as "mlService.js"
participant AS as "alertService.js"
participant AL as "Alert Model"
participant WS as "Socket.IO Server"
FE->>API : "POST /api/health/records"
API->>ML : "analyzeHealthRecord()"
ML-->>API : "risk analysis"
API->>AS : "evaluateAndCreateAlert()"
AS->>AL : "create alert"
AS->>WS : "emit('new_alert')"
WS-->>FE : "doctor dashboard receives alert"
```

**Diagram sources**
- [LiveHealthInput.jsx:479-529](file://backend/frontend/src/pages/LiveHealthInput.jsx#L479-L529)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)
- [server.js:20-33](file://backend/server.js#L20-L33)

**Section sources**
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)

### Data Formats and Supported Metrics
- Ingest request body includes patientId, deviceId, deviceType, and a data object containing supported vitals and metrics.
- Supported fields include heartRate, oxygenSaturation, steps, sleepDuration, stressScore, skinTemp, bloodPressure, bloodSugar, caloriesBurned, activeMinutes, and temperature.

**Section sources**
- [WEARABLE_INTEGRATION.md:31-66](file://WEARABLE_INTEGRATION.md#L31-L66)
- [WearableData.js:19-31](file://backend/models/WearableData.js#L19-L31)
- [QUICKSTART_WEARABLE.md:270-289](file://QUICKSTART_WEARABLE.md#L270-L289)

### API Endpoints for Device Integration
- POST /api/wearable/ingest: Ingest wearable data (requires patient role).
- GET /api/wearable/latest/:patientId: Fetch latest wearable data (authorized to patient or doctor).
- GET /api/wearable/history/:patientId: Retrieve time-series data (authorized to patient or doctor).
- PUT /api/wearable/:wearableId: Update wearable record (authorized to patient or doctor).

**Section sources**
- [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [wearableController.js:75-185](file://backend/controllers/wearableController.js#L75-L185)

### Integration Guides for Popular Devices
- Android Health Connect: Read recent heart rate samples and POST to ingest endpoint.
- Apple HealthKit: Query heart rate from HealthKit and POST to ingest endpoint.
- Fitbit Cloud API: Receive webhook notifications, fetch latest activities, and relay to ingest endpoint.

**Section sources**
- [QUICKSTART_WEARABLE.md:24-200](file://QUICKSTART_WEARABLE.md#L24-L200)
- [WEARABLE_INTEGRATION.md:181-318](file://WEARABLE_INTEGRATION.md#L181-L318)

### Historical Data Import and Batch Processing
- Use GET /api/wearable/history/:patientId with hours and limit parameters to retrieve time-series data.
- For batch ingestion, loop over historical samples and POST to /api/wearable/ingest with appropriate timestamps.

**Section sources**
- [wearableController.js:139-185](file://backend/controllers/wearableController.js#L139-L185)
- [QUICKSTART_WEARABLE.md:130-199](file://QUICKSTART_WEARABLE.md#L130-L199)

### Data Quality Assurance and Anomaly Detection
- Error handling middleware standardizes error responses for validation, duplicates, and casting errors.
- Baseline modeling and deviation detection compare current vitals to patient-specific baselines.
- Risk engine flags critical values (e.g., hypoxemia, tachycardia, hypertensive crisis) and generates recommendations.

**Section sources**
- [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)
- [mlService.js:38-71](file://backend/services/mlService.js#L38-L71)

## Dependency Analysis
The wearable integration relies on Express routing, controller logic, Mongoose models, Socket.IO for real-time updates, and Redis for optional caching. Authorization middleware enforces roles for protected endpoints.

```mermaid
graph LR
R["wearableRoutes.js"] --> C["wearableController.js"]
C --> M["WearableData.js"]
C --> S["server.js (io)"]
S --> F["LiveHealthInput.jsx"]
F --> R
C --> L["mlService.js"]
L --> A["alertService.js"]
A --> T["Alert.js"]
S --> RD["redis.js"]
```

**Diagram sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [LiveHealthInput.jsx:1-709](file://backend/frontend/src/pages/LiveHealthInput.jsx#L1-L709)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [redis.js:1-39](file://backend/redis.js#L1-L39)

**Section sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [server.js:1-130](file://backend/server.js#L1-L130)

## Performance Considerations
- Ingest latency: ~50–100 ms; latest fetch: ~10–50 ms; Socket.IO broadcast: ~5–20 ms; frontend update: <100 ms with socket.
- Total device-to-doctor visibility under 300 ms.
- Recommendations:
  - Use Socket.IO for real-time updates to avoid polling overhead.
  - Enable Redis for caching frequent reads if needed.
  - Apply rate limiting (default 100 requests per 10 minutes) to prevent abuse.
  - Ensure MongoDB indexes on patient + timestamp for efficient time-series queries.

**Section sources**
- [QUICKSTART_WEARABLE.md:317-326](file://QUICKSTART_WEARABLE.md#L317-L326)
- [server.js:60-65](file://backend/server.js#L60-L65)
- [WearableData.js:36-44](file://backend/models/WearableData.js#L36-L44)

## Troubleshooting Guide
Common issues and resolutions:
- “No recent wearable data found”: Verify patientId correctness, confirm ingest success, and ensure data is within the 24-hour window.
- Socket.IO not receiving updates: Confirm client connection, check backend logs, and verify CORS configuration.
- High latency (>2 seconds): Check network latency, MongoDB responsiveness (/health), and consider Redis caching.
- Authorization failures: Ensure Bearer token validity and correct role assignment.
- Data not persisting: Inspect backend logs for ingestion errors and verify request format.

**Section sources**
- [WEARABLE_INTEGRATION.md:474-491](file://WEARABLE_INTEGRATION.md#L474-L491)
- [QUICKSTART_WEARABLE.md:293-302](file://QUICKSTART_WEARABLE.md#L293-L302)
- [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)

## Conclusion
The Cardio Sentinel wearable integration provides a robust, real-time pipeline for cardiovascular monitoring devices. With standardized ingestion, live streaming, comprehensive risk scoring, and automated alerts, it enables seamless device connectivity and actionable insights for both patients and doctors. The included guides and scripts simplify deployment and ongoing maintenance.

## Appendices

### End-to-End Test Script
The test suite validates the full integration flow: ingest, fetch latest, fetch history, and listen for real-time updates.

```mermaid
flowchart TD
T1["Ingest wearable data"] --> T2["Fetch latest data"]
T2 --> T3["Fetch history"]
T3 --> T4["Listen for Socket.IO 'wearable_update' (30s)"]
T1 --> Done["All tests completed"]
T2 --> Done
T3 --> Done
T4 --> Done
```

**Diagram sources**
- [testWearableIntegration.js:36-106](file://backend/scripts/testWearableIntegration.js#L36-L106)
- [testWearableIntegration.js:111-157](file://backend/scripts/testWearableIntegration.js#L111-L157)
- [testWearableIntegration.js:162-211](file://backend/scripts/testWearableIntegration.js#L162-L211)
- [testWearableIntegration.js:216-255](file://backend/scripts/testWearableIntegration.js#L216-L255)

**Section sources**
- [testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)