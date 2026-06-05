# Event Handling

<cite>
**Referenced Files in This Document**
- [server.js](file://backend/server.js)
- [redis.js](file://backend/redis.js)
- [wearableController.js](file://backend/controllers/wearableController.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [healthController.js](file://backend/controllers/healthController.js)
- [alertService.js](file://backend/services/alertService.js)
- [Alert.js](file://backend/models/Alert.js)
- [HealthRecord.js](file://backend/models/HealthRecord.js)
- [LiveHealthInput.jsx](file://backend/frontend/src/pages/LiveHealthInput.jsx)
- [Dashboard.jsx](file://backend/frontend/src/pages/Dashboard.jsx)
- [AIAgentWidget.jsx](file://backend/frontend/src/components/AIAgentWidget.jsx)
- [api.js](file://backend/frontend/src/api/api.js)
- [ARCHITECTURE_VISUAL.md](file://ARCHITECTURE_VISUAL.md)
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
This document explains the event handling patterns in the real-time communication system. It covers server-side event emission strategies, client-side event listeners, bidirectional communication, telemetry updates, custom event types, message payload structures, and event-driven workflows for health data streaming, alert notifications, and user interactions. It also provides guidance on implementing custom events, filtering, selective subscriptions, ordering guarantees, duplicate detection, acknowledgments, and frontend consumption APIs.

## Project Structure
The real-time system spans:
- Backend server with Express and Socket.IO for event broadcasting
- Controllers and routes for wearable ingestion and health record management
- Services for alert evaluation and ML analysis
- Models for Alerts and Health Records
- Frontend React components that listen to Socket.IO events and consume REST APIs

```mermaid
graph TB
subgraph "Backend"
S["Express Server<br/>server.js"]
IO["Socket.IO Server<br/>server.js"]
WC["Wearable Controller<br/>wearableController.js"]
WR["Wearable Routes<br/>wearableRoutes.js"]
HC["Health Controller<br/>healthController.js"]
AS["Alert Service<br/>alertService.js"]
AM["Alert Model<br/>Alert.js"]
HM["HealthRecord Model<br/>HealthRecord.js"]
RS["Redis Client<br/>redis.js"]
end
subgraph "Frontend"
LH["LiveHealthInput.jsx"]
DB["Dashboard.jsx"]
AI["AIAgentWidget.jsx"]
AX["Axios API Client<br/>api.js"]
end
S --> IO
S --> WR
WR --> WC
WC --> IO
HC --> AS
AS --> AM
LH --> AX
DB --> AX
AI --> AX
AX --> S
IO --> LH
IO --> DB
IO --> AI
S --> RS
```

**Diagram sources**
- [server.js:1-130](file://backend/server.js#L1-L130)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [AIAgentWidget.jsx:169-231](file://backend/frontend/src/components/AIAgentWidget.jsx#L169-L231)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)

**Section sources**
- [server.js:1-130](file://backend/server.js#L1-L130)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [AIAgentWidget.jsx:169-231](file://backend/frontend/src/components/AIAgentWidget.jsx#L169-L231)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)

## Core Components
- Server and Socket.IO bootstrap: Initializes HTTP server, Socket.IO, CORS, rate limiting, and global error handling. Emits periodic telemetry updates and exposes REST routes.
- Wearable ingestion pipeline: Validates input, persists to MongoDB, emits a wearable update event to all clients, and responds with HTTP status.
- Alerting pipeline: On high-risk health records, evaluates risk and creates alerts stored in MongoDB.
- Frontend consumers: React components subscribe to Socket.IO events and REST endpoints to render live telemetry, wearable updates, and AI insights.

Key event types:
- telemetry_update: Periodic system telemetry broadcast
- wearable_update: Real-time wearable data broadcast to clients
- new_alert: Alert creation event (referenced in architecture visuals)

Payload structures:
- telemetry_update: time, riskIndex, anomalyRate
- wearable_update: patientId, wearableId, timestamp, data, deviceType
- alert: see Alert model fields

**Section sources**
- [server.js:20-48](file://backend/server.js#L20-L48)
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)
- [HealthRecord.js:18-84](file://backend/models/HealthRecord.js#L18-L84)

## Architecture Overview
The system integrates device-generated wearable data with real-time dashboards and alerts:
- Devices POST to /api/wearable/ingest with Bearer token
- Backend validates, persists, and emits a wearable_update event
- Clients (patient and doctor) receive updates via Socket.IO listeners
- Saving a health record triggers AI analysis and optional alert creation
- Alerts are persisted and can be consumed by doctor dashboards

```mermaid
sequenceDiagram
participant Dev as "Device"
participant API as "Express Server"
participant WC as "Wearable Controller"
participant DB as "MongoDB"
participant IO as "Socket.IO"
participant FE as "Frontend"
Dev->>API : "POST /api/wearable/ingest"<br/>Authorization : Bearer
API->>WC : "ingestWearableData()"
WC->>DB : "Save WearableData"
WC->>IO : "emit('wearable_update', payload)"
IO-->>FE : "socket.on('wearable_update')"
API-->>Dev : "201 Created"
```

**Diagram sources**
- [ARCHITECTURE_VISUAL.md:129-171](file://ARCHITECTURE_VISUAL.md#L129-L171)
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [server.js:67-76](file://backend/server.js#L67-L76)

**Section sources**
- [ARCHITECTURE_VISUAL.md:1-198](file://ARCHITECTURE_VISUAL.md#L1-L198)
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [server.js:67-76](file://backend/server.js#L67-L76)

## Detailed Component Analysis

### Server-Side Event Emission (Telemetry and Wearables)
- Telemetry stream: A periodic timer emits telemetry_update events with time, riskIndex, and anomalyRate.
- Wearable ingestion: After persisting wearable data, emits wearable_update to all clients with patient context and device metadata.
- Global io instance: Exposed on app.io for controllers to emit events.

```mermaid
sequenceDiagram
participant Timer as "Interval Timer"
participant IO as "Socket.IO"
participant FE as "Frontend Listeners"
Timer->>IO : "emit('telemetry_update', point)"
IO-->>FE : "socket.on('telemetry_update')"
```

**Diagram sources**
- [server.js:35-48](file://backend/server.js#L35-L48)

**Section sources**
- [server.js:20-48](file://backend/server.js#L20-L48)

### Wearable Data Ingestion and Broadcasting
- Route protection: ingestWearableData requires authentication and patient role.
- Validation: checks presence of patientId and expected data fields.
- Persistence: saves WearableData to MongoDB.
- Event emission: broadcasts wearable_update to all clients.
- Response: returns HTTP 201 with saved document.

```mermaid
flowchart TD
Start(["ingestWearableData"]) --> Validate["Validate input<br/>patientId + data"]
Validate --> |Invalid| Return400["Return 400 Bad Request"]
Validate --> |Valid| Persist["Persist WearableData"]
Persist --> Emit["Emit 'wearable_update' via io.emit"]
Emit --> Respond["Return 201 Created"]
Return400 --> End(["Exit"])
Respond --> End
```

**Diagram sources**
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)

**Section sources**
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)

### Alerting Pipeline and Notification
- Health record creation triggers AI analysis and baseline updates.
- If risk threshold is met, alertService evaluates and persists an Alert.
- Alerts include severity, category, title, message, and metadata.

```mermaid
sequenceDiagram
participant HC as "Health Controller"
participant ML as "ML Service"
participant AS as "Alert Service"
participant DB as "MongoDB"
participant IO as "Socket.IO"
HC->>ML : "analyzeHealthRecord(...)"
ML-->>HC : "aiAnalysis"
HC->>AS : "evaluateAndCreateAlert(...)"
AS->>DB : "Create Alert"
AS-->>IO : "Emit 'new_alert' (visuals reference)"
```

**Diagram sources**
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)
- [ARCHITECTURE_VISUAL.md:187-191](file://ARCHITECTURE_VISUAL.md#L187-L191)

**Section sources**
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)

### Frontend Consumers and Event Listeners
- LiveHealthInput: Subscribes to wearable_update to keep live vitals synchronized; also polls latest wearable data.
- Dashboard: Subscribes to telemetry_update to render system telemetry.
- AIAgentWidget: Fetches health records to contextualize AI responses.

```mermaid
sequenceDiagram
participant IO as "Socket.IO"
participant LH as "LiveHealthInput.jsx"
participant DB as "Dashboard.jsx"
participant AI as "AIAgentWidget.jsx"
IO-->>LH : "socket.on('wearable_update', cb)"
IO-->>DB : "socket.on('telemetry_update', cb)"
AI->>API : "GET /api/health/records"
AI-->>AI : "Render contextual AI answers"
```

**Diagram sources**
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [AIAgentWidget.jsx:169-231](file://backend/frontend/src/components/AIAgentWidget.jsx#L169-L231)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)

**Section sources**
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [AIAgentWidget.jsx:169-231](file://backend/frontend/src/components/AIAgentWidget.jsx#L169-L231)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)

### Data Models for Events and Payloads
- Alert model: patient, doctor, type, category, title, message, isRead, createdAt, metadata.
- HealthRecord model: vitals, labResults, wearable, lifestyle, riskScore, aiAnalysis.

```mermaid
erDiagram
ALERT {
enum type
enum category
string title
string message
boolean isRead
date createdAt
object metadata
}
HEALTH_RECORD {
number riskScore
object aiAnalysis
object vitals
object labResults
object wearable
object lifestyle
}
USER ||--o{ ALERT : "patient/doctor"
USER ||--o{ HEALTH_RECORD : "patient/doctor"
```

**Diagram sources**
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)
- [HealthRecord.js:18-84](file://backend/models/HealthRecord.js#L18-L84)

**Section sources**
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)

## Dependency Analysis
- Controllers depend on models and services; routes depend on controllers and middleware.
- Server exposes io via app.io for controllers to emit events.
- Frontend depends on Axios for REST calls and socket.io-client for real-time events.

```mermaid
graph LR
WR["wearableRoutes.js"] --> WC["wearableController.js"]
HC["healthController.js"] --> AS["alertService.js"]
WC --> IO["server.js (io)"]
LH["LiveHealthInput.jsx"] --> AX["api.js"]
DB["Dashboard.jsx"] --> AX
AI["AIAgentWidget.jsx"] --> AX
AX --> S["server.js"]
```

**Diagram sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [server.js:67-68](file://backend/server.js#L67-L68)
- [LiveHealthInput.jsx:3-4](file://backend/frontend/src/pages/LiveHealthInput.jsx#L3-L4)
- [Dashboard.jsx:1-6](file://backend/frontend/src/pages/Dashboard.jsx#L1-L6)
- [AIAgentWidget.jsx:1-6](file://backend/frontend/src/components/AIAgentWidget.jsx#L1-L6)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)

**Section sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [server.js:67-68](file://backend/server.js#L67-L68)
- [LiveHealthInput.jsx:3-4](file://backend/frontend/src/pages/LiveHealthInput.jsx#L3-L4)
- [Dashboard.jsx:1-6](file://backend/frontend/src/pages/Dashboard.jsx#L1-L6)
- [AIAgentWidget.jsx:1-6](file://backend/frontend/src/components/AIAgentWidget.jsx#L1-L6)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)

## Performance Considerations
- Event frequency: Telemetry emitted every 3 seconds; adjust interval based on client rendering needs and bandwidth.
- Payload size: Keep wearable_update minimal to reduce bandwidth and parsing overhead.
- Client buffering: Frontends maintain bounded buffers (e.g., last N telemetry points) to avoid memory growth.
- Reconnection: Frontend sockets enable automatic reconnection with backoff to handle transient network issues.
- Redis: Optional caching layer for health checks; failures are handled gracefully without blocking.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Socket.IO connection errors: Verify CORS configuration and origin settings; ensure frontend connects to the correct backend URL.
- Missing bearer token: Ensure Authorization header is attached to requests; frontend interceptor adds token automatically.
- Unauthorized access: Confirm route protections and user roles for wearable ingestion and record retrieval.
- Unhandled rejections: Server logs and exits in production on unhandled rejections; inspect logs for stack traces.
- Redis connectivity: If unavailable, system continues without cache; monitor logs for connection failures.

**Section sources**
- [server.js:20-26](file://backend/server.js#L20-L26)
- [api.js:7-13](file://backend/frontend/src/api/api.js#L7-L13)
- [server.js:121-129](file://backend/server.js#L121-L129)
- [redis.js:21-33](file://backend/redis.js#L21-L33)

## Conclusion
The system employs a clean separation of concerns: REST endpoints for request-response and Socket.IO for real-time updates. Wearable ingestion triggers immediate UI updates, while health record creation integrates AI analysis and optional alerting. Frontends subscribe to events and REST endpoints to deliver responsive, event-driven experiences. The architecture supports scalability through decoupled event emission and flexible client subscriptions.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Event Types and Payloads
- telemetry_update
  - Fields: time, riskIndex, anomalyRate
  - Emitted by: periodic timer in server
  - Consumed by: Dashboard.jsx

- wearable_update
  - Fields: patientId, wearableId, timestamp, data, deviceType
  - Emitted by: wearableController after persistence
  - Consumed by: LiveHealthInput.jsx

- new_alert (referenced)
  - Emitted when risk thresholds are exceeded
  - Consumed by: Doctor dashboards and UIs

**Section sources**
- [server.js:35-48](file://backend/server.js#L35-L48)
- [wearableController.js:44-55](file://backend/controllers/wearableController.js#L44-L55)
- [ARCHITECTURE_VISUAL.md:178-191](file://ARCHITECTURE_VISUAL.md#L178-L191)

### Implementing Custom Events
- Define a new event name and payload shape.
- Emit from server or controller using io.emit(event, payload).
- Add a corresponding socket.on(...) listener in the frontend component.
- Ensure payload normalization and validation on both ends.

**Section sources**
- [server.js:20-33](file://backend/server.js#L20-L33)
- [LiveHealthInput.jsx:435-451](file://backend/frontend/src/pages/LiveHealthInput.jsx#L435-L451)
- [Dashboard.jsx:50-59](file://backend/frontend/src/pages/Dashboard.jsx#L50-L59)

### Event Ordering Guarantees and Duplicate Detection
- Ordering: Socket.IO delivers events in-order per connection; no cross-client ordering is guaranteed.
- Duplicates: Implement idempotency keys or sequence numbers at the application level if strict ordering/deduplication is required.
- Acknowledgment: Socket.IO supports ack callbacks for request-response semantics; use where needed for critical confirmations.

[No sources needed since this section provides general guidance]

### Message Acknowledgment Patterns
- Use Socket.IO ack callbacks for critical events requiring confirmation.
- Example pattern: emit with callback, handle in listener, send ack with status.

[No sources needed since this section provides general guidance]

### Selective Subscription and Role-Based Filtering
- Route-level authorization ensures only authorized users access sensitive endpoints.
- Frontend components can filter received events by patientId or role-specific contexts.
- Consider rooms or namespaces for targeted broadcasting if scaling to many patients.

**Section sources**
- [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [LiveHealthInput.jsx:371-398](file://backend/frontend/src/pages/LiveHealthInput.jsx#L371-L398)