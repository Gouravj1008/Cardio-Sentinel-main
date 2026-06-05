# Real-time Data Streaming

<cite>
**Referenced Files in This Document**
- [server.js](file://backend/server.js)
- [wearableController.js](file://backend/controllers/wearableController.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [WearableData.js](file://backend/models/WearableData.js)
- [Dashboard.jsx](file://backend/frontend/src/pages/Dashboard.jsx)
- [LiveHealthInput.jsx](file://backend/frontend/src/pages/LiveHealthInput.jsx)
- [api.js](file://backend/frontend/src/api/api.js)
- [App.jsx](file://backend/frontend/src/App.jsx)
- [package.json](file://backend/frontend/package.json)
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
This document explains the real-time data streaming architecture for Cardio Sentinel, focusing on WebSocket-based zero-latency transmission from wearable devices to the dashboard. It covers the Socket.IO implementation, event-driven communication patterns, live data polling mechanisms, and client-side integration. It also documents performance optimization techniques and memory management strategies for high-frequency streams.

## Project Structure
The real-time streaming spans three primary areas:
- Backend WebSocket server and event emission
- Backend ingestion controller emitting wearable_update events
- Frontend client pages consuming real-time events and simulating live data

```mermaid
graph TB
subgraph "Backend"
S["Socket.IO Server<br/>server.js"]
C["Wearable Controller<br/>wearableController.js"]
R["Wearable Routes<br/>wearableRoutes.js"]
M["WearableData Model<br/>WearableData.js"]
end
subgraph "Frontend"
D["Dashboard Page<br/>Dashboard.jsx"]
L["LiveHealthInput Page<br/>LiveHealthInput.jsx"]
A["API Config<br/>api.js"]
APP["App Router<br/>App.jsx"]
end
R --> C
C --> S
S --> D
S --> L
L --> A
APP --> D
APP --> L
```

**Diagram sources**
- [server.js:20-33](file://backend/server.js#L20-L33)
- [wearableController.js:44-55](file://backend/controllers/wearableController.js#L44-L55)
- [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)
- [api.js:3-15](file://backend/frontend/src/api/api.js#L3-L15)
- [App.jsx:30-42](file://backend/frontend/src/App.jsx#L30-L42)

**Section sources**
- [server.js:20-33](file://backend/server.js#L20-L33)
- [wearableController.js:44-55](file://backend/controllers/wearableController.js#L44-L55)
- [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)
- [api.js:3-15](file://backend/frontend/src/api/api.js#L3-L15)
- [App.jsx:30-42](file://backend/frontend/src/App.jsx#L30-L42)

## Core Components
- Socket.IO server initialization and global telemetry emission
- Wearable data ingestion controller emitting wearable_update events
- Frontend client pages connecting to Socket.IO and handling events
- Live polling mechanism for fallback simulation in the patient interface

Key implementation highlights:
- Backend emits a lightweight telemetry stream at intervals for demonstration.
- On successful wearable ingestion, the backend emits a wearable_update event to all connected clients.
- Frontend pages subscribe to telemetry_update and wearable_update events.
- LiveHealthInput implements a 2-second polling interval with fallback simulation.

**Section sources**
- [server.js:35-48](file://backend/server.js#L35-L48)
- [wearableController.js:44-55](file://backend/controllers/wearableController.js#L44-L55)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:400-418](file://backend/frontend/src/pages/LiveHealthInput.jsx#L400-L418)
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)

## Architecture Overview
The real-time pipeline connects wearable devices to the backend API, which persists data and emits Socket.IO events consumed by frontend dashboards.

```mermaid
sequenceDiagram
participant Device as "Wearable Device"
participant API as "Backend API<br/>/api/wearable/ingest"
participant Controller as "Wearable Controller"
participant IO as "Socket.IO Server"
participant Dashboard as "Dashboard Page"
participant Patient as "LiveHealthInput Page"
Device->>API : "POST /api/wearable/ingest"
API->>Controller : "ingestWearableData()"
Controller->>Controller : "Persist WearableData"
Controller->>IO : "emit('wearable_update', payload)"
IO-->>Dashboard : "socket.on('wearable_update')"
IO-->>Patient : "socket.on('wearable_update')"
Note over Dashboard,Patient : "Update UI with latest vitals"
```

**Diagram sources**
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)

## Detailed Component Analysis

### Backend WebSocket Server
- Initializes Socket.IO with CORS configuration.
- Emits a global telemetry_update event every 3 seconds for demonstration.
- Exposes io via req.app.io for controllers to emit events.

Operational notes:
- Uses a lightweight mock telemetry stream to simulate real-time metrics.
- No namespaces or rooms are configured; events are broadcast globally.

**Section sources**
- [server.js:20-33](file://backend/server.js#L20-L33)
- [server.js:35-48](file://backend/server.js#L35-L48)
- [server.js:67-68](file://backend/server.js#L67-L68)

### Wearable Data Ingestion Controller
- Validates incoming wearable data and persists it to the WearableData model.
- Emits a wearable_update event to all connected clients with patient context.
- Returns HTTP 201 on success; 400/500 on validation or persistence errors.

Event payload structure:
- Includes patientId, wearableId, timestamp, and normalized data fields.

**Section sources**
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)

### Frontend Dashboard (Telemetry)
- Establishes a Socket.IO connection to the backend.
- Subscribes to telemetry_update events and maintains a rolling buffer of the last 15 points.
- Disconnects the socket on component unmount to prevent leaks.

Memory management:
- Limits array size to 15 entries to cap memory usage.

**Section sources**
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)

### Frontend LiveHealthInput (Wearable Updates)
- Implements dual-mode operation:
  - Live mode: Subscribes to wearable_update events and updates form fields.
  - Manual mode: Polls the latest wearable data endpoint every 2 seconds with fallback simulation.
- Uses a 2-second interval for live polling and applies gentle drift when no real data arrives.

Connection and reconnection:
- Configures automatic reconnection with exponential backoff-like parameters.

**Section sources**
- [LiveHealthInput.jsx:400-418](file://backend/frontend/src/pages/LiveHealthInput.jsx#L400-L418)
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)

### API Client Configuration
- Axios instance configured with base URL from environment variables.
- Injects Authorization header from localStorage token for protected routes.

**Section sources**
- [api.js:3-15](file://backend/frontend/src/api/api.js#L3-L15)

### Routing and Authentication
- App routes define protected pages using localStorage token checks.
- Wearable routes enforce authentication and role-based authorization.

**Section sources**
- [App.jsx:25-28](file://backend/frontend/src/App.jsx#L25-L28)
- [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)

## Dependency Analysis
- Socket.IO client is imported in Dashboard and LiveHealthInput pages.
- The backend exposes io to the app instance for controllers to emit events.
- Frontend pages depend on the API client for polling and saving records.

```mermaid
graph LR
P["package.json<br/>socket.io-client"] --> D["Dashboard.jsx"]
P --> L["LiveHealthInput.jsx"]
S["server.js<br/>app.io = io"] --> C["wearableController.js<br/>req.app.io"]
C --> D
C --> L
L --> A["api.js"]
```

**Diagram sources**
- [package.json:21](file://backend/frontend/package.json#L21)
- [server.js:67-68](file://backend/server.js#L67-L68)
- [wearableController.js:44-45](file://backend/controllers/wearableController.js#L44-L45)
- [Dashboard.jsx:8](file://backend/frontend/src/pages/Dashboard.jsx#L8)
- [LiveHealthInput.jsx:3](file://backend/frontend/src/pages/LiveHealthInput.jsx#L3)
- [api.js:3-15](file://backend/frontend/src/api/api.js#L3-L15)

**Section sources**
- [package.json:21](file://backend/frontend/package.json#L21)
- [server.js:67-68](file://backend/server.js#L67-L68)
- [wearableController.js:44-45](file://backend/controllers/wearableController.js#L44-L45)
- [Dashboard.jsx:8](file://backend/frontend/src/pages/Dashboard.jsx#L8)
- [LiveHealthInput.jsx:3](file://backend/frontend/src/pages/LiveHealthInput.jsx#L3)
- [api.js:3-15](file://backend/frontend/src/api/api.js#L3-L15)

## Performance Considerations
- Memory management:
  - Dashboard maintains a fixed-size rolling buffer (15 points) for telemetry charts.
  - LiveHealthInput updates only the necessary state fields and avoids unnecessary renders.
- Network efficiency:
  - Socket.IO reconnection parameters reduce connection churn under transient failures.
  - 2-second polling interval balances responsiveness with bandwidth usage.
- Data normalization:
  - Controller emits normalized data payloads to minimize client-side transformations.
- Scalability:
  - Current implementation broadcasts to all clients. For production, consider implementing patient-specific rooms and targeted broadcasting to reduce unnecessary updates.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Socket.IO connection failures:
  - Verify backend CORS configuration and ensure the frontend connects to the correct host/port.
  - Check browser console for connection/disconnection logs emitted by the frontend pages.
- Missing wearable_update events:
  - Confirm the backend controller successfully persists data and emits the event.
  - Ensure the frontend socket listeners are attached before disconnection.
- Live polling not updating:
  - Validate the latest wearable endpoint returns data for the current user ID stored in localStorage.
  - Check for silent fetch errors and confirm fallback simulation is functioning.
- Reconnection loops:
  - Review reconnection parameters and network stability; adjust delays and attempts as needed.

**Section sources**
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)
- [wearableController.js:44-55](file://backend/controllers/wearableController.js#L44-L55)

## Conclusion
The Cardio Sentinel real-time streaming architecture leverages Socket.IO for immediate updates and a robust fallback polling mechanism for reliability. The backend persists wearable data and emits wearable_update events, while frontend pages consume these events to render live vitals. With careful memory management and reconnection strategies, the system supports responsive dashboards and resilient user experiences. For production-scale deployments, consider adding patient-specific namespaces and room-based broadcasting to optimize bandwidth and scalability.