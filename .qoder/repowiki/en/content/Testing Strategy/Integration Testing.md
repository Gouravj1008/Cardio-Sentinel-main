# Integration Testing

<cite>
**Referenced Files in This Document**
- [docker-compose.yml](file://docker-compose.yml)
- [SETUP.md](file://SETUP.md)
- [backend/server.js](file://backend/server.js)
- [backend/config/database.js](file://backend/config/database.js)
- [backend/middleware/auth.js](file://backend/middleware/auth.js)
- [backend/controllers/authController.js](file://backend/controllers/authController.js)
- [backend/controllers/wearableController.js](file://backend/controllers/wearableController.js)
- [backend/controllers/alertController.js](file://backend/controllers/alertController.js)
- [backend/routes/authRoutes.js](file://backend/routes/authRoutes.js)
- [backend/routes/wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [backend/routes/alertRoutes.js](file://backend/routes/alertRoutes.js)
- [backend/models/User.js](file://backend/models/User.js)
- [backend/models/WearableData.js](file://backend/models/WearableData.js)
- [backend/services/alertService.js](file://backend/services/alertService.js)
- [backend/scripts/authSmokeTest.js](file://backend/scripts/authSmokeTest.js)
- [backend/scripts/testWearableIntegration.js](file://backend/scripts/testWearableIntegration.js)
- [backend/utils/seed.js](file://backend/utils/seed.js)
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
This document provides comprehensive integration testing guidance for the Cardio-Sentinel platform. It covers:
- API endpoint testing for authentication, wearable data ingestion, alerts, and dashboard telemetry
- Database connectivity and transaction validation against MongoDB
- Inter-service communication between backend, ML service, and Redis caching
- Wearable device integration testing with real-time streaming and WebSocket event handling
- End-to-end data pipeline validation from device ingestion through analytics to alert generation
- Test environment setup, test data management, and cleanup strategies
- External API and third-party dependency testing

## Project Structure
The integration test landscape spans backend services, Docker orchestration, and supporting utilities. The primary runtime stack includes:
- Backend API server with Express and Socket.IO
- MongoDB for persistence
- Redis for caching and optional session storage
- ML service for analytics and risk scoring
- Frontend React application

```mermaid
graph TB
subgraph "Docker Compose"
MONGO["MongoDB :27017"]
REDIS["Redis :6379"]
ML["ML Service :8000"]
BACKEND["Backend API :5000"]
FRONTEND["Frontend :5173"]
end
FRONTEND --> BACKEND
BACKEND --> MONGO
BACKEND --> REDIS
BACKEND --> ML
```

**Diagram sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

**Section sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [SETUP.md:18-60](file://SETUP.md#L18-L60)

## Core Components
Key integration testing areas and their responsibilities:
- Authentication and authorization: JWT-based protected routes, role-based access control
- Wearable data ingestion: device data ingestion, retrieval of latest and historical data, real-time streaming via Socket.IO
- Alerts and analytics: risk evaluation and alert creation based on AI analysis
- Database: MongoDB connectivity, model schemas, and seed/cleanup utilities
- Middleware: authentication guard and authorization enforcement
- Services: ML service integration for risk scoring and alert generation

**Section sources**
- [backend/controllers/authController.js:1-125](file://backend/controllers/authController.js#L1-L125)
- [backend/middleware/auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [backend/controllers/wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [backend/controllers/alertController.js:1-45](file://backend/controllers/alertController.js#L1-L45)
- [backend/services/alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [backend/models/WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [backend/models/User.js:1-71](file://backend/models/User.js#L1-L71)
- [backend/server.js:1-130](file://backend/server.js#L1-L130)

## Architecture Overview
The integration testing architecture focuses on validating end-to-end flows across backend, database, cache, and ML service.

```mermaid
sequenceDiagram
participant Client as "Client App"
participant AuthAPI as "Auth API"
participant WearableAPI as "Wearable API"
participant AlertAPI as "Alert API"
participant DB as "MongoDB"
participant Cache as "Redis"
participant ML as "ML Service"
Client->>AuthAPI : POST /api/auth/register
Client->>AuthAPI : POST /api/auth/login
AuthAPI-->>Client : {token}
Client->>WearableAPI : POST /api/wearable/ingest (with Bearer)
WearableAPI->>DB : Save WearableData
WearableAPI-->>Client : {success : true}
WearableAPI-->>Client/WebSocket : emit wearable_update
Client->>AlertAPI : GET /api/alerts (with Bearer)
AlertAPI->>DB : Find Alerts for doctor
AlertAPI-->>Client : {data : [alerts]}
Client->>ML : POST /analyze (optional)
ML-->>Client : {riskScore, metadata}
```

**Diagram sources**
- [backend/server.js:1-130](file://backend/server.js#L1-L130)
- [backend/controllers/authController.js:1-125](file://backend/controllers/authController.js#L1-L125)
- [backend/controllers/wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [backend/controllers/alertController.js:1-45](file://backend/controllers/alertController.js#L1-L45)
- [backend/models/WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [backend/models/User.js:1-71](file://backend/models/User.js#L1-L71)

## Detailed Component Analysis

### Authentication and Authorization Testing
Objectives:
- Verify JWT token generation and validation
- Confirm protected routes enforce authorization
- Validate role-based access control for endpoints

Key flows and validations:
- Registration endpoint creates a user and returns a token
- Login endpoint validates credentials and returns a token
- Protected routes require a valid Bearer token
- Role-based authorization restricts access to specific endpoints

```mermaid
sequenceDiagram
participant Test as "Integration Test"
participant AuthCtrl as "authController"
participant UserModel as "User Model"
participant JWT as "JWT"
participant MW as "auth Middleware"
Test->>AuthCtrl : POST /api/auth/register
AuthCtrl->>UserModel : Create user
AuthCtrl->>JWT : sign({id})
AuthCtrl-->>Test : {token,user}
Test->>AuthCtrl : POST /api/auth/login
AuthCtrl->>UserModel : findOne(email)
AuthCtrl->>JWT : verify(token)
AuthCtrl-->>Test : {token,user}
Test->>MW : Call protected route
MW->>JWT : verify(token)
MW->>UserModel : findById(decoded.id)
MW-->>Test : Allow or deny
```

**Diagram sources**
- [backend/controllers/authController.js:1-125](file://backend/controllers/authController.js#L1-L125)
- [backend/middleware/auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [backend/models/User.js:1-71](file://backend/models/User.js#L1-L71)

Practical testing examples:
- Use the smoke test script to validate registration and login flows and capture token for subsequent tests
- Validate unauthorized access attempts (missing/expired tokens) and role violations
- Confirm that protected routes return appropriate 401/403 responses

**Section sources**
- [backend/scripts/authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)
- [backend/controllers/authController.js:1-125](file://backend/controllers/authController.js#L1-L125)
- [backend/middleware/auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [backend/routes/authRoutes.js:1-13](file://backend/routes/authRoutes.js#L1-L13)

### Wearable Device Integration Testing
Objectives:
- Validate wearable data ingestion pipeline
- Confirm retrieval of latest and historical data
- Validate real-time Socket.IO event emission and consumption
- Simulate device data streams and verify downstream analytics and alerts

End-to-end ingestion flow:
- Ingest wearable data via POST /api/wearable/ingest
- Retrieve latest data via GET /api/wearable/latest/:patientId
- Retrieve history via GET /api/wearable/history/:patientId
- Observe real-time wearable_update events over Socket.IO

```mermaid
sequenceDiagram
participant Device as "Wearable Device"
participant Script as "testWearableIntegration.js"
participant API as "wearableController"
participant DB as "WearableData Model"
participant WS as "Socket.IO Server"
Device->>Script : Send device payload
Script->>API : POST /api/wearable/ingest
API->>DB : save(wearable)
API-->>Script : {success : true,data}
API-->>WS : emit wearable_update
WS-->>Script : wearable_update event
Script->>API : GET /api/wearable/latest/ : patientId
API->>DB : findOne({patient, synced, recent})
API-->>Script : {data}
Script->>API : GET /api/wearable/history/ : patientId?hours=24&limit=10
API->>DB : find({patient, timeframe})
API-->>Script : {count,data}
```

**Diagram sources**
- [backend/scripts/testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)
- [backend/controllers/wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [backend/models/WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [backend/server.js:1-130](file://backend/server.js#L1-L130)

Validation checklist:
- Ingestion: confirm successful creation and returned fields
- Latest data: verify presence of recent synced records within 24 hours
- History: validate pagination and time-window filtering
- Real-time events: ensure wearable_update events are emitted and received

**Section sources**
- [backend/scripts/testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)
- [backend/controllers/wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [backend/routes/wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)

### Alerts and Analytics Pipeline Testing
Objectives:
- Validate risk evaluation and alert creation
- Confirm doctor-specific alert retrieval
- Integrate ML service risk scores into alert generation

```mermaid
flowchart TD
Start(["Start"]) --> Ingest["Device Data Ingested"]
Ingest --> MLCall["Call ML Service for Analysis"]
MLCall --> Risk{"Risk Score Available?"}
Risk --> |No| Skip["Skip Alert Creation"]
Risk --> |Yes| Eval["Evaluate Risk Thresholds"]
Eval --> Severity{"Severity Level"}
Severity --> |Critical| CreateCritical["Create Critical Alert"]
Severity --> |Warning| CreateWarning["Create Warning Alert"]
Severity --> |Info| CreateInfo["Create Info Alert"]
CreateCritical --> DBWrite["Persist Alert in DB"]
CreateWarning --> DBWrite
CreateInfo --> DBWrite
DBWrite --> Notify["Notify Doctor via Alerts API"]
Skip --> End(["End"])
Notify --> End
```

**Diagram sources**
- [backend/services/alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [backend/controllers/alertController.js:1-45](file://backend/controllers/alertController.js#L1-L45)
- [backend/models/WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)

Validation checklist:
- Risk thresholds: verify critical, warning, and info alert categories
- Alert retrieval: ensure doctor can fetch alerts and mark as read
- Metadata inclusion: confirm risk score and action requirement flags

**Section sources**
- [backend/services/alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [backend/controllers/alertController.js:1-45](file://backend/controllers/alertController.js#L1-L45)
- [backend/routes/alertRoutes.js:1-11](file://backend/routes/alertRoutes.js#L1-L11)

### Database Connectivity and Transactions
Objectives:
- Validate MongoDB connectivity and schema compliance
- Confirm write/read transactions and time-series queries
- Manage test data lifecycle and cleanup

Key validations:
- Connection: ensure database.js connects to MONGODB_URI and handles offline mode gracefully
- Schema: verify WearableData and User schemas align with ingestion and auth flows
- Transactions: confirm atomic writes during ingestion and safe reads for latest/history
- Cleanup: use seed.js to reset test data and maintain isolation

```mermaid
erDiagram
USER {
ObjectId _id PK
string email UK
string role
string name
string phone
}
WEARABLE_DATA {
ObjectId _id PK
ObjectId patient FK
string deviceId
string deviceType
date timestamp
number heartRate
number steps
number caloriesBurned
number sleepDuration
number activeMinutes
number bloodPressure_systolic
number bloodPressure_diastolic
number bloodSugar
number oxygenLevel
boolean synced
}
USER ||--o{ WEARABLE_DATA : "has"
```

**Diagram sources**
- [backend/models/User.js:1-71](file://backend/models/User.js#L1-L71)
- [backend/models/WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)

**Section sources**
- [backend/config/database.js:1-24](file://backend/config/database.js#L1-L24)
- [backend/models/User.js:1-71](file://backend/models/User.js#L1-L71)
- [backend/models/WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [backend/utils/seed.js:1-68](file://backend/utils/seed.js#L1-L68)

### Inter-Service Communication Testing
Objectives:
- Validate backend-to-ML service integration
- Confirm Redis availability and health checks
- Ensure WebSocket telemetry and event propagation

Key validations:
- ML service: verify health and response to analysis requests
- Redis: confirm connectivity and basic set/get operations
- WebSocket: ensure telemetry and wearable_update events propagate

**Section sources**
- [backend/server.js:1-130](file://backend/server.js#L1-L130)
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

## Dependency Analysis
Inter-service dependencies and their impact on integration testing:

```mermaid
graph LR
BACKEND["Backend API"] --> MONGO["MongoDB"]
BACKEND --> REDIS["Redis"]
BACKEND --> ML["ML Service"]
FRONTEND["Frontend"] --> BACKEND
WS["Socket.IO"] --> BACKEND
```

**Diagram sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [backend/server.js:1-130](file://backend/server.js#L1-L130)

Testing implications:
- Backend requires MongoDB and Redis to be healthy before startup
- ML service must be reachable for analytics-dependent flows
- WebSocket events rely on backend’s Socket.IO setup and token-based headers

**Section sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [backend/server.js:1-130](file://backend/server.js#L1-L130)

## Performance Considerations
- Rate limiting: Express rate limiter is enabled; design tests to avoid throttling
- Timeouts: Use appropriate timeouts for API calls and Socket.IO listeners
- Concurrency: When simulating multiple devices, stagger requests to prevent contention
- Caching: Redis health checks occur during startup; monitor cache hit rates in analytics-heavy scenarios

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common integration testing issues and resolutions:
- Backend not starting: verify MongoDB and Redis health; check logs for startup failures
- Authentication failures: confirm JWT_SECRET correctness and token validity
- Wearable ingestion errors: validate patientId and required fields; inspect Socket.IO connection headers
- Alert retrieval issues: ensure doctor role and proper authorization headers
- Database connectivity: use Docker health checks and direct CLI tools to diagnose connectivity

Operational commands:
- View logs for all services or specific services
- Restart services individually
- Stop and remove volumes for clean state resets

**Section sources**
- [SETUP.md:249-323](file://SETUP.md#L249-L323)
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

## Conclusion
This integration testing guide provides a structured approach to validate the Cardio-Sentinel platform end-to-end. By focusing on authentication, wearable ingestion, real-time streaming, alerts, database transactions, and inter-service communication, teams can ensure reliable operation across environments. Use the provided scripts and flows to automate and scale testing while maintaining data isolation and service health.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Test Environment Setup
Recommended setup steps:
- Use Docker Compose to provision MongoDB, Redis, ML service, backend, and frontend
- Configure environment variables for JWT, database URIs, and service URLs
- Seed test data for repeatable scenarios
- Run smoke tests to validate health and authentication flows

**Section sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [SETUP.md:149-186](file://SETUP.md#L149-L186)
- [backend/utils/seed.js:1-68](file://backend/utils/seed.js#L1-L68)

### Test Data Management and Cleanup
- Seed data: reset collections and insert predefined users and health records
- Cleanup: drop test collections between runs or after suites
- Isolation: use separate test patients and roles per test scenario

**Section sources**
- [backend/utils/seed.js:1-68](file://backend/utils/seed.js#L1-L68)

### External API and Third-Party Dependencies
- ML service: validate endpoint availability and response structure
- Redis: confirm connectivity and basic operations
- MongoDB: verify replica set or standalone connectivity

**Section sources**
- [backend/server.js:1-130](file://backend/server.js#L1-L130)
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)