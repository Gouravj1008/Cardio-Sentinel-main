# Real-time Data Retrieval Endpoint

<cite>
**Referenced Files in This Document**
- [wearableController.js](file://backend/controllers/wearableController.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [WearableData.js](file://backend/models/WearableData.js)
- [auth.js](file://backend/middleware/auth.js)
- [server.js](file://backend/server.js)
- [api.js](file://backend/frontend/src/api/api.js)
- [LiveHealthInput.jsx](file://backend/frontend/src/pages/LiveHealthInput.jsx)
- [redis.js](file://backend/redis.js)
- [database.js](file://backend/config/database.js)
- [WEARABLE_INTEGRATION.md](file://WEARABLE_INTEGRATION.md)
- [errorHandler.js](file://backend/middleware/errorHandler.js)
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
This document provides comprehensive API documentation for the real-time data retrieval endpoint GET /api/wearable/latest/:patientId. It covers the patient ID parameter requirements, authentication flow, response format for the latest wearable metrics, WebSocket integration for live streaming, polling alternatives, data refresh intervals, caching mechanisms, latency considerations, and error handling. It also includes response schemas for current vital signs, ECG readings, and status indicators, along with client-side implementation examples for real-time monitoring applications.

## Project Structure
The real-time wearable data pipeline spans backend controllers, routes, models, middleware, and frontend components. The backend exposes REST endpoints and manages WebSocket connections for live updates. The frontend polls the REST endpoint and listens to WebSocket events for zero-latency updates.

```mermaid
graph TB
subgraph "Frontend"
LH["LiveHealthInput.jsx"]
AX["api.js (Axios)"]
end
subgraph "Backend"
SRV["server.js (HTTP + Socket.IO)"]
RT["wearableRoutes.js"]
CTRL["wearableController.js"]
AUTH["auth.js (JWT middleware)"]
MODEL["WearableData.js (Mongoose)"]
REDIS["redis.js"]
DB["database.js (MongoDB)"]
end
LH --> AX
AX --> SRV
SRV --> RT
RT --> CTRL
CTRL --> AUTH
CTRL --> MODEL
SRV --> REDIS
SRV --> DB
```

**Diagram sources**
- [server.js:1-118](file://backend/server.js#L1-L118)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-305](file://backend/controllers/wearableController.js#L1-L305)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [database.js:1-24](file://backend/config/database.js#L1-L24)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)
- [LiveHealthInput.jsx:1-734](file://backend/frontend/src/pages/LiveHealthInput.jsx#L1-L734)

**Section sources**
- [server.js:1-118](file://backend/server.js#L1-L118)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:155-216](file://backend/controllers/wearableController.js#L155-L216)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [database.js:1-24](file://backend/config/database.js#L1-L24)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)
- [LiveHealthInput.jsx:373-420](file://backend/frontend/src/pages/LiveHealthInput.jsx#L373-L420)

## Core Components
- REST endpoint: GET /api/wearable/latest/:patientId retrieves the most recent wearable data for a given patient.
- Authorization: Requires a valid Bearer token and permission checks (patient or doctor).
- Data model: WearableData stores patient metrics with structured fields for heart rate, oxygen saturation, steps, sleep, blood pressure, stress, and skin temperature.
- WebSocket: Real-time updates are broadcast via Socket.IO when new wearable data is ingested.
- Frontend integration: The patient app polls the REST endpoint and listens to WebSocket events for live updates.

**Section sources**
- [wearableController.js:155-216](file://backend/controllers/wearableController.js#L155-L216)
- [wearableRoutes.js:16-17](file://backend/routes/wearableRoutes.js#L16-L17)
- [WearableData.js:19-37](file://backend/models/WearableData.js#L19-L37)
- [server.js:20-36](file://backend/server.js#L20-L36)
- [LiveHealthInput.jsx:421-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L464)

## Architecture Overview
The system integrates REST and WebSocket for real-time wearable monitoring:
- REST: Clients call GET /api/wearable/latest/:patientId to fetch the latest synchronized data.
- WebSocket: When wearable data is ingested, the backend emits wearable_update events to all connected clients.
- Frontend: The patient app toggles between live mode (WebSocket) and manual mode (REST polling), updating displays instantly upon receiving events.

```mermaid
sequenceDiagram
participant Client as "Patient App"
participant API as "REST : GET /api/wearable/latest/ : patientId"
participant WS as "Socket.IO Server"
participant Ctrl as "wearableController"
participant Model as "WearableData Model"
Client->>API : Poll every 2 seconds
API->>Ctrl : getLatestWearableData(patientId)
Ctrl->>Model : Find latest synced record (last 24h)
Model-->>Ctrl : Latest record
Ctrl-->>API : JSON response
API-->>Client : Latest metrics
Note over Client,WS : Optional WebSocket live mode
Client->>WS : Connect and listen for 'wearable_update'
Ctrl-->>WS : Emit 'wearable_update' on ingest
WS-->>Client : Real-time update with latest metrics
```

**Diagram sources**
- [wearableController.js:155-216](file://backend/controllers/wearableController.js#L155-L216)
- [server.js:20-36](file://backend/server.js#L20-L36)
- [LiveHealthInput.jsx:421-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L464)

## Detailed Component Analysis

### REST Endpoint: GET /api/wearable/latest/:patientId
- Purpose: Retrieve the most recent wearable data for a specified patient.
- Path parameter:
  - patientId: ObjectId string identifying the patient. Authorization logic permits access if the requester is the patient or a doctor.
- Authentication:
  - Bearer token required. Verified by JWT middleware; missing or invalid tokens return unauthorized.
- Authorization:
  - Access is granted if the requester’s user ID matches the patientId or if the requester has the doctor role.
- Query behavior:
  - Finds the latest record where synced is true and timestamp is within the last 24 hours.
  - Sorts by timestamp descending and limits to one result.
- Response format:
  - Success: JSON with success flag and data object containing id, timestamp, deviceType, and selected metrics.
  - Errors: 403 for insufficient permissions, 404 if no recent data exists, 500 for internal server errors.

Response schema (selected fields):
- id: string (ObjectId)
- timestamp: datetime
- deviceType: string
- heartRate: number | null
- steps: number | null
- oxygenSaturation: number | null
- sleepDuration: number | null
- bloodPressure: object | null
  - systolic: number | null
  - diastolic: number | null
- bloodSugar: number | null
- caloriesBurned: number | null
- stressScore: number | null
- skinTemp: number | null

Notes:
- ECG readings are not included in the latest endpoint response; they are part of the broader wearable ingestion payload but not returned by this endpoint.
- Status indicators (e.g., riskIndex, anomalyRate) are computed from real-time data and broadcast via telemetry events, not returned by this endpoint.

**Section sources**
- [wearableController.js:155-216](file://backend/controllers/wearableController.js#L155-L216)
- [wearableRoutes.js:16-17](file://backend/routes/wearableRoutes.js#L16-L17)
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)

### WebSocket Integration for Live Streaming
- Emission:
  - On successful ingestion, the backend emits wearable_update to all connected clients with the latest data payload.
- Client listening:
  - The frontend connects to the Socket.IO server and listens for wearable_update events, updating live displays immediately.
- Telemetry events:
  - The backend also emits telemetry_update with riskIndex and anomalyRate derived from the latest data.

```mermaid
sequenceDiagram
participant Device as "Wearable Device"
participant API as "POST /api/wearable/ingest"
participant Ctrl as "wearableController"
participant WS as "Socket.IO Server"
participant Clients as "Connected Clients"
Device->>API : Ingest data payload
API->>Ctrl : ingestWearableData()
Ctrl->>Ctrl : Save to WearableData
Ctrl->>WS : io.emit('wearable_update', payload)
WS-->>Clients : wearable_update event
Ctrl->>WS : io.emit('telemetry_update', metrics)
WS-->>Clients : telemetry_update event
```

**Diagram sources**
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [server.js:20-36](file://backend/server.js#L20-L36)

**Section sources**
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [server.js:20-36](file://backend/server.js#L20-L36)
- [LiveHealthInput.jsx:421-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L464)

### Polling Alternatives and Refresh Intervals
- Frontend polling:
  - In "Wearable Live" mode, the patient app polls GET /api/wearable/latest/:patientId every 2 seconds.
  - Polling is used as a fallback when WebSocket updates are not available or during manual mode.
- WebSocket updates:
  - Immediate updates are delivered via wearable_update events upon ingestion, eliminating the need for frequent polling.

**Section sources**
- [LiveHealthInput.jsx:406-419](file://backend/frontend/src/pages/LiveHealthInput.jsx#L406-L419)
- [WEARABLE_INTEGRATION.md:81-96](file://WEARABLE_INTEGRATION.md#L81-L96)

### Data Refresh Intervals and Retention Window
- Latest data window:
  - The controller queries records within the last 24 hours and returns the most recent synced record.
- Ingestion cadence:
  - Devices typically send data every 30–60 seconds; backend rate limiting supports high-frequency ingestion.

**Section sources**
- [wearableController.js:173-182](file://backend/controllers/wearableController.js#L173-L182)
- [WEARABLE_INTEGRATION.md:444-447](file://WEARABLE_INTEGRATION.md#L444-L447)

### Caching Mechanisms and Latency Considerations
- Redis:
  - Redis client initialization and connection are present; however, caching for the latest wearable endpoint is not currently implemented in the referenced code.
- MongoDB:
  - The WearableData model includes time-series optimization and compound indexes on patient and timestamp for efficient queries.
- Latency:
  - WebSocket provides near-zero-latency updates.
  - REST polling introduces ~2-second intervals; latency depends on network conditions and server responsiveness.

**Section sources**
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [WearableData.js:38-46](file://backend/models/WearableData.js#L38-L46)
- [WEARABLE_INTEGRATION.md:486-489](file://WEARABLE_INTEGRATION.md#L486-L489)

### Response Schemas
- Current vital signs:
  - heartRate: number | null
  - oxygenSaturation: number | null
  - bloodPressure: { systolic: number | null, diastolic: number | null } | null
- Activity and sleep:
  - steps: number | null
  - sleepDuration: number | null
  - caloriesBurned: number | null
- Stress and thermal:
  - stressScore: number | null
  - skinTemp: number | null
- Metadata:
  - id: string
  - timestamp: datetime
  - deviceType: string

ECG readings:
- Not returned by GET /api/wearable/latest/:patientId. ECG data is part of the ingestion payload but not exposed by this endpoint.

**Section sources**
- [wearableController.js:191-207](file://backend/controllers/wearableController.js#L191-L207)
- [WearableData.js:19-37](file://backend/models/WearableData.js#L19-L37)

### Client-Side Implementation Examples
- Axios configuration:
  - The frontend API module attaches the Bearer token to all requests.
- Live mode:
  - Connects to Socket.IO, listens for wearable_update, and updates live displays.
  - Periodically polls GET /api/wearable/latest/:patientId every 2 seconds as a fallback.
- Manual mode:
  - Disables live updates and relies solely on polling.

```mermaid
flowchart TD
Start(["App Start"]) --> CheckMode["Check isLive mode"]
CheckMode --> |Live| ConnectWS["Connect to Socket.IO"]
CheckMode --> |Manual| PollREST["Poll GET /latest/:patientId every 2s"]
ConnectWS --> ListenWS["Listen for 'wearable_update'"]
ListenWS --> UpdateLive["Update live metrics"]
PollREST --> FetchAPI["Call GET /latest/:patientId"]
FetchAPI --> UpdateForm["Update form with latest data"]
UpdateLive --> Render["Render UI"]
UpdateForm --> Render
Render --> End(["Idle"])
```

**Diagram sources**
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)
- [LiveHealthInput.jsx:421-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L464)
- [LiveHealthInput.jsx:406-419](file://backend/frontend/src/pages/LiveHealthInput.jsx#L406-L419)

**Section sources**
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)
- [LiveHealthInput.jsx:373-420](file://backend/frontend/src/pages/LiveHealthInput.jsx#L373-L420)
- [LiveHealthInput.jsx:421-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L464)

### Error Handling
- Authentication:
  - Missing or invalid Bearer token returns unauthorized.
- Authorization:
  - Non-matching patient or insufficient role returns forbidden.
- Data availability:
  - No recent synced data within the 24-hour window returns not found.
- Server errors:
  - General internal server errors are handled centrally.

**Section sources**
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [wearableController.js:163-171](file://backend/controllers/wearableController.js#L163-L171)
- [wearableController.js:184-189](file://backend/controllers/wearableController.js#L184-L189)
- [errorHandler.js:1-32](file://backend/middleware/errorHandler.js#L1-L32)

## Dependency Analysis
The endpoint depends on routing, middleware, controller logic, and the data model. WebSocket updates depend on the server’s Socket.IO configuration and controller emission logic.

```mermaid
graph LR
Route["wearableRoutes.js"] --> Ctrl["wearableController.js"]
Ctrl --> Auth["auth.js"]
Ctrl --> Model["WearableData.js"]
Server["server.js"] --> WS["Socket.IO"]
WS --> Clients["Frontend Clients"]
Ctrl --> Server
```

**Diagram sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-305](file://backend/controllers/wearableController.js#L1-L305)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)
- [server.js:1-118](file://backend/server.js#L1-L118)

**Section sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-305](file://backend/controllers/wearableController.js#L1-L305)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)
- [server.js:1-118](file://backend/server.js#L1-L118)

## Performance Considerations
- Database optimization:
  - Time-series optimization and indexes on patient and timestamp improve query performance for recent data retrieval.
- Rate limiting:
  - Express rate limiter prevents abuse and supports high-frequency device ingestion.
- Caching:
  - Redis client is available; consider caching the latest wearable data per patient to reduce database load under high concurrency.
- Network:
  - WebSocket minimizes latency compared to REST polling; ensure low-latency network paths and monitor server health.

**Section sources**
- [WearableData.js:38-46](file://backend/models/WearableData.js#L38-L46)
- [server.js:48-53](file://backend/server.js#L48-L53)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [design.md:658-683](file://design.md#L658-L683)

## Troubleshooting Guide
- "No recent wearable data found":
  - Verify the patientId is correct and data was ingested within the last 24 hours.
- "Not authorized to access this patient's wearable data":
  - Ensure the requester is either the patient or has the doctor role and a valid Bearer token.
- "Not authorized to access this route / Invalid token":
  - Confirm the Bearer token exists and is valid; check token expiration and signing secret.
- WebSocket not receiving updates:
  - Confirm the client is connected and listening for wearable_update; verify that ingestion is occurring and logs show emissions.
- High latency:
  - Check network latency, server health endpoint, and consider Redis caching for the latest data.

**Section sources**
- [wearableController.js:173-189](file://backend/controllers/wearableController.js#L173-L189)
- [auth.js:5-28](file://backend/middleware/auth.js#L5-L28)
- [WEARABLE_INTEGRATION.md:474-489](file://WEARABLE_INTEGRATION.md#L474-L489)

## Conclusion
GET /api/wearable/latest/:patientId provides a reliable REST interface for retrieving the latest synchronized wearable metrics, complemented by real-time WebSocket updates for immediate display. The system’s design balances low-latency streaming with robust fallback polling, while authorization and rate limiting ensure secure and scalable operation. Future enhancements could include Redis caching for the latest data and expanded ECG support in dedicated endpoints.

## Appendices

### API Definition Summary
- Endpoint: GET /api/wearable/latest/:patientId
- Authentication: Bearer token required
- Authorization: Patient or doctor role
- Response: Latest wearable metrics within the last 24 hours
- Errors: 401 (invalid/expired token), 403 (insufficient permissions), 404 (no recent data), 500 (server error)

**Section sources**
- [wearableRoutes.js:16-17](file://backend/routes/wearableRoutes.js#L16-L17)
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [wearableController.js:155-216](file://backend/controllers/wearableController.js#L155-L216)