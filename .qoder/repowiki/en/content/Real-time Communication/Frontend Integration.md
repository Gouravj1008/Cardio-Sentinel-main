# Frontend Integration

<cite>
**Referenced Files in This Document**
- [main.jsx](file://backend/frontend/src/main.jsx)
- [App.jsx](file://backend/frontend/src/App.jsx)
- [Dashboard.jsx](file://backend/frontend/src/pages/Dashboard.jsx)
- [LiveHealthInput.jsx](file://backend/frontend/src/pages/LiveHealthInput.jsx)
- [AIAgentWidget.jsx](file://backend/frontend/src/components/AIAgentWidget.jsx)
- [api.js](file://backend/frontend/src/api/api.js)
- [server.js](file://backend/server.js)
- [page.tsx](file://frontend/app/page.tsx)
- [CardioSentinelUI.tsx](file://frontend/components/CardioSentinelUI.tsx)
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
10. [Appendices](#appendices)

## Introduction
This document explains how the frontend integrates with the real-time communication infrastructure to deliver live health monitoring and interactive dashboards. It covers Socket.IO client integration, connection establishment, event listener management, API wrappers for real-time data, and React component patterns for live updates. It also provides guidance for Next.js and React Router integration, performance optimization, and debugging strategies.

## Project Structure
The frontend consists of two primary frontends:
- React SPA under backend/frontend: Routes, pages, and components that consume real-time telemetry and wearable data streams.
- Next.js frontend under frontend: A client-side 3D visualization and UI overlay that complements the React SPA’s real-time features.

```mermaid
graph TB
subgraph "React SPA (backend/frontend)"
RF_main["main.jsx"]
RF_app["App.jsx"]
RF_dash["Dashboard.jsx"]
RF_live["LiveHealthInput.jsx"]
RF_ai["AIAgentWidget.jsx"]
RF_api["api.js"]
end
subgraph "Next.js (frontend)"
NF_page["page.tsx"]
NF_ui["CardioSentinelUI.tsx"]
end
RF_dash --> RF_api
RF_live --> RF_api
RF_ai --> RF_api
RF_live --> RF_dash
NF_page --> NF_ui
```

**Diagram sources**
- [main.jsx:1-11](file://backend/frontend/src/main.jsx#L1-L11)
- [App.jsx:1-46](file://backend/frontend/src/App.jsx#L1-L46)
- [Dashboard.jsx:1-338](file://backend/frontend/src/pages/Dashboard.jsx#L1-L338)
- [LiveHealthInput.jsx:1-709](file://backend/frontend/src/pages/LiveHealthInput.jsx#L1-L709)
- [AIAgentWidget.jsx:1-441](file://backend/frontend/src/components/AIAgentWidget.jsx#L1-L441)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)
- [page.tsx:1-139](file://frontend/app/page.tsx#L1-L139)
- [CardioSentinelUI.tsx:1-184](file://frontend/components/CardioSentinelUI.tsx#L1-L184)

**Section sources**
- [main.jsx:1-11](file://backend/frontend/src/main.jsx#L1-L11)
- [App.jsx:1-46](file://backend/frontend/src/App.jsx#L1-L46)
- [Dashboard.jsx:1-338](file://backend/frontend/src/pages/Dashboard.jsx#L1-L338)
- [LiveHealthInput.jsx:1-709](file://backend/frontend/src/pages/LiveHealthInput.jsx#L1-L709)
- [AIAgentWidget.jsx:1-441](file://backend/frontend/src/components/AIAgentWidget.jsx#L1-L441)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)
- [page.tsx:1-139](file://frontend/app/page.tsx#L1-L139)
- [CardioSentinelUI.tsx:1-184](file://frontend/components/CardioSentinelUI.tsx#L1-L184)

## Core Components
- Socket.IO client integration in React components for live telemetry and wearable updates.
- Axios-based API wrapper with bearer token injection for secure requests.
- Dashboard page with real-time telemetry chart and patient stream.
- Live health input page with live wearable simulation, real-time Socket.IO updates, and risk computation.
- AI agent widget that synthesizes AI responses from real-time health records.
- Next.js page integrating 3D visualization with a real-time UI overlay.

**Section sources**
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)
- [AIAgentWidget.jsx:185-207](file://backend/frontend/src/components/AIAgentWidget.jsx#L185-L207)
- [api.js:7-13](file://backend/frontend/src/api/api.js#L7-L13)
- [page.tsx:78-139](file://frontend/app/page.tsx#L78-L139)

## Architecture Overview
The frontend consumes real-time events from the backend via Socket.IO and augments user interactions with an Axios-based API wrapper. The backend exposes REST endpoints and emits Socket.IO events for live updates.

```mermaid
graph TB
FE_dash["Dashboard.jsx<br/>Socket.IO telemetry listener"]
FE_live["LiveHealthInput.jsx<br/>Socket.IO wearable listener"]
FE_ai["AIAgentWidget.jsx<br/>Fetches records for AI synthesis"]
API["api.js<br/>Axios wrapper with auth header"]
BE_server["server.js<br/>Socket.IO server"]
BE_routes["REST routes<br/>/api/*"]
FE_dash --> API
FE_live --> API
FE_ai --> API
FE_dash --> BE_server
FE_live --> BE_server
API --> BE_routes
BE_routes --> BE_server
```

**Diagram sources**
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)
- [AIAgentWidget.jsx:185-207](file://backend/frontend/src/components/AIAgentWidget.jsx#L185-L207)
- [api.js:3-13](file://backend/frontend/src/api/api.js#L3-L13)
- [server.js:20-36](file://backend/server.js#L20-L36)
- [server.js:58-64](file://backend/server.js#L58-L64)

## Detailed Component Analysis

### Socket.IO Integration Patterns
- Connection establishment and event listeners are scoped per component lifecycle to avoid leaks.
- Reconnection options are configured for resilient live updates.
- Event handlers update component state efficiently to drive UI re-renders.

```mermaid
sequenceDiagram
participant Comp as "LiveHealthInput.jsx"
participant Socket as "Socket.IO Client"
participant Server as "server.js"
participant API as "api.js"
Comp->>Socket : "io(url, options)"
Socket->>Server : "connect"
Server-->>Socket : "connect"
Server-->>Socket : "emit 'wearable_update'"
Socket-->>Comp : "socket.on('wearable_update')"
Comp->>Comp : "update form state and live metrics"
Comp->>API : "POST /health/records (optional)"
API-->>Comp : "save response"
```

**Diagram sources**
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)
- [server.js:20-36](file://backend/server.js#L20-L36)
- [api.js:3-13](file://backend/frontend/src/api/api.js#L3-L13)

**Section sources**
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)

### API Wrapper Implementation
- Axios instance configured with a base URL from environment variables.
- Authorization header injected from local storage for protected routes.
- Used across components for fetching records and posting results.

```mermaid
flowchart TD
Start(["Call api.get/post"]) --> CheckToken["Read token from localStorage"]
CheckToken --> HasToken{"Token exists?"}
HasToken --> |Yes| AddHeader["Attach Authorization: Bearer token"]
HasToken --> |No| SkipHeader["Proceed without header"]
AddHeader --> SendReq["Send HTTP request via axios"]
SkipHeader --> SendReq
SendReq --> HandleResp["Return response or propagate error"]
```

**Diagram sources**
- [api.js:7-13](file://backend/frontend/src/api/api.js#L7-L13)

**Section sources**
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)

### Dashboard: Real-Time Telemetry and Patient Stream
- Establishes a Socket.IO connection to receive telemetry updates.
- Maintains a bounded buffer of recent telemetry points to prevent memory growth.
- Renders a live chart and a patient stream table with navigation.

```mermaid
flowchart TD
Conn["Connect to Socket.IO"] --> OnConnect["Handle 'connect'"]
OnConnect --> OnTelemetry["Handle 'telemetry_update'"]
OnTelemetry --> UpdateBuffer["Append new point<br/>Trim to 15 most recent"]
UpdateBuffer --> Render["Render chart and table"]
Cleanup["On component unmount"] --> Disconnect["socket.disconnect()"]
```

**Diagram sources**
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)

**Section sources**
- [Dashboard.jsx:32-64](file://backend/frontend/src/pages/Dashboard.jsx#L32-L64)

### Live Health Input: Wearable Simulation and Real-Time Updates
- Simulates live wearable metrics and periodically syncs with real data via API.
- Subscribes to Socket.IO events to receive live updates and merge into the form state.
- Computes risk score from the form and persists results to the backend.

```mermaid
flowchart TD
Start(["User toggles Live Mode"]) --> Interval["Set interval to sync wearable data"]
Interval --> FetchAPI["api.get(/wearable/latest/:userId)"]
FetchAPI --> Merge["Merge latest values into form state"]
Merge --> Simulate["Apply small random drift if no real data"]
Simulate --> SocketListen["socket.on('wearable_update')"]
SocketListen --> Merge
Compute["Compute risk from form"] --> Save["POST /health/records"]
```

**Diagram sources**
- [LiveHealthInput.jsx:400-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L400-L458)
- [LiveHealthInput.jsx:468-529](file://backend/frontend/src/pages/LiveHealthInput.jsx#L468-L529)

**Section sources**
- [LiveHealthInput.jsx:346-529](file://backend/frontend/src/pages/LiveHealthInput.jsx#L346-L529)

### AI Agent Widget: Context-Aware Responses
- Fetches health records from the backend to inform AI responses.
- Provides suggested prompts and simulates typing for conversational UX.
- Uses route-aware context to target the correct endpoint.

```mermaid
sequenceDiagram
participant Widget as "AIAgentWidget.jsx"
participant API as "api.js"
participant Records as "Health Records"
Widget->>API : "GET /health/records?patientId= : id"
API-->>Widget : "Records array"
Widget->>Widget : "formulateRealDataResponse(query, records)"
Widget-->>Widget : "Render AI message with typewriter"
```

**Diagram sources**
- [AIAgentWidget.jsx:185-207](file://backend/frontend/src/components/AIAgentWidget.jsx#L185-L207)
- [AIAgentWidget.jsx:16-57](file://backend/frontend/src/components/AIAgentWidget.jsx#L16-L57)

**Section sources**
- [AIAgentWidget.jsx:169-231](file://backend/frontend/src/components/AIAgentWidget.jsx#L169-L231)

### Next.js Integration: 3D Visualization and Live HUD
- Next.js page composes a 3D scene with camera controls and interactive nodes.
- Overlay UI displays live telemetry-like indicators and navigates to sections.
- Complements the React SPA by providing immersive presentation and live HUD elements.

```mermaid
graph LR
Page["page.tsx"] --> Canvas["Canvas with lights and stars"]
Page --> Heart["HeartModel component"]
Page --> UI["CardioSentinelUI.tsx"]
UI --> LiveHUD["Live BPM/SPO2 HUD"]
UI --> Sections["Section cards (About, Features, etc.)"]
```

**Diagram sources**
- [page.tsx:78-139](file://frontend/app/page.tsx#L78-L139)
- [CardioSentinelUI.tsx:81-182](file://frontend/components/CardioSentinelUI.tsx#L81-L182)

**Section sources**
- [page.tsx:1-139](file://frontend/app/page.tsx#L1-L139)
- [CardioSentinelUI.tsx:1-184](file://frontend/components/CardioSentinelUI.tsx#L1-L184)

## Dependency Analysis
- Socket.IO client is included in the React SPA dependencies.
- Axios provides HTTP client capabilities with interceptors for auth.
- React Router enables protected routing and navigation across pages.
- Next.js provides 3D rendering and UI overlay components.

```mermaid
graph TB
Pkg["package.json"]
Pkg --> SIO["socket.io-client"]
Pkg --> AX["axios"]
Pkg --> RR["react-router-dom"]
Pkg --> FM["framer-motion"]
Pkg --> RC["recharts"]
Pkg --> R["react, react-dom"]
```

**Diagram sources**
- [package.json:12-21](file://backend/frontend/package.json#L12-L21)

**Section sources**
- [package.json:1-38](file://backend/frontend/package.json#L1-L38)

## Performance Considerations
- Limit real-time data buffers to a fixed size to avoid memory pressure (as seen in the dashboard’s telemetry buffer trimming).
- Debounce or throttle frequent updates when merging real-time events with periodic polling.
- Use efficient state updates (functional updates) to minimize unnecessary renders.
- Prefer short-lived subscriptions and clean up Socket.IO listeners on component unmount.
- For long lists, consider virtualization and pagination to reduce DOM overhead.
- Cache recent records locally when offline fallback is needed, but invalidate on reconnect.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Connection issues:
  - Verify backend Socket.IO server is running and accessible.
  - Confirm CORS configuration allows connections from the frontend origin.
  - Check environment variables for base URLs and tokens.
- Reconnection problems:
  - Inspect reconnection options passed to the Socket.IO client.
  - Log connection and disconnect events to diagnose transient failures.
- Authentication errors:
  - Ensure the Authorization header is attached by the API wrapper.
  - Validate token presence and expiration in local storage.
- UI not updating:
  - Confirm event names match between frontend and backend.
  - Verify state updates occur within the component lifecycle and are not overwritten by subsequent renders.

**Section sources**
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)
- [api.js:7-13](file://backend/frontend/src/api/api.js#L7-L13)
- [server.js:20-36](file://backend/server.js#L20-L36)

## Conclusion
The frontend integrates real-time capabilities through Socket.IO clients in targeted components, complemented by an Axios-based API wrapper for secure, authenticated requests. The React SPA and Next.js frontend work together to deliver live telemetry, interactive dashboards, and immersive visualizations. Robust connection handling, efficient state updates, and clear cleanup patterns ensure reliable real-time experiences.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### React Hooks for Real-Time Connections
- Use a single Socket.IO instance per component and clean it up in the effect’s return.
- Maintain bounded buffers for real-time charts to prevent memory growth.
- Combine periodic polling with real-time events for resilience.

**Section sources**
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)

### Next.js and React Router Integration
- Protect routes using a higher-order component that checks for a stored token.
- Use React Router for navigation between dashboard, patient views, and live input.
- Compose Next.js pages with 3D scenes and overlay UI for live HUD elements.

**Section sources**
- [App.jsx:25-28](file://backend/frontend/src/App.jsx#L25-L28)
- [App.jsx:30-42](file://backend/frontend/src/App.jsx#L30-L42)
- [page.tsx:78-139](file://frontend/app/page.tsx#L78-L139)