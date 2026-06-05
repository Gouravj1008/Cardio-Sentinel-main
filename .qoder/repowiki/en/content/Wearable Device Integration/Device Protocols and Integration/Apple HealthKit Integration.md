# Apple HealthKit Integration

<cite>
**Referenced Files in This Document**
- [WEARABLE_INTEGRATION.md](file://WEARABLE_INTEGRATION.md)
- [QUICKSTART_WEARABLE.md](file://QUICKSTART_WEARABLE.md)
- [ARCHITECTURE_VISUAL.md](file://ARCHITECTURE_VISUAL.md)
- [VISUAL_SUMMARY.md](file://VISUAL_SUMMARY.md)
- [backend/controllers/wearableController.js](file://backend/controllers/wearableController.js)
- [backend/routes/wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [backend/models/WearableData.js](file://backend/models/WearableData.js)
- [backend/server.js](file://backend/server.js)
- [backend/frontend/src/pages/LiveHealthInput.jsx](file://backend/frontend/src/pages/LiveHealthInput.jsx)
- [backend/scripts/testWearableIntegration.js](file://backend/scripts/testWearableIntegration.js)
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
This document explains how to integrate Apple HealthKit-enabled devices (notably Apple Watch) with Cardio Sentinel to stream real-time wearable health metrics. It covers the iOS Swift implementation for accessing HealthKit data streams, HealthKit authorization and permissions, data querying patterns, device registration using Apple Watch identifiers, and the data transformation pipeline from HealthKit samples to Cardio Sentinel’s ingest format. It also provides complete Swift code examples for configuring HKHealthStore, querying samples, and sending HTTP POST requests to the backend’s ingest endpoint.

## Project Structure
The integration spans three layers:
- Device Layer: Apple Watch (HealthKit) and other wearables
- Backend API Layer: Express server exposing ingest and retrieval endpoints
- Frontend Layer: Patient and doctor dashboards consuming real-time updates

```mermaid
graph TB
subgraph "Device Layer"
HW["Apple Watch<br/>HealthKit"]
end
subgraph "Backend API Layer"
API["Express Server"]
ROUTES["Wearable Routes"]
CTRL["Wearable Controller"]
MODEL["WearableData Model"]
DB["MongoDB"]
WS["Socket.IO Server"]
end
subgraph "Frontend Layer"
PAT["Patient App<br/>LiveHealthInput.jsx"]
DOC["Doctor Dashboard"]
end
HW --> API
API --> ROUTES
ROUTES --> CTRL
CTRL --> MODEL
MODEL --> DB
CTRL --> WS
PAT --> API
DOC --> WS
```

**Diagram sources**
- [backend/server.js:17-56](file://backend/server.js#L17-L56)
- [backend/routes/wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [backend/controllers/wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [backend/models/WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)
- [backend/frontend/src/pages/LiveHealthInput.jsx:421-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L464)

**Section sources**
- [WEARABLE_INTEGRATION.md:1-19](file://WEARABLE_INTEGRATION.md#L1-L19)
- [QUICKSTART_WEARABLE.md:1-26](file://QUICKSTART_WEARABLE.md#L1-L26)

## Core Components
- HealthKit iOS integration: Access heart rate, steps, and other metrics from Apple Watch
- Backend ingest endpoint: Validates JWT, persists data, and emits real-time updates
- Frontend real-time listeners: Update patient and doctor dashboards instantly
- Database model: Stores wearable metrics with indexing for fast queries

Key capabilities:
- Authorization flow: HealthKit permission prompt for read-only access
- Sample queries: Retrieve latest heart rate and other metrics
- HTTP POST to ingest endpoint: Transforms HealthKit samples into Cardio Sentinel’s ingest format
- Real-time broadcasting: Socket.IO emits wearable_update to all clients

**Section sources**
- [QUICKSTART_WEARABLE.md:64-126](file://QUICKSTART_WEARABLE.md#L64-L126)
- [backend/controllers/wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [backend/models/WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)
- [backend/frontend/src/pages/LiveHealthInput.jsx:421-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L464)

## Architecture Overview
The end-to-end flow from Apple Watch to the doctor’s dashboard:

```mermaid
sequenceDiagram
participant Watch as "Apple Watch"
participant iOS as "iOS App (HealthKit)"
participant API as "Backend API"
participant DB as "MongoDB"
participant WS as "Socket.IO"
participant Patient as "Patient App"
participant Doctor as "Doctor Dashboard"
Watch->>iOS : "HealthKit data (samples)"
iOS->>iOS : "Authorize and query samples"
iOS->>API : "POST /api/wearable/ingest (JWT)"
API->>DB : "Persist WearableData"
API->>WS : "emit 'wearable_update'"
WS-->>Patient : "Receive wearable_update"
WS-->>Doctor : "Receive wearable_update"
Patient->>API : "GET /api/wearable/latest/ : patientId (polling fallback)"
Doctor->>API : "GET /api/wearable/history/ : patientId"
```

**Diagram sources**
- [QUICKSTART_WEARABLE.md:64-126](file://QUICKSTART_WEARABLE.md#L64-L126)
- [backend/controllers/wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [backend/server.js:20-36](file://backend/server.js#L20-L36)
- [backend/frontend/src/pages/LiveHealthInput.jsx:421-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L464)

## Detailed Component Analysis

### HealthKit Authorization and Permission Flow
- HealthKit availability check
- Request read-only authorization for heart rate, step count, and body mass
- On success, execute a sample query to retrieve the latest heart rate
- Transform HKSample to ingest payload and send to backend

```mermaid
flowchart TD
Start(["App Launch"]) --> CheckHK["Check HealthKit Availability"]
CheckHK --> |Available| RequestAuth["Request Authorization (read-only)"]
CheckHK --> |Unavailable| Error["Exit with Not Available"]
RequestAuth --> AuthGranted{"Authorization Granted?"}
AuthGranted --> |No| Error
AuthGranted --> |Yes| QuerySamples["Execute HKSampleQuery (latest heart rate)"]
QuerySamples --> Transform["Transform HKSample to ingest payload"]
Transform --> PostIngest["POST /api/wearable/ingest (JWT)"]
PostIngest --> Done(["Success"])
```

**Diagram sources**
- [QUICKSTART_WEARABLE.md:72-125](file://QUICKSTART_WEARABLE.md#L72-L125)

**Section sources**
- [QUICKSTART_WEARABLE.md:64-126](file://QUICKSTART_WEARABLE.md#L64-L126)

### HKHealthStore Configuration and Sample Queries
- Configure HKHealthStore
- Define read types (heart rate, steps, body mass)
- Execute HKSampleQuery with descending sort by start date
- Convert HKSample quantity to target units and send to ingest endpoint

```mermaid
sequenceDiagram
participant App as "iOS App"
participant HK as "HKHealthStore"
participant API as "Backend API"
App->>HK : "requestAuthorization(readTypes)"
HK-->>App : "completion(success)"
App->>HK : "execute(HKSampleQuery)"
HK-->>App : "resultsHandler(samples)"
App->>App : "convert HKSample -> ingest payload"
App->>API : "POST /api/wearable/ingest (JWT)"
API-->>App : "201 Created"
```

**Diagram sources**
- [QUICKSTART_WEARABLE.md:72-125](file://QUICKSTART_WEARABLE.md#L72-L125)

**Section sources**
- [QUICKSTART_WEARABLE.md:64-126](file://QUICKSTART_WEARABLE.md#L64-L126)

### Data Transformation Pipeline to Ingest Format
- Extract heart rate from HKSample
- Build ingest payload with patientId, deviceId, deviceType, and data fields
- Send HTTP POST to backend ingest endpoint

```mermaid
flowchart TD
HKSample["HKSample (heart rate)"] --> Extract["Extract quantity and unit"]
Extract --> BuildPayload["Build ingest payload:<br/>patientId, deviceId, deviceType, data"]
BuildPayload --> HTTPPost["HTTP POST /api/wearable/ingest"]
HTTPPost --> Persist["Persist to WearableData"]
Persist --> Emit["Emit 'wearable_update' via Socket.IO"]
```

**Diagram sources**
- [QUICKSTART_WEARABLE.md:100-125](file://QUICKSTART_WEARABLE.md#L100-L125)
- [backend/controllers/wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)

**Section sources**
- [QUICKSTART_WEARABLE.md:64-126](file://QUICKSTART_WEARABLE.md#L64-L126)
- [backend/controllers/wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)

### Backend Ingest Endpoint and Real-Time Broadcasting
- Route: POST /api/wearable/ingest protected by JWT
- Validation: patientId and data presence
- Persistence: WearableData model with indexed fields
- Real-time: Emit wearable_update to all connected clients

```mermaid
sequenceDiagram
participant Client as "iOS App"
participant Route as "wearableRoutes.js"
participant Ctrl as "wearableController.js"
participant Model as "WearableData.js"
participant IO as "Socket.IO"
Client->>Route : "POST /api/wearable/ingest"
Route->>Ctrl : "ingestWearableData()"
Ctrl->>Ctrl : "validate and sanitize data"
Ctrl->>Model : "save WearableData"
Model-->>Ctrl : "saved document"
Ctrl->>IO : "emit 'wearable_update'"
Ctrl-->>Client : "201 Created response"
```

**Diagram sources**
- [backend/routes/wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)
- [backend/controllers/wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [backend/models/WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)
- [backend/server.js:20-36](file://backend/server.js#L20-L36)

**Section sources**
- [backend/routes/wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [backend/controllers/wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [backend/models/WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)

### Frontend Real-Time Updates and Polling Fallback
- Socket.IO listener for wearable_update events
- Immediate UI updates for heart rate, SpO2, stress, and skin temperature
- Fallback polling every 2 seconds to ensure data freshness

```mermaid
sequenceDiagram
participant WS as "Socket.IO"
participant FE as "LiveHealthInput.jsx"
participant API as "GET /api/wearable/latest/ : patientId"
WS-->>FE : "socket.on('wearable_update')"
FE->>FE : "update live vitals and form"
loop every 2s
FE->>API : "fetch latest data"
API-->>FE : "latest values"
FE->>FE : "update form"
end
```

**Diagram sources**
- [backend/frontend/src/pages/LiveHealthInput.jsx:421-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L464)
- [backend/frontend/src/pages/LiveHealthInput.jsx:373-419](file://backend/frontend/src/pages/LiveHealthInput.jsx#L373-L419)

**Section sources**
- [backend/frontend/src/pages/LiveHealthInput.jsx:421-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L464)
- [backend/frontend/src/pages/LiveHealthInput.jsx:373-419](file://backend/frontend/src/pages/LiveHealthInput.jsx#L373-L419)

### Device Registration Using Apple Watch Identifiers
- Use a stable device identifier such as “apple-watch” or “apple-watch-<UDID>”
- Include deviceType as “smartwatch”
- Ensure deviceType enumeration is respected by the backend model

**Section sources**
- [QUICKSTART_WEARABLE.md:107-113](file://QUICKSTART_WEARABLE.md#L107-L113)
- [backend/models/WearableData.js:10-14](file://backend/models/WearableData.js#L10-L14)

## Dependency Analysis
- iOS App depends on HealthKit framework and backend ingest endpoint
- Backend routes depend on controller logic and Socket.IO server
- Frontend depends on Socket.IO and REST endpoints
- Database model defines schema and indexes for efficient queries

```mermaid
graph LR
iOS["iOS App (HealthKit)"] --> API["/api/wearable/*"]
API --> CTRL["wearableController.js"]
CTRL --> MODEL["WearableData.js"]
MODEL --> DB["MongoDB"]
CTRL --> WS["Socket.IO"]
WS --> FE["LiveHealthInput.jsx"]
FE --> API
```

**Diagram sources**
- [backend/server.js:55-56](file://backend/server.js#L55-L56)
- [backend/routes/wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [backend/controllers/wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [backend/models/WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)
- [backend/frontend/src/pages/LiveHealthInput.jsx:421-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L464)

**Section sources**
- [backend/server.js:17-56](file://backend/server.js#L17-L56)
- [backend/routes/wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [backend/controllers/wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [backend/models/WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)
- [backend/frontend/src/pages/LiveHealthInput.jsx:421-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L464)

## Performance Considerations
- Real-time updates via Socket.IO reduce latency compared to polling
- Rate limiting prevents abuse; devices should send data every 30–60 seconds
- Backend uses CORS, Helmet, and rate limiting for security and stability
- Socket.IO namespaces can be added for production-scale deployments

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- No recent wearable data found: Verify patient ID, ingest endpoint, and 24-hour window
- Socket.IO not receiving updates: Confirm client connection and backend ingest
- High latency: Check network, MongoDB responsiveness, and consider Redis caching
- Authorization failures: Ensure valid JWT and correct patient assignment
- Missing health data: Confirm HealthKit permissions granted and samples exist

**Section sources**
- [WEARABLE_INTEGRATION.md:474-491](file://WEARABLE_INTEGRATION.md#L474-L491)
- [backend/scripts/testWearableIntegration.js:28-31](file://backend/scripts/testWearableIntegration.js#L28-L31)

## Conclusion
By integrating Apple HealthKit with Cardio Sentinel, you enable real-time wearable data streaming from Apple Watch to the backend and frontends. The solution combines HealthKit authorization, sample queries, and a robust ingest pipeline with Socket.IO real-time updates. The provided Swift code examples and backend endpoints offer a complete blueprint for production-ready integration.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### API Reference: Ingest and Retrieval Endpoints
- POST /api/wearable/ingest: Ingest wearable data (JWT required)
- GET /api/wearable/latest/:patientId: Fetch latest data (JWT required)
- GET /api/wearable/history/:patientId: Retrieve time-series data (JWT required)

**Section sources**
- [backend/routes/wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [backend/controllers/wearableController.js:155-268](file://backend/controllers/wearableController.js#L155-L268)

### Database Schema: WearableData
- Fields: patient, deviceId, deviceType, timestamp, data, synced, createdAt, updatedAt
- Indexed fields: patient + timestamp, patient + synced

**Section sources**
- [backend/models/WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)

### Example: Swift HealthKit Integration
- Configure HKHealthStore
- Request authorization for heart rate, steps, body mass
- Execute HKSampleQuery for latest heart rate
- Transform to ingest payload and POST to /api/wearable/ingest

**Section sources**
- [QUICKSTART_WEARABLE.md:64-126](file://QUICKSTART_WEARABLE.md#L64-L126)

### Visual Architecture
- End-to-end architecture diagram showing device, backend, database, and frontends

**Section sources**
- [ARCHITECTURE_VISUAL.md:1-83](file://ARCHITECTURE_VISUAL.md#L1-L83)
- [VISUAL_SUMMARY.md:1-107](file://VISUAL_SUMMARY.md#L1-L107)