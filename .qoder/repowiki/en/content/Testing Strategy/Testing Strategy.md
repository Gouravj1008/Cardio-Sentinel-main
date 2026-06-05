# Testing Strategy

<cite>
**Referenced Files in This Document**
- [authSmokeTest.js](file://backend/scripts/authSmokeTest.js)
- [testWearableIntegration.js](file://backend/scripts/testWearableIntegration.js)
- [test-auth.ps1](file://test-auth.ps1)
- [authController.js](file://backend/controllers/authController.js)
- [wearableController.js](file://backend/controllers/wearableController.js)
- [authRoutes.js](file://backend/routes/authRoutes.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [auth.js](file://backend/middleware/auth.js)
- [User.js](file://backend/models/User.js)
- [WearableData.js](file://backend/models/WearableData.js)
- [server.js](file://backend/server.js)
- [docker-compose.yml](file://docker-compose.yml)
- [backend/package.json](file://backend/package.json)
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
This document defines a comprehensive testing strategy for the Cardio-Sentinel platform. It covers unit, integration, and end-to-end (E2E) testing approaches, with dedicated sections for authentication smoke tests, wearable device integration testing, and API endpoint validation. It also outlines framework setup, test data management, automated pipelines, and guidance for testing real-time communication, WebSocket events, and machine learning model integration. Additional guidance addresses performance, load, and scalability testing, plus troubleshooting and best practices for healthcare applications including privacy, anonymization, and regulatory compliance in testing environments.

## Project Structure
The testing strategy spans multiple layers:
- Backend API and real-time services (Express, Socket.IO)
- Wearable data ingestion and retrieval
- Authentication and authorization
- Machine learning service integration
- Containerized local environment via Docker Compose

```mermaid
graph TB
subgraph "Local Environment"
DC["Docker Compose"]
Mongo["MongoDB"]
Redis["Redis"]
ML["ML Service"]
BE["Backend API"]
FE["Frontend"]
end
DC --> Mongo
DC --> Redis
DC --> ML
DC --> BE
DC --> FE
BE --> Mongo
BE --> Redis
BE --> ML
FE --> BE
```

**Diagram sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

**Section sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

## Core Components
- Authentication endpoints: registration, login, and profile retrieval.
- Wearable data endpoints: ingest, latest, history, and update.
- Real-time telemetry and wearable updates via Socket.IO.
- Middleware for JWT-based protection and role-based authorization.
- Models for User and WearableData.

Key testing entry points:
- Authentication smoke tests via Node.js and PowerShell scripts.
- Wearable integration tests via a Node.js CLI script exercising ingestion, retrieval, and Socket.IO events.
- Health checks and readiness probes orchestrated by Docker Compose.

**Section sources**
- [authController.js:12-125](file://backend/controllers/authController.js#L12-L125)
- [wearableController.js:4-222](file://backend/controllers/wearableController.js#L4-L222)
- [authRoutes.js:1-13](file://backend/routes/authRoutes.js#L1-L13)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)
- [test-auth.ps1:1-87](file://test-auth.ps1#L1-L87)
- [testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)

## Architecture Overview
The testing architecture leverages:
- Local containers for backend, MongoDB, Redis, and ML service.
- CLI scripts for smoke and integration tests.
- Socket.IO for real-time telemetry and wearable updates.
- Express routes protected by JWT and role-based authorization.

```mermaid
graph TB
subgraph "Test Clients"
TS["authSmokeTest.js"]
TWS["testWearableIntegration.js"]
TPS["test-auth.ps1"]
end
subgraph "Backend"
SRV["server.js"]
AUTH_R["authRoutes.js"]
WEAR_R["wearableRoutes.js"]
AUTH_M["auth.js"]
CTRL_A["authController.js"]
CTRL_W["wearableController.js"]
end
subgraph "Data & Services"
DB["MongoDB"]
CACHE["Redis"]
ML["ML Service"]
WS["Socket.IO"]
end
TS --> AUTH_R
TPS --> AUTH_R
TWS --> WEAR_R
AUTH_R --> AUTH_M --> CTRL_A
WEAR_R --> AUTH_M --> CTRL_W
SRV --> WS
SRV --> DB
SRV --> CACHE
SRV --> ML
```

**Diagram sources**
- [server.js:1-130](file://backend/server.js#L1-L130)
- [authRoutes.js:1-13](file://backend/routes/authRoutes.js#L1-L13)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [authController.js:1-125](file://backend/controllers/authController.js#L1-L125)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

## Detailed Component Analysis

### Authentication Smoke Tests
Objectives:
- Verify backend health endpoint.
- Register a test user (idempotent).
- Authenticate and validate returned token and user claims.
- Validate client-side PowerShell script behavior.

Execution:
- Node.js script performs health check, optional registration, and login.
- PowerShell script waits for backend readiness, then registers and logs in.

```mermaid
sequenceDiagram
participant Test as "authSmokeTest.js"
participant API as "Auth Routes"
participant Ctrl as "authController.js"
participant DB as "MongoDB User Model"
Test->>API : GET /api/health
API-->>Test : 200 OK
Test->>API : POST /api/auth/register
API->>Ctrl : register()
Ctrl->>DB : create user
Ctrl-->>API : {success, token, user}
API-->>Test : 201/400
Test->>API : POST /api/auth/login
API->>Ctrl : login()
Ctrl->>DB : find user + compare password
Ctrl-->>API : {success, token, user}
API-->>Test : 200/401
```

**Diagram sources**
- [authSmokeTest.js:7-55](file://backend/scripts/authSmokeTest.js#L7-L55)
- [authController.js:12-108](file://backend/controllers/authController.js#L12-L108)
- [authRoutes.js:1-13](file://backend/routes/authRoutes.js#L1-L13)
- [User.js:1-71](file://backend/models/User.js#L1-L71)

**Section sources**
- [authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)
- [test-auth.ps1:1-87](file://test-auth.ps1#L1-L87)
- [authController.js:12-108](file://backend/controllers/authController.js#L12-L108)
- [authRoutes.js:1-13](file://backend/routes/authRoutes.js#L1-L13)
- [User.js:1-71](file://backend/models/User.js#L1-L71)

### Wearable Device Integration Testing
Objectives:
- Ingest wearable data from a device.
- Retrieve latest wearable data.
- Retrieve historical wearable data.
- Observe real-time Socket.IO wearable updates.

Execution:
- Node.js script accepts Bearer token and patient ID.
- Exercises POST /api/wearable/ingest, GET /api/wearable/latest/:patientId, GET /api/wearable/history/:patientId.
- Subscribes to Socket.IO events for wearable updates.

```mermaid
sequenceDiagram
participant Test as "testWearableIntegration.js"
participant API as "Wearable Routes"
participant Ctrl as "wearableController.js"
participant DB as "MongoDB WearableData Model"
participant WS as "Socket.IO Server"
Test->>API : POST /api/wearable/ingest
API->>Ctrl : ingestWearableData()
Ctrl->>DB : save WearableData
Ctrl->>WS : emit "wearable_update"
WS-->>Test : real-time event
API-->>Test : 201/400
Test->>API : GET /api/wearable/latest/ : patientId
API->>Ctrl : getLatestWearableData()
Ctrl->>DB : findOne latest
API-->>Test : 200/404
Test->>API : GET /api/wearable/history/ : patientId?hours=24&limit=10
API->>Ctrl : getWearableHistory()
Ctrl->>DB : find history
API-->>Test : 200/500
```

**Diagram sources**
- [testWearableIntegration.js:36-295](file://backend/scripts/testWearableIntegration.js#L36-L295)
- [wearableController.js:9-222](file://backend/controllers/wearableController.js#L9-L222)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [server.js:20-48](file://backend/server.js#L20-L48)

**Section sources**
- [testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)
- [wearableController.js:4-222](file://backend/controllers/wearableController.js#L4-L222)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [server.js:20-48](file://backend/server.js#L20-L48)

### API Endpoint Validation Procedures
- Health: GET /health
- Auth: POST /api/auth/register, POST /api/auth/login, GET /api/auth/me
- Wearable: POST /api/wearable/ingest, GET /api/wearable/latest/:patientId, GET /api/wearable/history/:patientId, PUT /api/wearable/:wearableId

Validation checklist:
- Status codes (2xx/4xx/5xx) and response shape.
- Authorization headers and roles enforced.
- Data validation and sanitization.
- Error propagation via centralized error handler.

**Section sources**
- [server.js:78-88](file://backend/server.js#L78-L88)
- [authRoutes.js:1-13](file://backend/routes/authRoutes.js#L1-L13)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [auth.js:5-42](file://backend/middleware/auth.js#L5-L42)

### Testing Framework Setup
- Node.js scripts for smoke and integration tests.
- PowerShell script for authentication workflow verification.
- Docker Compose for local environment orchestration.
- Scripts invoked via npm/yarn or direct Node invocation.

Recommended additions:
- Unit testing with Jest/Mocha for controllers and services.
- Integration testing with Supertest against Express routes.
- E2E testing with Playwright/Cypress for frontend flows.
- Socket.IO testing with socket.io-client and mock server.

**Section sources**
- [backend/package.json:7-11](file://backend/package.json#L7-L11)
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

### Test Data Management
- Use deterministic test users and wearable records.
- Seed initial data via scripts or fixtures.
- Anonymize PII in test data; avoid real patient identifiers.
- Scope test data to ephemeral containers/volumes.

**Section sources**
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)

### Automated Testing Pipelines
- CI jobs:
  - Install dependencies and start services via Docker Compose.
  - Run health checks and authentication smoke tests.
  - Execute integration tests for wearable endpoints.
  - Validate Socket.IO event delivery.
- Artifacts: logs, screenshots (for E2E), coverage reports (unit).

**Section sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)
- [testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)

### Real-Time Communication and WebSocket Events
Guidelines:
- Verify connection establishment and disconnection handling.
- Subscribe to wearable_update and telemetry_update events.
- Validate payload structure and field presence.
- Simulate multiple clients and concurrent emissions.
- Use timeouts and reconnection strategies in tests.

```mermaid
flowchart TD
Start(["Connect to Socket.IO"]) --> Join["Join rooms if applicable"]
Join --> Listen["Listen for 'wearable_update' and 'telemetry_update'"]
Listen --> Validate{"Validate payload fields"}
Validate --> |Pass| Record["Record event metrics"]
Validate --> |Fail| LogErr["Log validation error"]
Record --> Reconnect{"Reconnection attempts?"}
LogErr --> Reconnect
Reconnect --> |Yes| Retry["Retry connection"]
Reconnect --> |No| End(["Disconnect"])
```

**Diagram sources**
- [server.js:20-48](file://backend/server.js#L20-L48)
- [testWearableIntegration.js:216-255](file://backend/scripts/testWearableIntegration.js#L216-L255)

**Section sources**
- [server.js:20-48](file://backend/server.js#L20-L48)
- [testWearableIntegration.js:216-255](file://backend/scripts/testWearableIntegration.js#L216-L255)

### Machine Learning Model Integration Testing
Guidelines:
- Validate ML service availability via health checks.
- Send representative wearable data payloads to ML service.
- Assert model response format and thresholds.
- Test error handling for invalid inputs and service outages.
- Mock ML service in CI for deterministic unit tests.

**Section sources**
- [docker-compose.yml:34-46](file://docker-compose.yml#L34-L46)

## Dependency Analysis
- Controllers depend on models and middleware for validation and authorization.
- Routes depend on controllers and middleware.
- Server initializes Socket.IO and attaches it to app for controller emission.
- Docker Compose orchestrates inter-service dependencies.

```mermaid
graph LR
R_AUTH["authRoutes.js"] --> M_AUTH["auth.js"]
R_AUTH --> C_AUTH["authController.js"]
R_WEAR["wearableRoutes.js"] --> M_AUTH
R_WEAR --> C_WEAR["wearableController.js"]
S["server.js"] --> R_AUTH
S --> R_WEAR
S --> IO["Socket.IO"]
C_AUTH --> M_USER["User.js"]
C_WEAR --> M_WD["WearableData.js"]
```

**Diagram sources**
- [authRoutes.js:1-13](file://backend/routes/authRoutes.js#L1-L13)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [authController.js:1-125](file://backend/controllers/authController.js#L1-L125)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)

**Section sources**
- [authController.js:1-125](file://backend/controllers/authController.js#L1-L125)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [server.js:1-130](file://backend/server.js#L1-L130)

## Performance Considerations
- Load testing:
  - Use k6/JMeter to simulate concurrent ingestions and retrievals.
  - Measure latency for /api/wearable/ingest and /api/wearable/history.
  - Validate Socket.IO throughput under concurrent clients.
- Scalability:
  - Horizontal scaling of backend replicas behind a load balancer.
  - Redis for caching frequent queries; monitor hit rates.
  - MongoDB sharding for time-series WearableData growth.
- Observability:
  - Monitor CPU/memory/network per container.
  - Track error rates and response times across endpoints.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Backend not ready:
  - Use health check endpoint before running tests.
  - Inspect Docker Compose logs for startup failures.
- Authentication failures:
  - Confirm JWT secret and expiration settings.
  - Validate user creation and password hashing.
- Wearable ingestion errors:
  - Verify required fields and data types.
  - Check Socket.IO connection and event emission.
- Socket.IO connectivity:
  - Ensure CORS configuration allows client origin.
  - Validate Bearer token header for protected channels.

**Section sources**
- [server.js:78-88](file://backend/server.js#L78-L88)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

## Conclusion
The Cardio-Sentinel testing strategy combines health checks, authentication smoke tests, wearable integration tests, and real-time validations. By leveraging Docker Compose for environment orchestration and extending with unit/integration/E2E frameworks, teams can ensure reliability, performance, and compliance. Adhering to privacy and regulatory best practices in testing environments is essential for healthcare systems.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### API Reference for Testing
- GET /api/health
- POST /api/auth/register
- POST /api/auth/login
- GET /api/auth/me
- POST /api/wearable/ingest
- GET /api/wearable/latest/:patientId
- GET /api/wearable/history/:patientId?hours=&limit=
- PUT /api/wearable/:wearableId

**Section sources**
- [server.js:78-88](file://backend/server.js#L78-L88)
- [authRoutes.js:1-13](file://backend/routes/authRoutes.js#L1-L13)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)

### Test Environment Setup Checklist
- Start services with Docker Compose.
- Export required environment variables (JWT secret, ports).
- Run health checks and authentication smoke tests.
- Execute wearable integration tests with a valid Bearer token and patient ID.
- Validate Socket.IO event reception.

**Section sources**
- [docker-compose.yml:48-69](file://docker-compose.yml#L48-L69)
- [authSmokeTest.js:3-5](file://backend/scripts/authSmokeTest.js#L3-L5)
- [testWearableIntegration.js:17-26](file://backend/scripts/testWearableIntegration.js#L17-L26)