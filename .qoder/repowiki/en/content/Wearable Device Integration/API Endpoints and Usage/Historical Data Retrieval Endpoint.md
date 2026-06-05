# Historical Data Retrieval Endpoint

<cite>
**Referenced Files in This Document**
- [wearableController.js](file://backend/controllers/wearableController.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [auth.js](file://backend/middleware/auth.js)
- [WearableData.js](file://backend/models/WearableData.js)
- [API_REFERENCE.md](file://API_REFERENCE.md)
- [server.js](file://backend/server.js)
- [ARCHITECTURE_VISUAL.md](file://ARCHITECTURE_VISUAL.md)
- [auditLogger.js](file://backend/utils/auditLogger.js)
- [requirements.md](file://requirements.md)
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
This document provides comprehensive API documentation for the historical data retrieval endpoint GET /api/wearable/history/:patientId. It explains query parameters for date ranges, filtering, and pagination, describes the time-series data format, and clarifies access control for both patients and doctors. It also outlines response schemas, performance characteristics, data retention and archiving considerations, and privacy/compliance controls.

## Project Structure
The historical data endpoint is part of the wearable module, which includes:
- Route definition that binds the endpoint to the controller
- Controller logic implementing authorization and data retrieval
- Model defining the time-series schema and fields
- Middleware enforcing authentication and role-based authorization
- Supporting documentation and architecture references

```mermaid
graph TB
Client["Client Application"] --> Router["Express Router<br/>/api/wearable"]
Router --> MW_Auth["Auth Middleware<br/>protect()"]
Router --> MW_Authorize["Authorize Middleware<br/>authorize('doctor','patient')"]
Router --> Controller["Wearable Controller<br/>getWearableHistory()"]
Controller --> Model["WearableData Model<br/>Mongoose Schema"]
Controller --> DB["MongoDB Collection<br/>WearableData"]
```

**Diagram sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [wearableController.js:218-268](file://backend/controllers/wearableController.js#L218-L268)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)

**Section sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:218-268](file://backend/controllers/wearableController.js#L218-L268)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)

## Core Components
- Endpoint: GET /api/wearable/history/:patientId
- Purpose: Retrieve time-series wearable data for a given patient within a specified window and capped by a limit
- Query parameters:
  - hours (number, default 24): time window in hours
  - limit (number, default 100): maximum number of records returned
- Response fields:
  - success (boolean)
  - count (number)
  - hours (number)
  - data (array of time-series records)
- Access control:
  - Authenticated via Bearer token
  - Allowed roles: patient (own data) and doctor (assigned patients)
- Data fields returned:
  - timestamp (Date)
  - heartRate (number)
  - steps (number)
  - oxygenSaturation (derived from oxygenLevel)
  - sleepDuration (number)
  - bloodPressure (object with systolic and diastolic)
  - caloriesBurned (number)

**Section sources**
- [API_REFERENCE.md:193-276](file://API_REFERENCE.md#L193-L276)
- [wearableController.js:222-268](file://backend/controllers/wearableController.js#L222-L268)
- [WearableData.js:19-37](file://backend/models/WearableData.js#L19-L37)

## Architecture Overview
The historical data endpoint follows a layered architecture:
- Client sends an authenticated request
- Express router forwards to middleware for authentication and authorization
- Controller enforces access rules and queries the database
- Response is returned as a structured JSON payload

```mermaid
sequenceDiagram
participant C as "Client"
participant R as "Router (/api/wearable)"
participant A as "Auth Middleware"
participant Z as "Authorize Middleware"
participant Ctrl as "Wearable Controller"
participant M as "WearableData Model"
participant DB as "MongoDB"
C->>R : GET /api/wearable/history/ : patientId?hours=&limit=
R->>A : protect()
A-->>R : attach req.user
R->>Z : authorize('doctor','patient')
Z-->>R : allow if role matches
R->>Ctrl : getWearableHistory()
Ctrl->>M : find({patient, timestamp range})
M->>DB : query WearableData
DB-->>M : documents
M-->>Ctrl : documents
Ctrl-->>C : JSON {success,count,hours,data}
```

**Diagram sources**
- [wearableRoutes.js:19-20](file://backend/routes/wearableRoutes.js#L19-L20)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- [wearableController.js:222-268](file://backend/controllers/wearableController.js#L222-L268)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)

## Detailed Component Analysis

### Endpoint Definition and Routing
- Route: GET /api/wearable/history/:patientId
- Handler: getWearableHistory
- Middleware: protect (authentication), authorize('doctor','patient') (authorization)
- Behavior: Validates access, applies time window and limit, returns time-series records

**Section sources**
- [wearableRoutes.js:19-20](file://backend/routes/wearableRoutes.js#L19-L20)
- [wearableController.js:222-268](file://backend/controllers/wearableController.js#L222-L268)

### Authorization Logic
- Patient access: allowed only to their own :patientId
- Doctor access: allowed to assigned patients (enforced by role)
- Unauthorized access returns 403

```mermaid
flowchart TD
Start(["Request Received"]) --> CheckAuth["Check Bearer Token"]
CheckAuth --> AuthOK{"Authenticated?"}
AuthOK --> |No| Deny401["401 Not Authorized"]
AuthOK --> |Yes| CheckRole["Check Role"]
CheckRole --> RoleOK{"Role allows access?"}
RoleOK --> |No| Deny403["403 Forbidden"]
RoleOK --> |Yes| Proceed["Proceed to Query"]
```

**Diagram sources**
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- [wearableController.js:227-235](file://backend/controllers/wearableController.js#L227-L235)

**Section sources**
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [wearableController.js:227-235](file://backend/controllers/wearableController.js#L227-L235)

### Query Parameters and Filtering
- hours (default 24): defines the backward time window from now
- limit (default 100): caps the number of returned records
- Sorting: newest first (descending timestamp)
- Filtering: patient ID and timestamp range

```mermaid
flowchart TD
QStart(["Parse Query Params"]) --> Hours["hours (default 24)"]
QStart --> Limit["limit (default 100)"]
Hours --> Range["Compute timestamp >= now - hours*3600*1000"]
Limit --> Apply["Apply limit"]
Range --> Sort["Sort by timestamp desc"]
Apply --> Sort
Sort --> Exec["Execute query"]
```

**Diagram sources**
- [wearableController.js:224-244](file://backend/controllers/wearableController.js#L224-L244)

**Section sources**
- [wearableController.js:224-244](file://backend/controllers/wearableController.js#L224-L244)

### Response Schema
- Top-level fields:
  - success: boolean
  - count: number
  - hours: number
  - data: array
- Record fields:
  - timestamp: Date
  - heartRate: number
  - steps: number
  - oxygenSaturation: number
  - sleepDuration: number
  - bloodPressure: object { systolic, diastolic }
  - caloriesBurned: number

**Section sources**
- [API_REFERENCE.md:212-247](file://API_REFERENCE.md#L212-L247)
- [wearableController.js:246-259](file://backend/controllers/wearableController.js#L246-L259)
- [WearableData.js:19-37](file://backend/models/WearableData.js#L19-L37)

### Data Model and Time-Series Considerations
- Model: WearableData
- Fields included in history response are mapped from the stored data object
- Indexing: time-series optimized with granularity suitable for minute-level data
- Timestamp field: used for range queries and sorting

```mermaid
erDiagram
WEARABLE_DATA {
ObjectId patient
String deviceId
String deviceType
Date timestamp
Number heartRate
Number steps
Number caloriesBurned
Number sleepDuration
Number activeMinutes
Number bloodSugar
Number oxygenLevel
Number stressScore
Number skinTemp
Boolean synced
}
```

**Diagram sources**
- [WearableData.js:4-48](file://backend/models/WearableData.js#L4-L48)

**Section sources**
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)

### Pagination Support
- Current endpoint does not expose pagination metadata (hasMore, total, skip)
- Instead, it returns:
  - count: number of returned items
  - hours: effective hours window
  - data: array of records up to limit

**Section sources**
- [API_REFERENCE.md:212-247](file://API_REFERENCE.md#L212-L247)
- [wearableController.js:246-259](file://backend/controllers/wearableController.js#L246-L259)

### Data Aggregation and Resolution
- The endpoint returns raw time-series points within the requested window
- No built-in aggregation or downsampling is performed
- Resolution is determined by the ingestion cadence of devices

**Section sources**
- [wearableController.js:237-244](file://backend/controllers/wearableController.js#L237-L244)

### Export Formats and Bulk Retrieval Patterns
- The endpoint returns JSON arrays suitable for client-side rendering or further processing
- Bulk retrieval pattern:
  - Increase hours to expand the window
  - Increase limit to raise the number of records
  - Client-side pagination can be implemented by slicing the returned array

**Section sources**
- [API_REFERENCE.md:249-275](file://API_REFERENCE.md#L249-L275)

## Dependency Analysis
- Route depends on:
  - Auth middleware for JWT verification
  - Authorize middleware for role checks
  - Controller method for business logic
- Controller depends on:
  - WearableData model for querying
  - Database for persistence
- Model depends on:
  - Mongoose schema and time-series configuration

```mermaid
graph LR
Routes["wearableRoutes.js"] --> AuthMW["auth.js protect()"]
Routes --> AuthZMW["auth.js authorize()"]
Routes --> Controller["wearableController.js getWearableHistory()"]
Controller --> Model["WearableData.js"]
Controller --> DB["MongoDB"]
```

**Diagram sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [wearableController.js:218-268](file://backend/controllers/wearableController.js#L218-L268)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)

**Section sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [wearableController.js:218-268](file://backend/controllers/wearableController.js#L218-L268)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)

## Performance Considerations
- Query performance:
  - Uses timestamp range and sorts by timestamp
  - Limit parameter constrains result set size
- Recommendations:
  - Keep hours and limit reasonable for large windows
  - Consider client-side caching for repeated queries
  - Use Socket.IO for real-time updates instead of polling for frequent updates
- Rate limiting:
  - Global rate limit of 100 requests per 10 minutes per token

**Section sources**
- [API_REFERENCE.md:519-542](file://API_REFERENCE.md#L519-L542)
- [server.js:48-53](file://backend/server.js#L48-L53)

## Troubleshooting Guide
Common issues and resolutions:
- 401 Not authorized:
  - Missing or invalid Bearer token
- 403 Forbidden:
  - Unauthorized access attempt (e.g., patient accessing another’s data)
- 404 Not found:
  - No wearable data found within the specified window
- 500 Internal Server Error:
  - Database or server error during query

Operational tips:
- Verify token validity and expiration
- Confirm patientId matches the authenticated user or doctor assignment
- Adjust hours and limit to avoid excessive load

**Section sources**
- [API_REFERENCE.md:459-470](file://API_REFERENCE.md#L459-L470)
- [API_REFERENCE.md:474-515](file://API_REFERENCE.md#L474-L515)
- [wearableController.js:227-235](file://backend/controllers/wearableController.js#L227-L235)

## Conclusion
The GET /api/wearable/history/:patientId endpoint provides controlled access to time-series wearable data with clear query parameters for time window and record limits. It enforces authentication and role-based authorization, returns a concise JSON structure suitable for charts and analytics, and operates under documented performance and rate limits. For large-scale or long-term analytics, consider client-side caching and appropriate window/limit tuning.

## Appendices

### Authentication and Authorization Summary
- Authentication: Bearer token JWT
- Authorization:
  - Patient: can access their own data
  - Doctor: can access assigned patients’ data
- Security layers include HTTPS, CORS, Helmet, and rate limiting

**Section sources**
- [ARCHITECTURE_VISUAL.md:474-517](file://ARCHITECTURE_VISUAL.md#L474-L517)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)

### Data Retention and Privacy Controls
- Data retention:
  - Wearable data stored indefinitely
  - Latest query filters to a 24-hour window (configurable)
  - History respects the hours parameter
- Privacy and compliance:
  - HIPAA-aligned storage and retention policies
  - Audit logging captures access and modifications
  - Role-based access control and token-based authentication

**Section sources**
- [API_REFERENCE.md:538-542](file://API_REFERENCE.md#L538-L542)
- [requirements.md:127-132](file://requirements.md#L127-L132)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)