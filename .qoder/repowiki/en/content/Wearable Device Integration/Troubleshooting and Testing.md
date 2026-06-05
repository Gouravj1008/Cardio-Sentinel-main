# Troubleshooting and Testing

<cite>
**Referenced Files in This Document**
- [testWearableIntegration.js](file://backend/scripts/testWearableIntegration.js)
- [wearableController.js](file://backend/controllers/wearableController.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [WearableData.js](file://backend/models/WearableData.js)
- [WEARABLE_INTEGRATION.md](file://WEARABLE_INTEGRATION.md)
- [server.js](file://backend/server.js)
- [redis.js](file://backend/redis.js)
- [authController.js](file://backend/controllers/authController.js)
- [errorHandler.js](file://backend/middleware/errorHandler.js)
- [auditLogger.js](file://backend/utils/auditLogger.js)
- [authSmokeTest.js](file://backend/scripts/authSmokeTest.js)
- [check-system.ps1](file://check-system.ps1)
- [start.ps1](file://start.ps1)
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
9. [Testing Procedures](#testing-procedures)
10. [Monitoring and Logging Strategies](#monitoring-and-logging-strategies)
11. [Diagnostic Tools and Scripts](#diagnostic-tools-and-scripts)
12. [FAQ](#faq)
13. [Conclusion](#conclusion)

## Introduction
This document provides comprehensive troubleshooting and testing guidance for wearable device integration in the Cardio Sentinel system. It covers common integration issues (authentication failures, connectivity problems, and data transmission errors), systematic debugging procedures for Socket.IO connections, API endpoints, and data validation, plus a detailed walkthrough of the official test suite. It also includes performance testing methodologies for high-volume data ingestion, monitoring and logging strategies for production, diagnostic tools, and an FAQ addressing frequent integration questions.

## Project Structure
The wearable integration spans backend APIs, controllers, models, routing, real-time streaming, and supporting utilities. The test suite orchestrates end-to-end verification of ingestion, retrieval, history, and real-time updates.

```mermaid
graph TB
subgraph "Backend"
A["server.js<br/>HTTP + Socket.IO server"]
B["routes/wearableRoutes.js<br/>/api/wearable/*"]
C["controllers/wearableController.js<br/>ingest/getLatest/getHistory/update"]
D["models/WearableData.js<br/>Mongoose schema"]
E["redis.js<br/>Redis client"]
F["middleware/errorHandler.js<br/>Global error handling"]
G["utils/auditLogger.js<br/>Audit logging"]
end
subgraph "Scripts"
H["scripts/testWearableIntegration.js<br/>Integration test suite"]
I["scripts/authSmokeTest.js<br/>Auth smoke test"]
end
subgraph "Docs"
J["WEARABLE_INTEGRATION.md<br/>Integration guide"]
end
H --> B
B --> C
C --> D
A --> C
A --> E
A --> F
A --> G
I --> A
J --> B
```

**Diagram sources**
- [server.js:1-118](file://backend/server.js#L1-L118)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-305](file://backend/controllers/wearableController.js#L1-L305)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)
- [authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)
- [WEARABLE_INTEGRATION.md:1-503](file://WEARABLE_INTEGRATION.md#L1-L503)

**Section sources**
- [WEARABLE_INTEGRATION.md:150-178](file://WEARABLE_INTEGRATION.md#L150-L178)
- [server.js:58-76](file://backend/server.js#L58-L76)

## Core Components
- API endpoints for wearable data ingestion, retrieval, history, and updates.
- Socket.IO real-time broadcasting of wearable and telemetry updates.
- Data model for wearable records with time-series indexing.
- Global error handling and audit logging utilities.
- Official test suite and authentication smoke test.

Key implementation references:
- Ingest endpoint and real-time emission: [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- Latest and history endpoints: [wearableController.js:159-268](file://backend/controllers/wearableController.js#L159-L268)
- Route definitions: [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- Model schema: [WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)
- Server initialization and Socket.IO setup: [server.js:20-36](file://backend/server.js#L20-L36)
- Error handling: [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)
- Audit logging: [auditLogger.js:7-42](file://backend/utils/auditLogger.js#L7-L42)

**Section sources**
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [wearableController.js:159-268](file://backend/controllers/wearableController.js#L159-L268)
- [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)
- [server.js:20-36](file://backend/server.js#L20-L36)
- [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)
- [auditLogger.js:7-42](file://backend/utils/auditLogger.js#L7-L42)

## Architecture Overview
The wearable integration follows a real-time ingestion pipeline with immediate Socket.IO broadcast to connected clients.

```mermaid
sequenceDiagram
participant Dev as "Wearable Device"
participant API as "Backend API (/api/wearable)"
participant Ctrl as "wearableController"
participant DB as "MongoDB (WearableData)"
participant WS as "Socket.IO Server"
Dev->>API : "POST /api/wearable/ingest"
API->>Ctrl : "ingestWearableData()"
Ctrl->>DB : "save(wearable)"
DB-->>Ctrl : "saved document"
Ctrl->>WS : "emit 'wearable_update'"
Ctrl->>WS : "emit 'telemetry_update'"
WS-->>API : "broadcast to clients"
API-->>Dev : "201 JSON {success, data}"
```

**Diagram sources**
- [WEARABLE_INTEGRATION.md:21-72](file://WEARABLE_INTEGRATION.md#L21-L72)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [server.js:20-36](file://backend/server.js#L20-L36)

## Detailed Component Analysis

### Wearable Data Ingestion Flow
- Validates presence of patientId and data payload.
- Saves to WearableData collection with optional device metadata.
- Emits two Socket.IO events: wearable_update and telemetry_update.
- Returns HTTP 201 with success flag and stored data.

```mermaid
flowchart TD
Start(["ingestWearableData"]) --> Validate["Validate patientId and data"]
Validate --> Valid{"Valid?"}
Valid --> |No| Err400["Return 400 Missing fields"]
Valid --> |Yes| CreateDoc["Create WearableData document"]
CreateDoc --> Save["Save to MongoDB"]
Save --> Emit["Emit Socket.IO events"]
Emit --> Resp["Return 201 JSON"]
Err400 --> End(["Exit"])
Resp --> End
```

**Diagram sources**
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)

**Section sources**
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)

### Socket.IO Real-Time Updates
- Server initializes Socket.IO with CORS enabled.
- Controllers emit wearable_update and telemetry_update upon successful ingestion.
- Clients receive immediate updates without polling.

```mermaid
sequenceDiagram
participant S as "server.js"
participant C as "wearableController"
participant Cl as "Connected Clients"
S->>S : "io.on('connection')"
C->>S : "io.emit('wearable_update', payload)"
C->>S : "io.emit('telemetry_update', metrics)"
S-->>Cl : "Broadcast to all clients"
```

**Diagram sources**
- [server.js:20-36](file://backend/server.js#L20-L36)
- [wearableController.js:112-138](file://backend/controllers/wearableController.js#L112-L138)

**Section sources**
- [server.js:20-36](file://backend/server.js#L20-L36)
- [wearableController.js:112-138](file://backend/controllers/wearableController.js#L112-L138)

### Data Retrieval Endpoints
- Latest: Returns most recent synced record within the last 24 hours.
- History: Returns paginated time-series data filtered by hours and limit.
- Both enforce authorization checks for patients and doctors.

```mermaid
flowchart TD
LStart(["GET /latest/:patientId"]) --> AuthL["Authorize caller"]
AuthL --> FindL["findOne(synced=true, last 24h)"]
FindL --> FoundL{"Found?"}
FoundL --> |Yes| ReturnL["Return latest data JSON"]
FoundL --> |No| Err404L["Return 404 Not found"]
HStart(["GET /history/:patientId"]) --> AuthH["Authorize caller"]
AuthH --> FindH["find({hours},{limit}) sorted desc"]
FindH --> ReturnH["Return {count,hours,data[]} JSON"]
```

**Diagram sources**
- [wearableController.js:159-216](file://backend/controllers/wearableController.js#L159-L216)
- [wearableController.js:222-268](file://backend/controllers/wearableController.js#L222-L268)

**Section sources**
- [wearableController.js:159-216](file://backend/controllers/wearableController.js#L159-L216)
- [wearableController.js:222-268](file://backend/controllers/wearableController.js#L222-L268)

### Data Model and Indexing
- Fields include patient reference, device identifiers, timestamp, and structured health metrics.
- Time-series optimization configured for efficient time-based queries.

```mermaid
erDiagram
WEARABLE_DATA {
objectid patient
string deviceId
string deviceType
datetime timestamp
number heartRate
number steps
number caloriesBurned
number sleepDuration
number activeMinutes
number bloodSugar
number oxygenLevel
boolean synced
}
```

**Diagram sources**
- [WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)

**Section sources**
- [WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)

## Dependency Analysis
- Routes depend on controllers for business logic.
- Controllers depend on the WearableData model and Socket.IO instance attached to the server.
- Server composes middleware, routes, and Socket.IO; error handling is global.
- Redis is initialized at startup and optionally used for caching.

```mermaid
graph LR
R["routes/wearableRoutes.js"] --> CTRL["controllers/wearableController.js"]
CTRL --> MODEL["models/WearableData.js"]
SRV["server.js"] --> R
SRV --> IO["Socket.IO"]
SRV --> ERR["middleware/errorHandler.js"]
SRV --> REDIS["redis.js"]
```

**Diagram sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-305](file://backend/controllers/wearableController.js#L1-L305)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [server.js:1-118](file://backend/server.js#L1-L118)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [redis.js:1-39](file://backend/redis.js#L1-L39)

**Section sources**
- [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [server.js:58-76](file://backend/server.js#L58-L76)

## Performance Considerations
- Rate limiting: Express-rate-limit middleware enforces 100 requests per 10 minutes to handle frequent wearable updates.
- Redis: Optional caching layer for reduced load; health-checked during startup.
- Time-series indexing: WearableData schema optimized for time-based queries.
- Recommendations:
  - Scale horizontally behind a reverse proxy.
  - Use Redis for frequently accessed latest data if needed.
  - Monitor MongoDB aggregation performance for history queries.
  - Tune Socket.IO cluster mode for multi-instance deployments.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

### Authentication Failures
Common symptoms:
- 401 Unauthorized on wearable endpoints.
- Errors indicating invalid credentials or missing token.

Debugging steps:
- Confirm JWT token validity and expiration.
- Verify login endpoint response and token presence.
- Ensure Authorization header format: Bearer <token>.
- Check role-based access: ingestion requires patient role.

References:
- Auth controller login flow: [authController.js:60-108](file://backend/controllers/authController.js#L60-L108)
- Auth smoke test: [authSmokeTest.js:37-55](file://backend/scripts/authSmokeTest.js#L37-L55)

**Section sources**
- [authController.js:60-108](file://backend/controllers/authController.js#L60-L108)
- [authSmokeTest.js:37-55](file://backend/scripts/authSmokeTest.js#L37-L55)

### Device Connectivity Problems
Symptoms:
- Socket.IO disconnects or fails to connect.
- Real-time updates not appearing in the dashboard.

Debugging steps:
- Verify backend health endpoint responds.
- Confirm CORS configuration allows client origin.
- Check client-side connection listeners and reconnection attempts.
- Validate Socket.IO base URL derived from API_BASE.

References:
- Server Socket.IO setup: [server.js:20-36](file://backend/server.js#L20-L36)
- Test suite Socket.IO listener: [testWearableIntegration.js:216-255](file://backend/scripts/testWearableIntegration.js#L216-L255)

**Section sources**
- [server.js:20-36](file://backend/server.js#L20-L36)
- [testWearableIntegration.js:216-255](file://backend/scripts/testWearableIntegration.js#L216-L255)

### Data Transmission Errors
Symptoms:
- 400 Bad Request on ingestion.
- 404 Not Found for latest/history.
- 500 Internal Server Error on unexpected exceptions.

Debugging steps:
- Validate request body fields: patientId and data are required.
- Confirm patient ID correctness and 24-hour window for latest.
- Inspect error handler responses for validation or cast errors.
- Review controller logs for ingest/update failures.

References:
- Ingest validation and response: [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- Latest/history authorization and queries: [wearableController.js:159-268](file://backend/controllers/wearableController.js#L159-L268)
- Global error handling: [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)

**Section sources**
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [wearableController.js:159-268](file://backend/controllers/wearableController.js#L159-L268)
- [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)

### Socket.IO Connection Issues
Systematic debugging:
- Confirm server listens on expected port and emits connect/disconnect logs.
- Ensure client connects with proper Authorization header.
- Verify reconnection policy and retry attempts.
- Check firewall/CORS policies blocking WebSocket upgrades.

References:
- Server connection handler: [server.js:28-33](file://backend/server.js#L28-L33)
- Test suite client configuration: [testWearableIntegration.js:220-227](file://backend/scripts/testWearableIntegration.js#L220-L227)

**Section sources**
- [server.js:28-33](file://backend/server.js#L28-L33)
- [testWearableIntegration.js:220-227](file://backend/scripts/testWearableIntegration.js#L220-L227)

### API Endpoint Failures
Systematic debugging:
- Use health endpoint to confirm backend responsiveness.
- Validate route protection and authorization logic.
- Check rate limits if receiving throttling behavior.
- Inspect error responses for validation messages.

References:
- Health endpoint: [server.js:67-73](file://backend/server.js#L67-L73)
- Route protections: [wearableRoutes.js:14-23](file://backend/routes/wearableRoutes.js#L14-L23)
- Error handler behavior: [errorHandler.js:8-24](file://backend/middleware/errorHandler.js#L8-L24)

**Section sources**
- [server.js:67-73](file://backend/server.js#L67-L73)
- [wearableRoutes.js:14-23](file://backend/routes/wearableRoutes.js#L14-L23)
- [errorHandler.js:8-24](file://backend/middleware/errorHandler.js#L8-L24)

### Data Validation Errors
Systematic debugging:
- Confirm required fields present in ingestion payload.
- Validate numeric ranges and nested objects (e.g., bloodPressure).
- Check controller defaults and null handling for optional fields.
- Review audit logs for request metadata if enabled.

References:
- Ingest payload validation: [wearableController.js:76-86](file://backend/controllers/wearableController.js#L76-L86)
- Data defaults and optional fields: [wearableController.js:89-107](file://backend/controllers/wearableController.js#L89-L107)
- Audit logger utility: [auditLogger.js:7-42](file://backend/utils/auditLogger.js#L7-L42)

**Section sources**
- [wearableController.js:76-86](file://backend/controllers/wearableController.js#L76-L86)
- [wearableController.js:89-107](file://backend/controllers/wearableController.js#L89-L107)
- [auditLogger.js:7-42](file://backend/utils/auditLogger.js#L7-L42)

## Testing Procedures

### Official Test Suite: testWearableIntegration.js
End-to-end verification steps:
1. Prerequisites
   - Backend running on default port.
   - Valid JWT token for a patient account.
   - Patient ID for testing.

2. Execution
   - Navigate to backend directory and install dependencies.
   - Run the script with token and optional patient ID.

3. Expected Outcomes
   - Ingest test: success message and ingested data fields.
   - Latest fetch: returns latest record with vitals and timestamp.
   - History fetch: returns count and sample records within hours/limit.
   - Socket.IO listener: connects and receives wearable_update events during the 30-second session.

4. Step-by-step execution
   - Ingest wearable data.
   - Wait briefly for persistence.
   - Fetch latest data.
   - Fetch history with hours and limit parameters.
   - Start Socket.IO listener and observe events.

References:
- Script usage and orchestration: [testWearableIntegration.js:11-295](file://backend/scripts/testWearableIntegration.js#L11-L295)
- API definitions and expected responses: [WEARABLE_INTEGRATION.md:150-178](file://WEARABLE_INTEGRATION.md#L150-L178)

**Section sources**
- [testWearableIntegration.js:11-295](file://backend/scripts/testWearableIntegration.js#L11-L295)
- [WEARABLE_INTEGRATION.md:150-178](file://WEARABLE_INTEGRATION.md#L150-L178)

### Authentication Smoke Test
Purpose:
- Verify backend health endpoint and basic auth registration/login flow.

Execution:
- Run the auth smoke test script to check health, register (if needed), and login.

Expected outcomes:
- Health check returns success.
- Registration either succeeds or reports “already exists”.
- Login returns success with token and user details.

References:
- Auth smoke test: [authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)

**Section sources**
- [authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)

### Performance Testing Methodologies
High-volume ingestion scenarios:
- Load generator: Simulate multiple devices sending data every 30–60 seconds.
- Metrics to track: throughput (requests/sec), latency (p50/p95), error rates, Socket.IO event delivery.
- Environment tuning: Increase rate limit window or scale out instances; enable Redis caching for latest queries.
- Database optimization: Ensure proper indexing on patient + timestamp and synced fields.

[No sources needed since this section provides general guidance]

## Monitoring and Logging Strategies
Production readiness:
- Health endpoint: Regularly poll /health to detect downtime.
- Centralized logs: Aggregate backend logs and Socket.IO events.
- Audit trail: Use auditLogger to capture user actions and resource access.
- Error tracking: Leverage global error handler for structured error responses.
- Redis health: Startup checks confirm connectivity; surface failures in monitoring.

References:
- Health endpoint: [server.js:67-73](file://backend/server.js#L67-L73)
- Audit logger: [auditLogger.js:7-42](file://backend/utils/auditLogger.js#L7-L42)
- Error handler: [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)
- Redis health check: [server.js:86-97](file://backend/server.js#L86-L97)

**Section sources**
- [server.js:67-73](file://backend/server.js#L67-L73)
- [auditLogger.js:7-42](file://backend/utils/auditLogger.js#L7-L42)
- [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)
- [server.js:86-97](file://backend/server.js#L86-L97)

## Diagnostic Tools and Scripts
- System requirements checker: Validates Docker, Node.js, Python, ports, and required files.
- Quick start script: Builds and starts all services with Docker Compose.
- Wearable integration test: Full end-to-end verification of ingestion, retrieval, history, and real-time updates.
- Auth smoke test: Confirms backend health and login flow.

References:
- System check: [check-system.ps1:1-144](file://check-system.ps1#L1-L144)
- Quick start: [start.ps1:1-43](file://start.ps1#L1-L43)
- Integration test: [testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)
- Auth smoke test: [authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)

**Section sources**
- [check-system.ps1:1-144](file://check-system.ps1#L1-L144)
- [start.ps1:1-43](file://start.ps1#L1-L43)
- [testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)
- [authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)

## FAQ
Q: Why am I getting “No recent wearable data found”?
- Ensure the patient ID is correct and data was ingested within the last 24 hours.

Q: Why does Socket.IO not receive updates?
- Verify client connection and that wearable data is being ingested; ensure CORS is enabled.

Q: How often can devices send data?
- Up to ~100 requests per 10 minutes per token, suitable for typical wearable cadence.

Q: How do I test authentication quickly?
- Use the auth smoke test to validate health, registration, and login.

Q: Where are wearable records stored?
- In the WearableData collection with time-series indexing on patient and timestamp.

Q: How do I monitor backend health?
- Poll the /health endpoint and review centralized logs.

Q: Can I restrict updates to specific patients in production?
- Consider Socket.IO rooms keyed by patient ID for targeted broadcasting.

References:
- Troubleshooting guidance: [WEARABLE_INTEGRATION.md:474-491](file://WEARABLE_INTEGRATION.md#L474-L491)
- Rate limiting: [server.js:49-53](file://backend/server.js#L49-L53)
- Auth smoke test: [authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)
- WearableData schema: [WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)
- Health endpoint: [server.js:67-73](file://backend/server.js#L67-L73)
- Socket.IO rooms suggestion: [WEARABLE_INTEGRATION.md:455-470](file://WEARABLE_INTEGRATION.md#L455-L470)

**Section sources**
- [WEARABLE_INTEGRATION.md:474-491](file://WEARABLE_INTEGRATION.md#L474-L491)
- [server.js:49-53](file://backend/server.js#L49-L53)
- [authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)
- [WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)
- [server.js:67-73](file://backend/server.js#L67-L73)
- [WEARABLE_INTEGRATION.md:455-470](file://WEARABLE_INTEGRATION.md#L455-L470)

## Conclusion
This guide consolidates actionable troubleshooting, systematic debugging, and comprehensive testing for wearable device integration. By following the documented procedures—covering authentication, connectivity, data validation, Socket.IO diagnostics, and performance strategies—you can reliably validate and operate the integration in development and production environments. Use the official test suite and diagnostic scripts to automate verification and maintain high availability.