# Wearable Data API

<cite>
**Referenced Files in This Document**
- [wearableController.js](file://backend/controllers/wearableController.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [WearableData.js](file://backend/models/WearableData.js)
- [auth.js](file://backend/middleware/auth.js)
- [errorHandler.js](file://backend/middleware/errorHandler.js)
- [server.js](file://backend/server.js)
- [WEARABLE_INTEGRATION.md](file://WEARABLE_INTEGRATION.md)
- [QUICKSTART_WEARABLE.md](file://QUICKSTART_WEARABLE.md)
- [testWearableIntegration.js](file://backend/scripts/testWearableIntegration.js)
- [LiveHealthInput.jsx](file://backend/frontend/src/pages/LiveHealthInput.jsx)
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
This document provides comprehensive API documentation for the wearable device integration endpoints. It covers data ingestion, latest data retrieval, historical data queries, and data updates. It also details the wearable data payload structure, real-time streaming via Socket.IO, device SDK integration examples, error handling, and performance optimization guidelines.

## Project Structure
The wearable integration spans backend controllers, routes, models, middleware, and frontend components. The backend exposes REST endpoints and real-time Socket.IO events, while the frontend consumes these APIs and displays live data.

```mermaid
graph TB
subgraph "Backend"
Routes["Routes<br/>wearableRoutes.js"]
Controller["Controller<br/>wearableController.js"]
Model["Model<br/>WearableData.js"]
Auth["Middleware<br/>auth.js"]
Error["Middleware<br/>errorHandler.js"]
Server["Server<br/>server.js"]
end
subgraph "Frontend"
LiveInput["LiveHealthInput.jsx"]
end
Routes --> Controller
Controller --> Model
Routes --> Auth
Controller --> Error
Server --> Routes
LiveInput --> Routes
```

**Diagram sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [LiveHealthInput.jsx:1-709](file://backend/frontend/src/pages/LiveHealthInput.jsx#L1-L709)

**Section sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [server.js:1-130](file://backend/server.js#L1-L130)

## Core Components
- REST endpoints for wearable data:
  - POST /api/wearable/ingest
  - GET /api/wearable/latest/:patientId
  - GET /api/wearable/history/:patientId
  - PUT /api/wearable/:wearableId
- Socket.IO real-time broadcasting for live updates
- Authentication and authorization middleware
- Error handling middleware
- Wearable data model with time-series indexing

**Section sources**
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [server.js:20-33](file://backend/server.js#L20-L33)

## Architecture Overview
The system integrates wearable devices with real-time data ingestion, storage, and live dashboards. Devices send data to the ingestion endpoint, which persists it and emits a Socket.IO event for immediate display.

```mermaid
sequenceDiagram
participant Device as "Wearable Device"
participant API as "REST API"
participant DB as "MongoDB"
participant WS as "Socket.IO"
participant Front as "LiveHealthInput.jsx"
Device->>API : "POST /api/wearable/ingest"
API->>DB : "Save WearableData"
API->>WS : "emit 'wearable_update'"
WS-->>Front : "Receive 'wearable_update'"
Front-->>Front : "Update live vitals"
```

**Diagram sources**
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [server.js:20-33](file://backend/server.js#L20-L33)
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)

## Detailed Component Analysis

### Endpoint: POST /api/wearable/ingest
- Method: POST
- URL: /api/wearable/ingest
- Authentication: Bearer token required
- Authorization: patient role required
- Request body:
  - patientId: string (required)
  - deviceId: string (optional)
  - deviceType: string (optional; enum: smartwatch, fitness-tracker, bp-monitor, glucometer)
  - data: object (required)
    - heartRate: number (optional)
    - steps: number (optional)
    - caloriesBurned: number (optional)
    - sleepDuration: number (optional)
    - activeMinutes: number (optional)
    - bloodPressure: object (optional)
      - systolic: number (optional)
      - diastolic: number (optional)
    - bloodSugar: number (optional)
    - oxygenLevel: number (optional)
- Response:
  - success: boolean
  - message: string
  - data: WearableData document (includes _id, patient, timestamp, data)

Behavior:
- Validates presence of patientId and data
- Creates a WearableData document with synced=true
- Emits Socket.IO event "wearable_update" to all clients with patientId, wearableId, timestamp, data, deviceType

**Section sources**
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [wearableRoutes.js:14-14](file://backend/routes/wearableRoutes.js#L14-L14)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)

### Endpoint: GET /api/wearable/latest/:patientId
- Method: GET
- URL: /api/wearable/latest/:patientId
- Authentication: Bearer token required
- Authorization: patient or doctor roles allowed
- Path parameter:
  - patientId: string (required)
- Response:
  - success: boolean
  - data: object
    - id: string
    - timestamp: date
    - deviceType: string
    - heartRate: number
    - steps: number
    - oxygenSaturation: number
    - sleepDuration: number
    - bloodPressure: object (systolic, diastolic)
    - bloodSugar: number
    - caloriesBurned: number
    - stressScore: number
    - skinTemp: number

Behavior:
- Checks authorization: user must be the patient or a doctor
- Retrieves the most recent synced record within the last 24 hours
- Returns 404 if no recent record exists

**Section sources**
- [wearableController.js:76-133](file://backend/controllers/wearableController.js#L76-L133)
- [wearableRoutes.js:17-17](file://backend/routes/wearableRoutes.js#L17-L17)
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)

### Endpoint: GET /api/wearable/history/:patientId
- Method: GET
- URL: /api/wearable/history/:patientId
- Authentication: Bearer token required
- Authorization: patient or doctor roles allowed
- Path parameter:
  - patientId: string (required)
- Query parameters:
  - hours: number (default: 24)
  - limit: number (default: 100)
- Response:
  - success: boolean
  - count: number
  - hours: number
  - data: array of objects
    - timestamp: date
    - heartRate: number
    - steps: number
    - oxygenSaturation: number
    - sleepDuration: number
    - bloodPressure: object (systolic, diastolic)
    - caloriesBurned: number

Behavior:
- Checks authorization: user must be the patient or a doctor
- Retrieves records within the specified hours window, sorted by timestamp descending, limited by limit

**Section sources**
- [wearableController.js:139-185](file://backend/controllers/wearableController.js#L139-L185)
- [wearableRoutes.js:20-20](file://backend/routes/wearableRoutes.js#L20-L20)

### Endpoint: PUT /api/wearable/:wearableId
- Method: PUT
- URL: /api/wearable/:wearableId
- Authentication: Bearer token required
- Authorization: patient or doctor roles allowed
- Path parameter:
  - wearableId: string (required)
- Request body:
  - data: object (fields to update)
- Response:
  - success: boolean
  - data: updated WearableData document

Behavior:
- Updates the specified wearable record with provided data
- Returns 404 if record not found

**Section sources**
- [wearableController.js:191-221](file://backend/controllers/wearableController.js#L191-L221)
- [wearableRoutes.js:23-23](file://backend/routes/wearableRoutes.js#L23-L23)

### Wearable Data Payload Structure
The wearable data payload supports the following fields:

- Vital signs
  - heartRate: number (bpm)
  - oxygenLevel: number (%)
  - bloodPressure: object
    - systolic: number (mmHg)
    - diastolic: number (mmHg)
  - bloodSugar: number (mg/dL)

- Activity metrics
  - steps: number (count)
  - caloriesBurned: number (kcal)
  - sleepDuration: number (hours)
  - activeMinutes: number (minutes)

- Biometrics
  - stressScore: number (%)
  - skinTemp: number (°C)

Note: The controller maps oxygenLevel to oxygenSaturation in latest and history responses.

**Section sources**
- [WearableData.js:19-31](file://backend/models/WearableData.js#L19-L31)
- [wearableController.js:21-38](file://backend/controllers/wearableController.js#L21-L38)
- [wearableController.js:114-122](file://backend/controllers/wearableController.js#L114-L122)
- [wearableController.js:167-175](file://backend/controllers/wearableController.js#L167-L175)

### Real-Time Streaming via Socket.IO
- Event emitted: wearable_update
- Payload includes:
  - patientId
  - wearableId
  - timestamp
  - data (same structure as ingestion)
  - deviceType
- Frontend listens for this event and updates live vitals immediately

**Section sources**
- [wearableController.js:44-55](file://backend/controllers/wearableController.js#L44-L55)
- [server.js:20-33](file://backend/server.js#L20-L33)
- [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)

### Device SDK Integration Examples
- Apple HealthKit (iOS): fetch heart rate from HealthKit and POST to /api/wearable/ingest
- Garmin device OS (JavaScript): read sensors and POST to /api/wearable/ingest
- Android Health Connect (Kotlin): read records and POST to /api/wearable/ingest
- Fitbit Cloud API (Node.js): proxy webhook to POST to /api/wearable/ingest

**Section sources**
- [WEARABLE_INTEGRATION.md:183-318](file://WEARABLE_INTEGRATION.md#L183-L318)
- [QUICKSTART_WEARABLE.md:24-199](file://QUICKSTART_WEARABLE.md#L24-L199)

### Historical Data Analysis Patterns
- Use GET /api/wearable/history/:patientId with hours and limit parameters
- Typical usage: last 24 hours with limit 100 for dense time-series
- Frontend polls every 2 seconds when live mode is enabled

**Section sources**
- [wearableController.js:139-185](file://backend/controllers/wearableController.js#L139-L185)
- [LiveHealthInput.jsx:400-418](file://backend/frontend/src/pages/LiveHealthInput.jsx#L400-L418)

### Error Handling
Common error responses:
- Missing patientId or data: 400 Bad Request
- Not authorized to access route: 401 Unauthorized
- User role not authorized: 403 Forbidden
- Resource not found: 404 Not Found
- Duplicate field value: 400 Bad Request
- Validation errors: 400 Bad Request
- Internal server error: 500 Internal Server Error

**Section sources**
- [wearableController.js:13-18](file://backend/controllers/wearableController.js#L13-L18)
- [auth.js:12-28](file://backend/middleware/auth.js#L12-L28)
- [auth.js:33-38](file://backend/middleware/auth.js#L33-L38)
- [errorHandler.js:8-24](file://backend/middleware/errorHandler.js#L8-L24)

## Dependency Analysis
The wearable endpoints depend on:
- Authentication middleware for Bearer token verification
- Authorization middleware for role checks
- WearableData model for persistence and queries
- Socket.IO server for real-time updates
- Frontend components for consuming APIs and listening to events

```mermaid
graph LR
Auth["auth.js"]
ErrorH["errorHandler.js"]
Model["WearableData.js"]
Ctrl["wearableController.js"]
Routes["wearableRoutes.js"]
Server["server.js"]
FE["LiveHealthInput.jsx"]
Routes --> Ctrl
Ctrl --> Model
Routes --> Auth
Ctrl --> ErrorH
Server --> Routes
FE --> Routes
```

**Diagram sources**
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [LiveHealthInput.jsx:1-709](file://backend/frontend/src/pages/LiveHealthInput.jsx#L1-L709)

**Section sources**
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [LiveHealthInput.jsx:1-709](file://backend/frontend/src/pages/LiveHealthInput.jsx#L1-L709)

## Performance Considerations
- Ingestion frequency: Devices typically send data every 30–60 seconds; backend supports up to 100 requests per 10 minutes per token
- Real-time updates: Socket.IO broadcast latency is minimal; immediate updates without polling
- Database indexing: WearableData schema includes time-series optimization on timestamp and patient
- Caching: Redis health check is performed during startup; consider caching frequent reads if needed
- Frontend polling: LiveHealthInput.jsx polls every 2 seconds; Socket.IO provides zero-latency updates

**Section sources**
- [QUICKSTART_WEARABLE.md:317-326](file://QUICKSTART_WEARABLE.md#L317-L326)
- [WearableData.js:36-44](file://backend/models/WearableData.js#L36-L44)
- [server.js:98-109](file://backend/server.js#L98-L109)
- [LiveHealthInput.jsx:400-418](file://backend/frontend/src/pages/LiveHealthInput.jsx#L400-L418)

## Troubleshooting Guide
- "No recent wearable data found": Verify patientId, ensure data ingestion occurred within the last 24 hours
- Socket.IO not receiving updates: Confirm client connection and that data is being ingested; check CORS configuration
- High latency (>2 seconds): Network latency or MongoDB responsiveness; consider caching with Redis for high load
- Authorization errors: Ensure Bearer token is valid and matches the requested patientId; verify user role
- Rate limiting: Exceeded 100 requests per 10 minutes; reduce frequency or obtain additional tokens

**Section sources**
- [wearableController.js:101-106](file://backend/controllers/wearableController.js#L101-L106)
- [WEARABLE_INTEGRATION.md:474-490](file://WEARABLE_INTEGRATION.md#L474-L490)
- [QUICKSTART_WEARABLE.md:293-302](file://QUICKSTART_WEARABLE.md#L293-L302)
- [server.js:60-65](file://backend/server.js#L60-L65)

## Conclusion
The wearable integration provides a robust pipeline for real-time health monitoring. Devices can ingest data via a simple JSON payload, patients can view live vitals, and doctors receive instant alerts. The system includes comprehensive error handling, authorization, and performance considerations suitable for production deployment.