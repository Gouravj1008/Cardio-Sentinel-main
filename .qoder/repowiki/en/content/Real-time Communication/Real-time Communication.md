# Real-time Communication

<cite>
**Referenced Files in This Document**
- [server.js](file://backend/server.js)
- [redis.js](file://backend/redis.js)
- [Dashboard.jsx](file://backend/frontend/src/pages/Dashboard.jsx)
- [LiveHealthInput.jsx](file://backend/frontend/src/pages/LiveHealthInput.jsx)
- [api.js](file://backend/frontend/src/api/api.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [wearableController.js](file://backend/controllers/wearableController.js)
- [WearableData.js](file://backend/models/WearableData.js)
- [healthRoutes.js](file://backend/routes/healthRoutes.js)
- [healthController.js](file://backend/controllers/healthController.js)
- [alertService.js](file://backend/services/alertService.js)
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

## Introduction
This document explains the real-time communication infrastructure powering live health data streaming, instant notifications, and interactive dashboards. It covers the WebSocket implementation using Socket.IO for bi-directional event-driven communication, server-side event handling, client-side connection management, and message broadcasting patterns. It also documents Redis integration for pub/sub messaging, session management, and real-time data caching, along with frontend API integration for real-time data consumption, event listeners, and state synchronization. Scalability considerations, load balancing strategies, connection pooling, and troubleshooting guidance are included for high-concurrency scenarios.

## Project Structure
The real-time system spans the backend server, routes, controllers, models, and the React frontend:
- Backend server initializes Express, HTTP server, and Socket.IO.
- Routes expose ingestion and retrieval endpoints for wearable data.
- Controllers persist wearable data and emit Socket.IO events.
- Frontend pages subscribe to Socket.IO channels and render live telemetry.
- Redis is initialized for optional caching and pub/sub.

```mermaid
graph TB
subgraph "Backend"
S["Express Server<br/>HTTP + Socket.IO"]
R1["Routes: /api/wearable/*"]
C1["Controller: ingestWearableData"]
M1["Model: WearableData"]
DB["MongoDB"]
REDIS["Redis Client"]
end
subgraph "Frontend"
D["Dashboard.jsx<br/>Live Telemetry"]
LHI["LiveHealthInput.jsx<br/>Wearable Stream"]
AX["api.js<br/>Axios Config"]
end
S --> R1
R1 --> C1
C1 --> M1
M1 --> DB
S --> REDIS
C1 --> S
S -- "emit 'wearable_update'" --> D
S -- "emit 'wearable_update'" --> LHI
AX --> S
```

**Diagram sources**
- [server.js:17-33](file://backend/server.js#L17-L33)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)

**Section sources**
- [server.js:17-33](file://backend/server.js#L17-L33)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)

## Core Components
- Socket.IO server and event emission:
  - The server creates a Socket.IO instance and emits periodic telemetry updates.
  - On successful wearable ingestion, the controller emits a wearable update event to all clients.
- Client-side connection management:
  - Dashboard subscribes to a global telemetry channel.
  - LiveHealthInput subscribes to a wearable channel and updates form state reactively.
- Redis integration:
  - Redis client is created and health-checked during startup; errors are handled gracefully.
- API layer:
  - Axios instance injects auth tokens and targets the backend API base URL.

**Section sources**
- [server.js:21-48](file://backend/server.js#L21-L48)
- [wearableController.js:44-55](file://backend/controllers/wearableController.js#L44-L55)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)
- [redis.js:5-34](file://backend/redis.js#L5-L34)
- [api.js:3-13](file://backend/frontend/src/api/api.js#L3-L13)

## Architecture Overview
The real-time pipeline connects wearable devices to the backend, persists data, emits events, and streams updates to connected clients.

```mermaid
sequenceDiagram
participant Device as "Wearable Device"
participant API as "Express Route (/api/wearable/ingest)"
participant Ctrl as "Wearable Controller"
participant Model as "WearableData Model"
participant Srv as "Socket.IO Server"
participant Dash as "Dashboard.jsx"
participant LHI as "LiveHealthInput.jsx"
Device->>API : "POST /api/wearable/ingest"
API->>Ctrl : "ingestWearableData()"
Ctrl->>Model : "Save wearable data"
Model-->>Ctrl : "Persisted document"
Ctrl->>Srv : "emit('wearable_update', payload)"
Srv-->>Dash : "on('wearable_update')"
Srv-->>LHI : "on('wearable_update')"
Dash->>Dash : "Update chart state"
LHI->>LHI : "Update form fields"
```

**Diagram sources**
- [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)

## Detailed Component Analysis

### Server-Side Event Handling and Broadcasting
- Socket.IO initialization:
  - The server constructs a Socket.IO server with CORS enabled.
  - A lightweight mock telemetry stream emits periodic updates to all clients.
- Event emission on ingest:
  - After persisting wearable data, the controller retrieves the Socket.IO instance from the Express app and emits a structured payload to all connected clients.

```mermaid
sequenceDiagram
participant Ctrl as "Wearable Controller"
participant Srv as "Socket.IO Server"
participant Clients as "Connected Clients"
Ctrl->>Srv : "io.emit('wearable_update', payload)"
Srv-->>Clients : "Deliver event to all sockets"
```

**Diagram sources**
- [server.js:21-33](file://backend/server.js#L21-L33)
- [server.js:44-48](file://backend/server.js#L44-L48)
- [wearableController.js:44-55](file://backend/controllers/wearableController.js#L44-L55)

**Section sources**
- [server.js:21-48](file://backend/server.js#L21-L48)
- [wearableController.js:44-55](file://backend/controllers/wearableController.js#L44-L55)

### Client-Side Connection Management and State Synchronization
- Dashboard:
  - Establishes a Socket.IO connection and listens for telemetry updates.
  - Maintains a rolling buffer of recent telemetry points and updates charts.
- LiveHealthInput:
  - Establishes a Socket.IO connection with reconnection options.
  - Listens for wearable updates and synchronizes form fields and live metrics.
  - Falls back to simulated drift when no real-time data arrives.

```mermaid
sequenceDiagram
participant UI as "LiveHealthInput.jsx"
participant Socket as "Socket.IO Client"
participant Srv as "Socket.IO Server"
UI->>Socket : "io(VITE_API_BASE_URL or localhost : 5000)"
Socket-->>UI : "connect"
Srv-->>Socket : "emit('wearable_update', payload)"
Socket->>UI : "on('wearable_update')"
UI->>UI : "merge payload into form state"
UI->>UI : "update live metrics"
UI->>Socket : "disconnect on cleanup"
```

**Diagram sources**
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)

**Section sources**
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)

### Redis Integration for Pub/Sub Messaging and Caching
- Redis client creation:
  - The client is configured with host/port from environment variables and a short connect timeout.
  - Reconnection strategy is disabled to surface connectivity issues quickly.
- Startup health check:
  - During server startup, the app attempts to set and get a test key to verify connectivity.
  - Errors are caught and logged; the app continues without Redis if unavailable.

```mermaid
flowchart TD
Start(["Startup"]) --> Create["connectRedis()"]
Create --> Connect{"Client connected?"}
Connect --> |Yes| TestSet["SET 'health' 'cardio-ai'"]
TestSet --> TestGet["GET 'health'"]
TestGet --> LogOK["Log value and continue"]
Connect --> |No| LogFail["Log failure and continue without cache"]
LogOK --> End(["Ready"])
LogFail --> End
```

**Diagram sources**
- [redis.js:5-34](file://backend/redis.js#L5-L34)
- [server.js:98-109](file://backend/server.js#L98-L109)

**Section sources**
- [redis.js:5-34](file://backend/redis.js#L5-L34)
- [server.js:98-109](file://backend/server.js#L98-L109)

### Frontend API Integration for Real-Time Data Consumption
- Axios configuration:
  - Base URL is derived from environment variables.
  - Authorization header injection supports JWT-based authentication.
- Real-time consumption:
  - Dashboard listens for telemetry updates and updates chart data.
  - LiveHealthInput listens for wearable updates and updates form fields.

```mermaid
classDiagram
class ApiConfig {
+baseURL
+interceptors.request
}
class Dashboard {
+useEffect(connect)
+on('telemetry_update')
}
class LiveHealthInput {
+useEffect(connect)
+on('wearable_update')
}
ApiConfig <.. Dashboard : "consumes"
ApiConfig <.. LiveHealthInput : "consumes"
```

**Diagram sources**
- [api.js:3-13](file://backend/frontend/src/api/api.js#L3-L13)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)

**Section sources**
- [api.js:3-13](file://backend/frontend/src/api/api.js#L3-L13)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)

### Event-Driven Architecture Patterns
- Wearable ingestion pipeline:
  - Route validates request and delegates to controller.
  - Controller persists data and emits a broadcast event.
  - Frontend components update state reactively.
- Alerting integration:
  - After creating a health record, the backend evaluates risk and may create alerts.
  - While alerts are not emitted via Socket.IO in the current implementation, the pattern follows event-driven processing.

```mermaid
flowchart TD
A["Route: POST /api/wearable/ingest"] --> B["Controller: ingestWearableData"]
B --> C["Persist WearableData"]
C --> D["Emit 'wearable_update' to all clients"]
D --> E["Frontend: Update UI state"]
B --> F["Optional: Evaluate risk and create alert"]
```

**Diagram sources**
- [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [healthController.js:56-64](file://backend/controllers/healthController.js#L56-L64)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)

**Section sources**
- [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [healthController.js:56-64](file://backend/controllers/healthController.js#L56-L64)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)

### Connection Lifecycle Management
- Client lifecycle:
  - Establish connection on mount.
  - Subscribe to events and update state.
  - Disconnect on component unmount to prevent leaks.
- Reconnection strategy:
  - LiveHealthInput configures reconnection with exponential-like delays and retry limits.

```mermaid
stateDiagram-v2
[*] --> Disconnected
Disconnected --> Connecting : "io(url)"
Connecting --> Connected : "connect event"
Connected --> Updating : "on(event)"
Updating --> Connected : "continue"
Connected --> Disconnected : "disconnect event"
Disconnected --> Connecting : "reconnect attempts"
Connected --> [*] : "cleanup disconnect"
```

**Diagram sources**
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)

**Section sources**
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)

### Error Recovery Strategies
- Unhandled promise rejections:
  - The server listens for unhandled rejections and exits in production to avoid silent failures.
- Redis connectivity:
  - Connection failures are logged and ignored to keep the server running without Redis.
- Frontend resilience:
  - LiveHealthInput falls back to simulated drift when real-time data is unavailable.

**Section sources**
- [server.js:121-129](file://backend/server.js#L121-L129)
- [redis.js:29-33](file://backend/redis.js#L29-L33)
- [LiveHealthInput.jsx:401-418](file://backend/frontend/src/pages/LiveHealthInput.jsx#L401-L418)

## Dependency Analysis
- Server depends on:
  - Express for HTTP routing.
  - Socket.IO for real-time bidirectional communication.
  - Redis client for optional caching.
  - Routes and controllers for business logic.
- Controllers depend on:
  - Models for persistence.
  - Socket.IO instance attached to the Express app for emitting events.
- Frontend depends on:
  - Socket.IO client for connections.
  - Axios for authenticated API calls.

```mermaid
graph LR
Server["server.js"] --> IO["Socket.IO Server"]
Server --> Redis["redis.js"]
Server --> Routes["routes/*"]
Routes --> Ctrl["controllers/*"]
Ctrl --> Model["models/*"]
Ctrl --> IO
Front["frontend pages"] --> IO
Front --> API["api.js"]
```

**Diagram sources**
- [server.js:17-33](file://backend/server.js#L17-L33)
- [redis.js:5-34](file://backend/redis.js#L5-L34)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)
- [api.js:3-13](file://backend/frontend/src/api/api.js#L3-L13)

**Section sources**
- [server.js:17-33](file://backend/server.js#L17-L33)
- [wearableController.js:44-55](file://backend/controllers/wearableController.js#L44-L55)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)
- [api.js:3-13](file://backend/frontend/src/api/api.js#L3-L13)

## Performance Considerations
- Message volume and payload size:
  - Keep emitted payloads minimal (only changed fields) to reduce bandwidth and parsing overhead.
- Client-side state management:
  - Maintain bounded buffers for telemetry to prevent memory growth.
- Reconnection tuning:
  - Adjust reconnection delays and attempts to balance responsiveness and server load.
- Load balancing:
  - Use sticky sessions or shared state to maintain continuity across Socket.IO instances behind a load balancer.
- Connection pooling:
  - Limit concurrent connections per client and implement rate limits at the API gateway.
- Caching:
  - Use Redis for frequently accessed recent data to reduce database queries.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Connection drops:
  - Verify CORS configuration and origin settings on the Socket.IO server.
  - Ensure frontend uses the correct backend URL and environment variables.
- Message ordering:
  - Emit timestamps in payloads and sort on the client to handle out-of-order delivery.
- Performance optimization:
  - Reduce payload sizes, throttle emissions, and batch updates where appropriate.
- Redis connectivity:
  - Confirm host/port environment variables and network access; the server continues without Redis if unavailable.
- Frontend resilience:
  - Implement fallbacks (simulated drift) when real-time data is missing.

**Section sources**
- [server.js:21-26](file://backend/server.js#L21-L26)
- [LiveHealthInput.jsx:401-418](file://backend/frontend/src/pages/LiveHealthInput.jsx#L401-L418)
- [redis.js:10-14](file://backend/redis.js#L10-L14)

## Conclusion
The real-time communication infrastructure leverages Socket.IO for scalable, event-driven updates, with clear separation between ingestion, persistence, and client consumption. Redis provides optional caching and pub/sub capabilities, while the frontend integrates seamlessly with both REST APIs and real-time channels. By following the outlined patterns, error recovery strategies, and performance recommendations, the system can support high-concurrency deployments with reliable, low-latency updates.