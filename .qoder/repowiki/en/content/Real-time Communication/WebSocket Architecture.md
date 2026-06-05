# WebSocket Architecture

<cite>
**Referenced Files in This Document**
- [server.js](file://backend/server.js)
- [redis.js](file://backend/redis.js)
- [wearableController.js](file://backend/controllers/wearableController.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [WearableData.js](file://backend/models/WearableData.js)
- [LiveHealthInput.jsx](file://backend/frontend/src/pages/LiveHealthInput.jsx)
- [api.js](file://backend/frontend/src/api/api.js)
- [package.json](file://backend/package.json)
- [frontend/package.json](file://backend/frontend/package.json)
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
This document explains the WebSocket architecture implemented with Socket.IO in the backend and its integration with the frontend. It covers server initialization, CORS configuration, connection lifecycle management, and event-driven communication patterns. It also documents the mock telemetry streaming implementation and the real-time wearable data ingestion pipeline that broadcasts updates to connected clients. Guidance is included for scaling, memory management, performance optimization, and troubleshooting common WebSocket issues.

## Project Structure
The WebSocket implementation spans the backend server, controllers, routes, and models, and integrates with the frontend React application via Socket.IO client.

```mermaid
graph TB
subgraph "Backend"
S["server.js"]
R["redis.js"]
WC["controllers/wearableController.js"]
WR["routes/wearableRoutes.js"]
MD["models/WearableData.js"]
end
subgraph "Frontend"
LH["frontend/src/pages/LiveHealthInput.jsx"]
API["frontend/src/api/api.js"]
end
S --> WC
S --> R
WC --> MD
WR --> WC
LH --> |"Socket.IO client"| S
API --> |"HTTP API"| S
```

**Diagram sources**
- [server.js:1-130](file://backend/server.js#L1-L130)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)

**Section sources**
- [server.js:1-130](file://backend/server.js#L1-L130)
- [package.json:12-24](file://backend/package.json#L12-L24)
- [frontend/package.json:21](file://backend/frontend/package.json#L21)

## Core Components
- Socket.IO server configured on top of an HTTP server with permissive CORS for development.
- Connection event handlers for logging client connect/disconnect.
- Periodic mock telemetry broadcasting to all clients.
- HTTP routes and controllers for wearable data ingestion and retrieval.
- Frontend client connecting to the WebSocket server and listening for real-time updates.

Key implementation references:
- Socket.IO initialization and CORS: [server.js:20-26](file://backend/server.js#L20-L26)
- Connection lifecycle: [server.js:28-33](file://backend/server.js#L28-L33)
- Mock telemetry streaming: [server.js:35-48](file://backend/server.js#L35-L48)
- HTTP server startup and error handling: [server.js:92-130](file://backend/server.js#L92-L130)
- Wearable ingestion emitting events: [wearableController.js:44-55](file://backend/controllers/wearableController.js#L44-L55)
- Frontend Socket.IO client connection: [LiveHealthInput.jsx:424-429](file://backend/frontend/src/pages/LiveHealthInput.jsx#L424-L429)

**Section sources**
- [server.js:20-48](file://backend/server.js#L20-L48)
- [wearableController.js:44-55](file://backend/controllers/wearableController.js#L44-L55)
- [LiveHealthInput.jsx:424-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L424-L458)

## Architecture Overview
The backend exposes both HTTP endpoints and WebSocket channels over the same server instance. Socket.IO manages the WebSocket transport and multiplexes events to connected clients. The wearable ingestion endpoint persists data and emits a real-time event to all clients. The frontend listens for these events to update the live health visualization.

```mermaid
sequenceDiagram
participant Client as "Frontend Client"
participant Server as "HTTP + Socket.IO Server"
participant Controller as "Wearable Controller"
participant Model as "WearableData Model"
Client->>Server : "Connect WebSocket"
Server-->>Client : "Connection established"
Controller->>Model : "Persist wearable data"
Controller->>Server : "Emit 'wearable_update' to all clients"
Server-->>Client : "Receive 'wearable_update' event"
Client->>Client : "Update UI with latest vitals"
Note over Client,Server : "Periodic telemetry updates also broadcast"
```

**Diagram sources**
- [server.js:20-48](file://backend/server.js#L20-L48)
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [LiveHealthInput.jsx:435-451](file://backend/frontend/src/pages/LiveHealthInput.jsx#L435-L451)

## Detailed Component Analysis

### Socket.IO Server Initialization and CORS
- The HTTP server is created and wrapped by Socket.IO.
- CORS is configured to allow GET and POST methods from any origin for development convenience.
- The io instance is attached to the Express app to enable controllers to emit events.

Implementation references:
- Server creation and Socket.IO setup: [server.js:17-26](file://backend/server.js#L17-L26)
- CORS configuration: [server.js:22-25](file://backend/server.js#L22-L25)
- Attaching io to app: [server.js:67-68](file://backend/server.js#L67-L68)

**Section sources**
- [server.js:17-26](file://backend/server.js#L17-L26)
- [server.js:67-68](file://backend/server.js#L67-L68)

### Connection Lifecycle Management
- On connection, a log message is printed indicating a client joined the neural telemetry stream.
- On disconnect, a log message is printed indicating a client left the stream.

Implementation references:
- Connection handler: [server.js:28-33](file://backend/server.js#L28-L33)

**Section sources**
- [server.js:28-33](file://backend/server.js#L28-L33)

### Mock Telemetry Streaming
- A periodic timer generates a lightweight telemetry point and emits it to all connected clients under the event name "telemetry_update".
- The frontend can listen for this event to render live metrics.

Implementation references:
- Telemetry generation and broadcast: [server.js:35-48](file://backend/server.js#L35-L48)
- Frontend listener: [LiveHealthInput.jsx:435-451](file://backend/frontend/src/pages/LiveHealthInput.jsx#L435-L451)

**Section sources**
- [server.js:35-48](file://backend/server.js#L35-L48)
- [LiveHealthInput.jsx:435-451](file://backend/frontend/src/pages/LiveHealthInput.jsx#L435-L451)

### Real-Time Wearable Data Ingestion Pipeline
- The ingest endpoint validates incoming data, persists it to MongoDB, and emits a "wearable_update" event to all clients.
- The frontend listens for "wearable_update" and updates the live health visualization.

Implementation references:
- Ingest endpoint and event emission: [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- Route definition: [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)
- Frontend event listener: [LiveHealthInput.jsx:435-451](file://backend/frontend/src/pages/LiveHealthInput.jsx#L435-L451)

```mermaid
sequenceDiagram
participant Device as "Wearable Device"
participant API as "HTTP API"
participant Controller as "Wearable Controller"
participant DB as "MongoDB"
participant WS as "Socket.IO Server"
participant UI as "Frontend Client"
Device->>API : "POST /api/wearable/ingest"
API->>Controller : "Call ingestWearableData()"
Controller->>DB : "Save wearable data"
Controller->>WS : "emit 'wearable_update'"
WS-->>UI : "Deliver 'wearable_update'"
UI->>UI : "Render updated vitals"
```

**Diagram sources**
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)
- [LiveHealthInput.jsx:435-451](file://backend/frontend/src/pages/LiveHealthInput.jsx#L435-L451)

**Section sources**
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)
- [LiveHealthInput.jsx:435-451](file://backend/frontend/src/pages/LiveHealthInput.jsx#L435-L451)

### Frontend WebSocket Client Integration
- The frontend establishes a Socket.IO connection to the backend with reconnection settings.
- It listens for "connect", "wearable_update", and "disconnect" events.
- It updates the live health visualization with the latest data received from the server.

Implementation references:
- Client connection and reconnection options: [LiveHealthInput.jsx:424-429](file://backend/frontend/src/pages/LiveHealthInput.jsx#L424-L429)
- Connect event: [LiveHealthInput.jsx:431-433](file://backend/frontend/src/pages/LiveHealthInput.jsx#L431-L433)
- Wearable update listener: [LiveHealthInput.jsx:435-451](file://backend/frontend/src/pages/LiveHealthInput.jsx#L435-L451)
- Disconnect listener: [LiveHealthInput.jsx:453-455](file://backend/frontend/src/pages/LiveHealthInput.jsx#L453-L455)
- Cleanup on unmount: [LiveHealthInput.jsx:457](file://backend/frontend/src/pages/LiveHealthInput.jsx#L457)

**Section sources**
- [LiveHealthInput.jsx:424-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L424-L458)

### HTTP Requests and WebSocket Coexistence
- The same HTTP server instance serves both REST endpoints and WebSocket connections.
- Express routes remain unaffected by WebSocket traffic.
- The io instance is accessible via req.app.io inside controllers.

Implementation references:
- Server creation and route mounting: [server.js:17-78](file://backend/server.js#L17-L78)
- Accessing io in controller: [wearableController.js:44-45](file://backend/controllers/wearableController.js#L44-L45)

**Section sources**
- [server.js:17-78](file://backend/server.js#L17-L78)
- [wearableController.js:44-45](file://backend/controllers/wearableController.js#L44-L45)

### Data Models for Wearable Streaming
- The WearableData model defines the schema for persisted wearable records, including vitals and metadata.
- This model supports efficient queries for latest and historical data.

Implementation references:
- Schema definition: [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)

**Section sources**
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)

## Dependency Analysis
The WebSocket architecture relies on Express, Socket.IO, and MongoDB. Redis is available but not used for WebSocket persistence in this implementation.

```mermaid
graph LR
Express["Express.js"] --> HTTP["HTTP Server"]
SocketIO["Socket.IO"] --> HTTP
SocketIO --> Clients["Connected Clients"]
Controller["Wearable Controller"] --> SocketIO
Controller --> Mongo["MongoDB"]
Frontend["Frontend Client"] --> SocketIO
```

**Diagram sources**
- [server.js:17-78](file://backend/server.js#L17-L78)
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [LiveHealthInput.jsx:424-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L424-L458)

**Section sources**
- [package.json:12-24](file://backend/package.json#L12-L24)
- [frontend/package.json:21](file://backend/frontend/package.json#L21)

## Performance Considerations
- Event frequency: The mock telemetry emits every 3 seconds. Adjust the interval based on client capacity and network bandwidth.
- Message size: Keep emitted payloads minimal to reduce bandwidth and CPU overhead on the server and clients.
- Connection scaling: Use a load balancer with sticky sessions if deploying multiple server instances behind a proxy.
- Memory management: Monitor memory growth during long-running sessions; avoid retaining large buffers or closures in event handlers.
- Rate limiting: The HTTP server includes express-rate-limit middleware; consider adding WebSocket-specific throttling for high-frequency clients.
- Persistence: Ensure database writes for wearable ingestion are optimized; consider batching or debouncing if throughput increases.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Connection timeouts
  - Verify the frontend URL points to the correct backend origin and port.
  - Confirm CORS settings allow the frontend origin; adjust the origin field if moving to production.
  - Check network connectivity and firewall rules.
  - References: [server.js:22-25](file://backend/server.js#L22-L25), [LiveHealthInput.jsx:424-429](file://backend/frontend/src/pages/LiveHealthInput.jsx#L424-L429)

- Message delivery failures
  - Ensure the controller emits events using the correct event names ("wearable_update", "telemetry_update").
  - Verify the frontend listeners are registered before sending events.
  - References: [wearableController.js:47-54](file://backend/controllers/wearableController.js#L47-L54), [LiveHealthInput.jsx:435-451](file://backend/frontend/src/pages/LiveHealthInput.jsx#L435-L451)

- Graceful disconnection management
  - Use the disconnect event to clean up timers or subscriptions in the frontend.
  - References: [LiveHealthInput.jsx:453-455](file://backend/frontend/src/pages/LiveHealthInput.jsx#L453-L455), [server.js:30-32](file://backend/server.js#L30-L32)

- Server resource exhaustion
  - Limit concurrent connections and implement heartbeat/ping-pong handling.
  - Monitor memory and CPU; consider clustering or horizontal scaling.
  - References: [server.js:92-130](file://backend/server.js#L92-L130)

**Section sources**
- [server.js:22-25](file://backend/server.js#L22-L25)
- [server.js:30-32](file://backend/server.js#L30-L32)
- [server.js:92-130](file://backend/server.js#L92-L130)
- [wearableController.js:47-54](file://backend/controllers/wearableController.js#L47-L54)
- [LiveHealthInput.jsx:424-455](file://backend/frontend/src/pages/LiveHealthInput.jsx#L424-L455)

## Conclusion
The WebSocket architecture integrates Socket.IO with Express to deliver real-time updates alongside REST endpoints. The ingest pipeline persists wearable data and broadcasts updates to all clients, while the frontend consumes these events to render live health metrics. The implementation includes basic CORS, connection lifecycle hooks, and a mock telemetry stream suitable for development and testing. For production, tighten CORS, implement robust error handling, and prepare for scaling and performance optimization.