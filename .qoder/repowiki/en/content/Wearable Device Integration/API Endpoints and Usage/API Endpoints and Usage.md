# API Endpoints and Usage

<cite>
**Referenced Files in This Document**
- [wearableController.js](file://backend/controllers/wearableController.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [WearableData.js](file://backend/models/WearableData.js)
- [auth.js](file://backend/middleware/auth.js)
- [errorHandler.js](file://backend/middleware/errorHandler.js)
- [server.js](file://backend/server.js)
- [User.js](file://backend/models/User.js)
- [testWearableIntegration.js](file://backend/scripts/testWearableIntegration.js)
- [WEARABLE_INTEGRATION.md](file://WEARABLE_INTEGRATION.md)
- [QUICKSTART_WEARABLE.md](file://QUICKSTART_WEARABLE.md)
- [API_REFERENCE.md](file://API_REFERENCE.md)
- [ARCHITECTURE_VISUAL.md](file://ARCHITECTURE_VISUAL.md)
- [package.json](file://backend/package.json)
- [database.js](file://backend/config/database.js)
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
This document provides comprehensive API documentation for wearable device integration endpoints. It covers the REST API specification for:
- POST /api/wearable/ingest (data ingestion)
- GET /api/wearable/latest/:patientId (real-time/latest data retrieval)
- GET /api/wearable/history/:patientId (historical time-series access)
- PUT /api/wearable/:wearableId (manual correction/editing)

It also documents authentication (Bearer tokens), error handling patterns, rate limiting, input validation, data formats, and testing strategies with mock data generation for development environments.

## Project Structure
The wearable integration spans backend routes, controller logic, middleware, models, server configuration, and test scripts. The frontend integrates real-time updates via Socket.IO and periodic polling for fallback.

```mermaid
graph TB
subgraph "Backend"
R["Routes<br/>wearableRoutes.js"]
C["Controller<br/>wearableController.js"]
M["Middleware<br/>auth.js"]
E["Error Handler<br/>errorHandler.js"]
S["Server<br/>server.js"]
MD["Model<br/>WearableData.js"]
U["Model<br/>User.js"]
end
subgraph "Frontend"
FE["LiveHealthInput.jsx<br/>(polling + Socket.IO)"]
end
subgraph "External"
DEV["Wearable Devices<br/>(Apple HealthKit, Google HC, Fitbit, Garmin)"]
DOC["Doctor Dashboard<br/>(Socket.IO)"]
end
DEV --> R
R --> C
C --> MD
C --> S
S --> FE
S --> DOC
M --> R
E --> S
U --> M
```

**Diagram sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [User.js:1-71](file://backend/models/User.js#L1-L71)

**Section sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [server.js:70-77](file://backend/server.js#L70-L77)

## Core Components
- Routes define four endpoints under /api/wearable with appropriate middleware protection and authorization roles.
- Controller enforces input validation, authorization checks, and emits Socket.IO events upon successful ingestion.
- Model defines the WearableData schema with indexed fields for efficient queries.
- Middleware handles JWT-based authentication and role-based authorization.
- Server initializes rate limiting, CORS, Helmet, and Socket.IO, and exposes routes.

Key implementation references:
- Routes: [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- Controller ingestion: [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- Controller latest: [wearableController.js:76-133](file://backend/controllers/wearableController.js#L76-L133)
- Controller history: [wearableController.js:139-185](file://backend/controllers/wearableController.js#L139-L185)
- Controller update: [wearableController.js:191-221](file://backend/controllers/wearableController.js#L191-L221)
- Model schema: [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- Auth middleware: [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- Server setup: [server.js:60-69](file://backend/server.js#L60-L69)

**Section sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [server.js:1-130](file://backend/server.js#L1-L130)

## Architecture Overview
The system supports two complementary delivery modes:
- Polling: Patient app periodically fetches latest data.
- Real-time: Device ingestion triggers immediate Socket.IO broadcast to all clients.

```mermaid
sequenceDiagram
participant Dev as "Wearable Device"
participant API as "Express Server"
participant Ctrl as "wearableController"
participant DB as "MongoDB"
participant IO as "Socket.IO"
participant FE as "Patient App"
participant Doc as "Doctor Dashboard"
Dev->>API : "POST /api/wearable/ingest"
API->>Ctrl : "ingestWearableData()"
Ctrl->>DB : "Save WearableData"
Ctrl->>IO : "emit('wearable_update', payload)"
IO-->>FE : "Receive 'wearable_update'"
IO-->>Doc : "Receive 'wearable_update'"
FE->>API : "GET /api/wearable/latest/ : patientId"
API->>Ctrl : "getLatestWearableData()"
Ctrl->>DB : "Find latest synced record (24h)"
DB-->>Ctrl : "Latest record"
Ctrl-->>FE : "200 OK with latest data"
Doc->>API : "GET /api/wearable/history/ : patientId?hours&limit"
API->>Ctrl : "getWearableHistory()"
Ctrl->>DB : "Find records in time window"
DB-->>Ctrl : "Array of records"
Ctrl-->>Doc : "200 OK with time-series"
```

**Diagram sources**
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [wearableController.js:76-133](file://backend/controllers/wearableController.js#L76-L133)
- [wearableController.js:139-185](file://backend/controllers/wearableController.js#L139-L185)
- [server.js:20-33](file://backend/server.js#L20-L33)

**Section sources**
- [WEARABLE_INTEGRATION.md:10-147](file://WEARABLE_INTEGRATION.md#L10-L147)
- [ARCHITECTURE_VISUAL.md:288-349](file://ARCHITECTURE_VISUAL.md#L288-L349)

## Detailed Component Analysis

### Endpoint: POST /api/wearable/ingest
- Purpose: Accept wearable data from devices/SDKs.
- Authentication: Bearer token required; protected by middleware.
- Authorization: Role-based; requires patient role for ingestion.
- Request body:
  - patientId: string (ObjectId)
  - deviceId: string (optional)
  - deviceType: enum ["smartwatch", "fitness-tracker", "bp-monitor", "glucometer"]
  - data: object containing supported vital fields
- Response:
  - 201 Created on success with saved record
  - Emits Socket.IO event "wearable_update" to all clients
- Validation:
  - Missing patientId or data triggers 400 Bad Request
  - Controller extracts and persists structured fields
- Error handling:
  - 500 Server Error on persistence failure

Supported data fields (subset):
- heartRate, steps, caloriesBurned, sleepDuration, activeMinutes
- bloodPressure (object with systolic and diastolic)
- bloodSugar, oxygenLevel, stressScore, skinTemp

```mermaid
flowchart TD
Start(["POST /api/wearable/ingest"]) --> Auth["Verify Bearer token"]
Auth --> ValidToken{"Token valid?"}
ValidToken --> |No| Err401["401 Unauthorized"]
ValidToken --> |Yes| CheckFields["Validate patientId and data"]
CheckFields --> ValidReq{"Required fields present?"}
ValidReq --> |No| Err400["400 Bad Request"]
ValidReq --> |Yes| Persist["Persist WearableData"]
Persist --> Emit["Emit 'wearable_update' via Socket.IO"]
Emit --> Resp201["201 Created with saved record"]
```

**Diagram sources**
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)

**Section sources**
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [WearableData.js:19-31](file://backend/models/WearableData.js#L19-L31)
- [API_REFERENCE.md:20-113](file://API_REFERENCE.md#L20-L113)

### Endpoint: GET /api/wearable/latest/:patientId
- Purpose: Retrieve the most recent wearable record for a given patient.
- Authentication: Bearer token required.
- Authorization: Allowed for the patient themselves or a doctor.
- Query parameters: None.
- Response:
  - 200 OK with selected fields mapped to response schema
  - 403 Forbidden if requester is neither the patient nor a doctor
  - 404 Not Found if no recent synced record exists within 24 hours
- Filtering:
  - synced=true and timestamp within last 24 hours

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Express Server"
participant Ctrl as "wearableController"
participant DB as "MongoDB"
Client->>API : "GET /api/wearable/latest/ : patientId"
API->>Ctrl : "getLatestWearableData()"
Ctrl->>Ctrl : "Authorize requester"
Ctrl->>DB : "findOne({ patient, synced : true, timestamp >= 24h })"
DB-->>Ctrl : "Latest record or null"
alt Found
Ctrl-->>Client : "200 OK with mapped fields"
else Not found
Ctrl-->>Client : "404 Not Found"
end
```

**Diagram sources**
- [wearableController.js:76-133](file://backend/controllers/wearableController.js#L76-L133)

**Section sources**
- [wearableController.js:76-133](file://backend/controllers/wearableController.js#L76-L133)
- [API_REFERENCE.md:115-191](file://API_REFERENCE.md#L115-L191)

### Endpoint: GET /api/wearable/history/:patientId
- Purpose: Retrieve time-series wearable data for charts/analysis.
- Authentication: Bearer token required.
- Authorization: Allowed for the patient themselves or a doctor.
- Query parameters:
  - hours: number (default 24)
  - limit: number (default 100)
- Response:
  - 200 OK with count, hours, and array of records
  - 403 Forbidden if unauthorized
- Filtering:
  - patient, timestamp within hours window, sorted descending, limited by limit

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Express Server"
participant Ctrl as "wearableController"
participant DB as "MongoDB"
Client->>API : "GET /api/wearable/history/ : patientId?hours&limit"
API->>Ctrl : "getWearableHistory()"
Ctrl->>Ctrl : "Authorize requester"
Ctrl->>DB : "find({ patient, timestamp >= hoursWindow }).sort(-timestamp).limit(limit)"
DB-->>Ctrl : "Array of records"
Ctrl-->>Client : "200 OK with count and data"
```

**Diagram sources**
- [wearableController.js:139-185](file://backend/controllers/wearableController.js#L139-L185)

**Section sources**
- [wearableController.js:139-185](file://backend/controllers/wearableController.js#L139-L185)
- [API_REFERENCE.md:193-276](file://API_REFERENCE.md#L193-L276)

### Endpoint: PUT /api/wearable/:wearableId
- Purpose: Allow manual correction/editing of wearable records (doctor/patient).
- Authentication: Bearer token required.
- Authorization: Allowed for doctor or patient.
- Request body:
  - data: object with fields to update (partial updates supported)
- Response:
  - 200 OK with updated record
  - 404 Not Found if wearableId does not exist
  - 500 Server Error on persistence failure

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Express Server"
participant Ctrl as "wearableController"
participant DB as "MongoDB"
Client->>API : "PUT /api/wearable/ : wearableId { data }"
API->>Ctrl : "updateWearableData()"
Ctrl->>DB : "findByIdAndUpdate(wearableId, { data }, { new : true, runValidators : true })"
DB-->>Ctrl : "Updated record or null"
alt Found
Ctrl-->>Client : "200 OK with updated record"
else Not found
Ctrl-->>Client : "404 Not Found"
end
```

**Diagram sources**
- [wearableController.js:191-221](file://backend/controllers/wearableController.js#L191-L221)

**Section sources**
- [wearableController.js:191-221](file://backend/controllers/wearableController.js#L191-L221)
- [API_REFERENCE.md:279-327](file://API_REFERENCE.md#L279-L327)

### Authentication and Authorization
- Authentication: Bearer JWT token required on all wearable endpoints.
- Authorization:
  - Ingestion: patient role
  - Latest/history: patient or doctor
  - Update: patient or doctor
- Middleware behavior:
  - protect(): verifies JWT and attaches user to request
  - authorize(): restricts access by role(s)

```mermaid
flowchart TD
Req["Incoming Request"] --> CheckAuth["Check Authorization Header"]
CheckAuth --> HasToken{"Has Bearer token?"}
HasToken --> |No| AuthErr["401 Unauthorized"]
HasToken --> |Yes| Verify["Verify JWT"]
Verify --> Valid{"Valid token?"}
Valid --> |No| AuthErr
Valid --> |Yes| Roles["Check Role Authorization"]
Roles --> Allowed{"Allowed role?"}
Allowed --> |No| Forbidden["403 Forbidden"]
Allowed --> |Yes| Next["Proceed to Controller"]
```

**Diagram sources**
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)

**Section sources**
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [wearableRoutes.js:14-23](file://backend/routes/wearableRoutes.js#L14-L23)

### Data Models and Validation
- WearableData schema:
  - patient: ObjectId referencing User
  - deviceType: enum ["smartwatch", "fitness-tracker", "bp-monitor", "glucometer"]
  - data: nested object with numeric fields and optional nested bloodPressure
  - synced: boolean flag
  - timestamps: createdAt/updatedAt managed by Mongoose
- Indexing:
  - Composite index on patient + timestamp for fast recent queries
  - Index on patient + synced for filtering valid records

```mermaid
erDiagram
WEARABLE_DATA {
objectid _id PK
objectid patient FK
string deviceId
string deviceType
date timestamp
boolean synced
date createdAt
date updatedAt
}
USER {
objectid _id PK
string email UK
string role
}
WEARABLE_DATA }o--|| USER : "references"
```

**Diagram sources**
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [User.js:5-28](file://backend/models/User.js#L5-L28)

**Section sources**
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [User.js:1-71](file://backend/models/User.js#L1-L71)

### Error Handling Patterns
- Route-level error handling middleware standardizes error responses.
- Common HTTP statuses:
  - 400 Bad Request: missing fields or validation errors
  - 401 Unauthorized: missing/invalid Bearer token
  - 403 Forbidden: insufficient permissions
  - 404 Not Found: resource not found (e.g., wearableId)
  - 500 Server Error: internal failures
- Controller-specific validations:
  - Missing patientId/data on ingest → 400
  - No recent data within 24h → 404
  - Unauthorized access → 403

**Section sources**
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [wearableController.js:13-18](file://backend/controllers/wearableController.js#L13-L18)
- [wearableController.js:101-106](file://backend/controllers/wearableController.js#L101-L106)
- [API_REFERENCE.md:459-470](file://API_REFERENCE.md#L459-L470)

### Rate Limiting Policies
- Global rate limiter: 100 requests per 10 minutes per token.
- Applies to all routes uniformly; no per-endpoint limits.
- Recommended device cadence: every 30–60 seconds to stay within limits.

**Section sources**
- [server.js:60-65](file://backend/server.js#L60-L65)
- [API_REFERENCE.md:530-535](file://API_REFERENCE.md#L530-L535)

### Input Validation Rules
- Required fields:
  - POST /api/wearable/ingest: patientId, data
  - PUT /api/wearable/:wearableId: data
- Optional fields:
  - deviceId, deviceType (enum), data.* numeric fields
- Nested fields:
  - bloodPressure: { systolic, diastolic }
- Controller behavior:
  - Validates presence and type; persists only provided fields
  - Uses Mongoose validators on update

**Section sources**
- [wearableController.js:10-42](file://backend/controllers/wearableController.js#L10-L42)
- [WearableData.js:19-31](file://backend/models/WearableData.js#L19-L31)

### Data Format Specifications
- Request bodies:
  - Content-Type: application/json
  - Authorization: Bearer <JWT>
- Response bodies:
  - Standard envelope: { success: boolean, message?, data? }
  - Success responses include the persisted or queried data
- Real-time updates:
  - Socket.IO event "wearable_update" carries patientId, wearableId, timestamp, data, deviceType

**Section sources**
- [API_REFERENCE.md:16-16](file://API_REFERENCE.md#L16)
- [API_REFERENCE.md:102-111](file://API_REFERENCE.md#L102-L111)

### API Versioning, Backward Compatibility, and Deprecation
- Current implementation does not expose explicit API versioning headers or URLs.
- Backward compatibility is maintained by:
  - Adding optional fields without breaking existing clients
  - Returning consistent response envelopes
- Deprecation policy:
  - No deprecation notices observed in current codebase.
  - Recommendations:
    - Introduce X-API-Version header and semver versioning
    - Announce deprecations with timeline and migration guide
    - Support multiple versions during transition

[No sources needed since this section provides general guidance]

### Testing Strategies and Mock Data Generation
- Automated test script:
  - Executes end-to-end flow: ingest → fetch latest → fetch history → listen to Socket.IO
  - Usage: node scripts/testWearableIntegration.js <authToken> <patientId>
- Manual cURL examples:
  - Ingest, fetch latest, fetch history, and expected outputs included
- Frontend integration:
  - LiveHealthInput.jsx polls every 2 seconds and listens to Socket.IO for zero-latency updates
- Seed data:
  - Utility script to create test users and health records for development

**Section sources**
- [testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)
- [API_REFERENCE.md:546-588](file://API_REFERENCE.md#L546-L588)
- [QUICKSTART_WEARABLE.md:203-250](file://QUICKSTART_WEARABLE.md#L203-L250)
- [ARCHITECTURE_VISUAL.md:288-349](file://ARCHITECTURE_VISUAL.md#L288-L349)

## Dependency Analysis
```mermaid
graph LR
WR["routes/wearableRoutes.js"] --> WC["controllers/wearableController.js"]
WC --> WD["models/WearableData.js"]
WC --> AU["middleware/auth.js"]
SRV["server.js"] --> WR
SRV --> EH["middleware/errorHandler.js"]
SRV --> IO["Socket.IO"]
AU --> UM["models/User.js"]
```

**Diagram sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [User.js:1-71](file://backend/models/User.js#L1-L71)

**Section sources**
- [package.json:12-28](file://backend/package.json#L12-L28)
- [database.js:1-24](file://backend/config/database.js#L1-L24)

## Performance Considerations
- Ingest latency: ~50–100ms
- Fetch latest: ~10–50ms
- History query: ~50–200ms
- Socket.IO broadcast: ~5–20ms
- Recommendation: Prefer real-time updates via Socket.IO for zero-latency; use polling as fallback.

**Section sources**
- [API_REFERENCE.md:519-527](file://API_REFERENCE.md#L519-L527)
- [ARCHITECTURE_VISUAL.md:316-349](file://ARCHITECTURE_VISUAL.md#L316-L349)

## Troubleshooting Guide
Common issues and resolutions:
- "No recent wearable data found": verify ingestion occurred and data is within 24h window.
- Socket.IO not receiving updates: confirm connection and that data is being ingested.
- High latency: check network, MongoDB responsiveness, and consider caching.
- Authorization errors: ensure correct token and matching patient ID.

**Section sources**
- [WEARABLE_INTEGRATION.md:474-490](file://WEARABLE_INTEGRATION.md#L474-L490)
- [API_REFERENCE.md:472-516](file://API_REFERENCE.md#L472-L516)

## Conclusion
The wearable integration provides a robust, real-time pipeline for collecting, validating, storing, and displaying health metrics from diverse devices. With Bearer token authentication, role-based authorization, global rate limiting, and Socket.IO broadcasting, the system balances security, scalability, and user experience. The included test scripts and frontend integration simplify development and deployment.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### API Definition Summary
- POST /api/wearable/ingest
  - Auth: Bearer
  - Body: { patientId, deviceId?, deviceType, data }
  - Responses: 201, 400, 401, 403, 500
- GET /api/wearable/latest/:patientId
  - Auth: Bearer
  - Responses: 200, 403, 404
- GET /api/wearable/history/:patientId?hours&limit
  - Auth: Bearer
  - Responses: 200, 403
- PUT /api/wearable/:wearableId
  - Auth: Bearer
  - Body: { data }
  - Responses: 200, 404

**Section sources**
- [API_REFERENCE.md:20-327](file://API_REFERENCE.md#L20-L327)

### Example Integrations (paths only)
- Apple HealthKit (iOS): [WEARABLE_INTEGRATION.md:185-218](file://WEARABLE_INTEGRATION.md#L185-L218)
- Garmin (JavaScript): [WEARABLE_INTEGRATION.md:222-249](file://WEARABLE_INTEGRATION.md#L222-L249)
- Android Health Connect (Kotlin): [WEARABLE_INTEGRATION.md:253-284](file://WEARABLE_INTEGRATION.md#L253-L284)
- Fitbit Cloud API (Node.js): [WEARABLE_INTEGRATION.md:288-318](file://WEARABLE_INTEGRATION.md#L288-L318)
- Manual cURL tests: [API_REFERENCE.md:546-588](file://API_REFERENCE.md#L546-L588)