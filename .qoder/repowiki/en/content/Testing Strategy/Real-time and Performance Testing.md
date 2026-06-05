# Real-time and Performance Testing

<cite>
**Referenced Files in This Document**
- [server.js](file://backend/server.js)
- [Dashboard.jsx](file://backend/frontend/src/pages/Dashboard.jsx)
- [LiveHealthInput.jsx](file://backend/frontend/src/pages/LiveHealthInput.jsx)
- [AIAgentWidget.jsx](file://backend/frontend/src/components/AIAgentWidget.jsx)
- [api.js](file://backend/frontend/src/api/api.js)
- [mlService.js](file://backend/services/mlService.js)
- [baseline_model.py](file://backend/models/baseline_model.py)
- [deviation_model.py](file://backend/models/deviation_model.py)
- [testWearableIntegration.js](file://backend/scripts/testWearableIntegration.js)
- [authSmokeTest.js](file://backend/scripts/authSmokeTest.js)
- [redis.js](file://backend/redis.js)
- [errorHandler.js](file://backend/middleware/errorHandler.js)
- [auditLogger.js](file://backend/utils/auditLogger.js)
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
This document defines comprehensive real-time and performance testing strategies for the Cardio-Sentinel platform. It covers WebSocket connection testing, real-time data streaming validation, latency measurement, load and stress testing, scalability validation, machine learning model performance testing, response time optimization, memory usage monitoring, and operational observability for healthcare data processing.

## Project Structure
The platform comprises:
- Backend server with Express, Socket.IO, and health checks
- Frontend dashboards and real-time widgets using socket.io-client
- Machine learning scoring pipeline and baseline/deviation models
- CLI test scripts for wearable integration and authentication smoke tests
- Redis client integration and error handling middleware

```mermaid
graph TB
subgraph "Backend"
S["Express Server<br/>server.js"]
IO["Socket.IO Server<br/>server.js"]
ML["ML Scoring Service<br/>mlService.js"]
BL["Baseline Model<br/>baseline_model.py"]
DV["Deviation Model<br/>deviation_model.py"]
RD["Redis Client<br/>redis.js"]
EH["Error Handler<br/>errorHandler.js"]
end
subgraph "Frontend"
D["Dashboard Page<br/>Dashboard.jsx"]
LHI["Live Health Input<br/>LiveHealthInput.jsx"]
AIW["AI Agent Widget<br/>AIAgentWidget.jsx"]
AX["HTTP Client<br/>api.js"]
end
subgraph "CLI Tests"
TW["Wearable Integration Test<br/>testWearableIntegration.js"]
AS["Auth Smoke Test<br/>authSmokeTest.js"]
end
D --> AX
LHI --> AX
AIW --> AX
AX --> S
S --> IO
S --> ML
ML --> BL
ML --> DV
S --> RD
S --> EH
TW --> IO
TW --> AX
AS --> AX
```

**Diagram sources**
- [server.js:1-130](file://backend/server.js#L1-L130)
- [Dashboard.jsx:1-338](file://backend/frontend/src/pages/Dashboard.jsx#L1-L338)
- [LiveHealthInput.jsx:1-709](file://backend/frontend/src/pages/LiveHealthInput.jsx#L1-L709)
- [AIAgentWidget.jsx:1-441](file://backend/frontend/src/components/AIAgentWidget.jsx#L1-L441)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)
- [authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)

**Section sources**
- [server.js:1-130](file://backend/server.js#L1-L130)
- [Dashboard.jsx:1-338](file://backend/frontend/src/pages/Dashboard.jsx#L1-L338)
- [LiveHealthInput.jsx:1-709](file://backend/frontend/src/pages/LiveHealthInput.jsx#L1-L709)
- [AIAgentWidget.jsx:1-441](file://backend/frontend/src/components/AIAgentWidget.jsx#L1-L441)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)
- [authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)

## Core Components
- Real-time telemetry and alerts:
  - Backend emits periodic telemetry updates and handles Socket.IO connections.
  - Frontend dashboards subscribe to telemetry and render charts.
- Wearable data ingestion and streaming:
  - CLI test script demonstrates ingestion, retrieval, history, and real-time Socket.IO listening.
  - Frontend listens for wearable_update events and updates forms/livestream visuals.
- Machine learning scoring:
  - Centralized scoring service computes risk scores and trends from health records.
  - Baseline and deviation models support longitudinal anomaly detection.
- Observability and resilience:
  - Redis client integration, error handling middleware, and audit logging.

**Section sources**
- [server.js:20-48](file://backend/server.js#L20-L48)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)
- [testWearableIntegration.js:36-254](file://backend/scripts/testWearableIntegration.js#L36-L254)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baseline_model.py:11-26](file://backend/models/baseline_model.py#L11-L26)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)

## Architecture Overview
The real-time architecture centers on Socket.IO for bidirectional event-driven communication, complemented by REST APIs for CRUD operations and ML scoring.

```mermaid
sequenceDiagram
participant FE_D as "Dashboard.jsx"
participant FE_L as "LiveHealthInput.jsx"
participant FE_AI as "AIAgentWidget.jsx"
participant AX as "api.js"
participant BE as "server.js"
participant IO as "Socket.IO Server"
participant ML as "mlService.js"
FE_D->>BE : GET /dashboard stats
FE_L->>AX : POST /health/records
AX->>BE : POST /health/records
BE->>ML : analyzeHealthRecord(record)
ML-->>BE : {riskScore, riskLevel, recommendations,...}
BE-->>FE_L : 201 Created
IO-->>FE_D : telemetry_update
IO-->>FE_L : wearable_update
FE_D->>IO : connect (once)
FE_L->>IO : connect (once)
```

**Diagram sources**
- [server.js:20-48](file://backend/server.js#L20-L48)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)

## Detailed Component Analysis

### WebSocket Connection Testing
- Objective: Validate connection establishment, event reception, reconnection behavior, and graceful disconnect.
- Test coverage:
  - Connection lifecycle: connect/disconnect logs and state transitions.
  - Event reception: telemetry_update and wearable_update payloads.
  - Reconnection: retry attempts and delays configured in frontend and CLI tests.
- Implementation references:
  - Backend Socket.IO initialization and event emission.
  - Frontend socket connections in dashboard and live health input.
  - CLI Socket.IO listener with authorization header and timeouts.

```mermaid
sequenceDiagram
participant CL as "CLI Test Script"
participant IO as "Socket.IO Server"
participant FE as "Frontend Pages"
CL->>IO : connect (Bearer token)
IO-->>CL : connect
IO-->>CL : wearable_update (when emitted)
CL->>IO : disconnect after 30s
IO-->>CL : disconnect
FE->>IO : connect (Dashboard/LiveHealthInput)
IO-->>FE : connect
IO-->>FE : telemetry_update (every 3s)
IO-->>FE : wearable_update (on device events)
FE->>IO : disconnect on unmount
IO-->>FE : disconnect
```

**Diagram sources**
- [server.js:20-48](file://backend/server.js#L20-L48)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)
- [testWearableIntegration.js:216-254](file://backend/scripts/testWearableIntegration.js#L216-L254)

**Section sources**
- [server.js:20-48](file://backend/server.js#L20-L48)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)
- [testWearableIntegration.js:216-254](file://backend/scripts/testWearableIntegration.js#L216-L254)

### Real-time Data Streaming Validation
- Objective: Verify data freshness, payload correctness, and chart rendering limits.
- Metrics:
  - Telemetry buffer size capped at 15 points to prevent memory growth.
  - Real-time updates arrive every 3 seconds from backend.
- Implementation references:
  - Backend periodic emission of telemetry_update.
  - Frontend state updates and array bounds trimming.

```mermaid
flowchart TD
Start(["Receive telemetry_update"]) --> UpdateState["Update telemetryData state"]
UpdateState --> Trim{"Length > 15?"}
Trim --> |Yes| Shift["Remove oldest point"]
Trim --> |No| Keep["Keep current length"]
Shift --> Render["Render chart"]
Keep --> Render
Render --> End(["Ready"])
```

**Diagram sources**
- [server.js:35-48](file://backend/server.js#L35-L48)
- [Dashboard.jsx:32-64](file://backend/frontend/src/pages/Dashboard.jsx#L32-L64)

**Section sources**
- [server.js:35-48](file://backend/server.js#L35-L48)
- [Dashboard.jsx:32-64](file://backend/frontend/src/pages/Dashboard.jsx#L32-L64)

### Latency Measurement Techniques
- Network latency:
  - Measure round-trip time for HTTP requests using the frontend HTTP client interceptors and backend health endpoint.
  - Track Socket.IO handshake and first event receipt timing.
- Processing latency:
  - Instrument ML scoring service to capture compute time per record.
- End-to-end latency:
  - From wearable ingestion to real-time widget update and chart refresh.
- Implementation references:
  - Frontend HTTP client interceptor for auth token injection.
  - Backend health endpoint and Socket.IO connection events.

```mermaid
sequenceDiagram
participant FE as "Frontend"
participant AX as "api.js"
participant BE as "server.js"
participant IO as "Socket.IO Server"
FE->>AX : GET /health
AX->>BE : HTTP request
BE-->>AX : 200 OK {success, timestamp}
AX-->>FE : Response
FE->>IO : connect
IO-->>FE : connect
IO-->>FE : telemetry_update (latency measured from emit to receive)
```

**Diagram sources**
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)
- [server.js:78-85](file://backend/server.js#L78-L85)
- [server.js:20-48](file://backend/server.js#L20-L48)

**Section sources**
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)
- [server.js:78-85](file://backend/server.js#L78-L85)
- [server.js:20-48](file://backend/server.js#L20-L48)

### Load Testing Strategies
- Concurrent users:
  - Simulate multiple browser tabs connecting to the same Socket.IO namespace.
  - Use headless browsers or load testing tools to spawn multiple clients.
- High-frequency data streams:
  - Increase backend telemetry frequency temporarily during tests.
  - Validate memory footprint and rendering performance on the frontend.
- API throughput:
  - Benchmark POST /health/records and GET /wearable endpoints under load.
- Frontend stability:
  - Monitor DOM updates, chart redraws, and state updates for memory leaks.

[No sources needed since this section provides general guidance]

### Stress Testing Procedures
- Intensive event bursts:
  - Flood the backend with rapid wearable_update emissions and verify graceful degradation or throttling.
- Resource exhaustion:
  - Simulate high CPU usage in ML scoring and monitor error handling and response codes.
- Network partitions:
  - Drop/reconnect Socket.IO connections and validate reconnection logic and UI resilience.

[No sources needed since this section provides general guidance]

### Scalability Validation Methods
- Horizontal scaling readiness:
  - Confirm Socket.IO scaling with sticky sessions or shared state if needed.
- Database and cache:
  - Validate Redis availability and fallback behavior when unavailable.
- Throughput and response time:
  - Track p50/p95/p99 latency for critical endpoints and Socket.IO events.

**Section sources**
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [server.js:92-114](file://backend/server.js#L92-L114)

### Machine Learning Model Performance Testing
- Scoring accuracy and coverage:
  - Validate riskScore ranges, riskLevel classification, and trendDetected messages against known inputs.
- Confidence computation:
  - Ensure confidence increases with more input domains present.
- Baseline and deviation:
  - Compute baselines from historical records and evaluate deviation thresholds.
- End-to-end ML pipeline:
  - Ingest health records, compute risk, and assert response structure.

```mermaid
flowchart TD
Ingest["Ingest health record"] --> Normalize["Normalize vitals/lab/lifestyle/wearable"]
Normalize --> Scoring["analyzeHealthRecord()"]
Scoring --> Factors["Risk factors & recommendations"]
Factors --> Confidence["Compute confidence"]
Confidence --> Output["Return {riskScore, riskLevel, trend, factors, recommendations, confidence}"]
```

**Diagram sources**
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)

**Section sources**
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baseline_model.py:11-26](file://backend/models/baseline_model.py#L11-L26)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)

### Response Time Optimization
- Backend:
  - Minimize synchronous work in request handlers; offload heavy tasks to background jobs.
  - Use Redis for caching frequently accessed data.
- Frontend:
  - Debounce chart renders; limit state updates to essential diffs.
  - Virtualize long lists and defer non-critical computations.

[No sources needed since this section provides general guidance]

### Memory Usage Monitoring
- Frontend:
  - Cap arrays for real-time telemetry to fixed sizes.
  - Unsubscribe sockets and cancel intervals on component unmount.
- Backend:
  - Monitor process memory and restart policies.
  - Use Redis for shared caches to reduce per-instance memory.

**Section sources**
- [Dashboard.jsx:52-58](file://backend/frontend/src/pages/Dashboard.jsx#L52-L58)
- [LiveHealthInput.jsx:408-418](file://backend/frontend/src/pages/LiveHealthInput.jsx#L408-L418)
- [redis.js:1-39](file://backend/redis.js#L1-L39)

### Socket.IO Event Handling and Real-time Alerts
- Event names:
  - telemetry_update for system-wide telemetry.
  - wearable_update for device-specific updates.
- Delivery guarantees:
  - Validate that events are received consistently across clients.
  - Test alert creation logic and categorization based on risk scores.

**Section sources**
- [server.js:20-48](file://backend/server.js#L20-L48)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)

### Data Synchronization Across Clients
- Consistency:
  - Ensure all clients receive the same telemetry_update payloads.
  - Validate that wearable_update payloads propagate to all subscribed clients.
- Concurrency:
  - Test simultaneous ingestion and real-time consumption without race conditions.

**Section sources**
- [server.js:20-48](file://backend/server.js#L20-L48)
- [testWearableIntegration.js:216-254](file://backend/scripts/testWearableIntegration.js#L216-L254)

### Performance Metrics Collection and Monitoring
- Metrics to collect:
  - HTTP request latency (p50/p90/p95), error rates, and throughput.
  - Socket.IO connection counts, event rates, and disconnect reasons.
  - ML scoring latency and confidence distribution.
  - Frontend render times and memory usage.
- Monitoring setup:
  - Use application logs and structured audit logs for operational visibility.
  - Integrate with infrastructure monitoring for Redis and backend health.

**Section sources**
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [server.js:78-85](file://backend/server.js#L78-L85)

### Optimization Strategies for Healthcare Data Processing
- Data normalization:
  - Ensure consistent units and missing-value handling in ML scoring.
- Batch processing:
  - Aggregate frequent updates before triggering downstream actions.
- Caching:
  - Cache baseline statistics and recent telemetry windows.

**Section sources**
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baseline_model.py:11-26](file://backend/models/baseline_model.py#L11-L26)

## Dependency Analysis
The following diagram highlights key dependencies among components involved in real-time and performance testing.

```mermaid
graph LR
AX["api.js"] --> S["server.js"]
D["Dashboard.jsx"] --> AX
LHI["LiveHealthInput.jsx"] --> AX
AIW["AIAgentWidget.jsx"] --> AX
S --> IO["Socket.IO Server"]
S --> ML["mlService.js"]
ML --> BL["baseline_model.py"]
ML --> DV["deviation_model.py"]
S --> RD["redis.js"]
S --> EH["errorHandler.js"]
TW["testWearableIntegration.js"] --> IO
TW --> AX
AS["authSmokeTest.js"] --> AX
```

**Diagram sources**
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [Dashboard.jsx:1-338](file://backend/frontend/src/pages/Dashboard.jsx#L1-L338)
- [LiveHealthInput.jsx:1-709](file://backend/frontend/src/pages/LiveHealthInput.jsx#L1-L709)
- [AIAgentWidget.jsx:1-441](file://backend/frontend/src/components/AIAgentWidget.jsx#L1-L441)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)
- [authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)

**Section sources**
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [Dashboard.jsx:1-338](file://backend/frontend/src/pages/Dashboard.jsx#L1-L338)
- [LiveHealthInput.jsx:1-709](file://backend/frontend/src/pages/LiveHealthInput.jsx#L1-L709)
- [AIAgentWidget.jsx:1-441](file://backend/frontend/src/components/AIAgentWidget.jsx#L1-L441)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)
- [authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)

## Performance Considerations
- Real-time constraints:
  - Keep telemetry intervals balanced to avoid overwhelming clients and servers.
- Frontend rendering:
  - Prefer immutable updates and efficient chart libraries with incremental rendering.
- Backend throughput:
  - Use rate limiting and circuit breakers for critical endpoints.
- Observability:
  - Log and monitor key metrics; enable structured audit trails for compliance.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- WebSocket connectivity:
  - Verify backend Socket.IO initialization and CORS configuration.
  - Check frontend connection callbacks and reconnection settings.
- Authentication and authorization:
  - Confirm bearer tokens are attached to requests and Socket.IO headers.
- Error handling:
  - Review centralized error handler behavior for validation and cast errors.
- Redis availability:
  - Ensure Redis client connects and gracefully falls back when unavailable.

**Section sources**
- [server.js:20-48](file://backend/server.js#L20-L48)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)
- [api.js:7-13](file://backend/frontend/src/api/api.js#L7-L13)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [redis.js:1-39](file://backend/redis.js#L1-L39)

## Conclusion
By combining WebSocket lifecycle tests, real-time streaming validations, latency measurements, load/stress scenarios, and ML performance checks, teams can ensure Cardio-Sentinel remains responsive, scalable, and reliable for real-time healthcare monitoring. Integrating robust observability and resilient error handling further strengthens platform stability.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices
- Test scripts:
  - Wearable integration test suite validates ingestion, retrieval, history, and real-time events.
  - Auth smoke test verifies health check, registration, and login flows.

**Section sources**
- [testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)
- [authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)