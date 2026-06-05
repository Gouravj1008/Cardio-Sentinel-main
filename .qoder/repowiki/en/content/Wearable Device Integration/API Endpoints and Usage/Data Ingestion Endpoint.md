# Data Ingestion Endpoint

<cite>
**Referenced Files in This Document**
- [wearableController.js](file://backend/controllers/wearableController.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [auth.js](file://backend/middleware/auth.js)
- [WearableData.js](file://backend/models/WearableData.js)
- [server.js](file://backend/server.js)
- [WEARABLE_INTEGRATION.md](file://WEARABLE_INTEGRATION.md)
- [API_REFERENCE.md](file://API_REFERENCE.md)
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
10. [Appendices](#appendices)

## Introduction
This document provides comprehensive API documentation for the wearable data ingestion endpoint POST /api/wearable/ingest. It covers the complete request schema, authentication and authorization requirements, validation rules, acceptable data formats, response schemas, error handling, rate limiting, data freshness, and real-time ingestion patterns. It also includes practical examples for constructing requests and handling errors.

## Project Structure
The wearable ingestion flow spans the backend API, middleware, models, and real-time streaming components:
- Route registration binds the POST /api/wearable/ingest to the controller.
- Middleware enforces JWT-based authentication and patient role authorization.
- The controller validates and persists wearable data, emits real-time updates, and returns structured responses.
- The server initializes Socket.IO for real-time broadcasting.
- The frontend listens for real-time events and polls for latest data.

```mermaid
graph TB
subgraph "Client Devices"
D1["Smartwatch/Fitness Tracker"]
D2["Mobile App (Patient)"]
end
subgraph "Backend"
R["Route: POST /api/wearable/ingest"]
M1["Middleware: protect()"]
M2["Middleware: authorize('patient')"]
C["Controller: ingestWearableData()"]
MD["Model: WearableData"]
S["Server: Socket.IO"]
end
D1 --> R
D2 --> R
R --> M1 --> M2 --> C --> MD
C --> S
```

**Diagram sources**
- [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [WearableData.js:4-47](file://backend/models/WearableData.js#L4-L47)
- [server.js:20-36](file://backend/server.js#L20-L36)

**Section sources**
- [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [WearableData.js:4-47](file://backend/models/WearableData.js#L4-L47)
- [server.js:20-36](file://backend/server.js#L20-L36)

## Core Components
- Endpoint: POST /api/wearable/ingest
- Authentication: JWT Bearer token in Authorization header
- Authorization: Role-based access restricted to patient
- Request body: patientId, optional deviceId, optional deviceType, required data object
- Response: success flag, message, and persisted wearable record
- Real-time: Socket.IO emits wearable_update and telemetry_update events upon successful ingestion

Key implementation references:
- Route binding and authorization: [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)
- JWT verification and role checks: [auth.js:5-29](file://backend/middleware/auth.js#L5-L29), [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- Ingestion logic and real-time emission: [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- Data model schema: [WearableData.js:4-47](file://backend/models/WearableData.js#L4-L47)
- Socket.IO initialization: [server.js:20-36](file://backend/server.js#L20-L36)

**Section sources**
- [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [WearableData.js:4-47](file://backend/models/WearableData.js#L4-L47)
- [server.js:20-36](file://backend/server.js#L20-L36)

## Architecture Overview
The ingestion pipeline integrates device-generated data into the backend, persists it, and streams updates to connected clients.

```mermaid
sequenceDiagram
participant Dev as "Device/Mobile App"
participant API as "Express Server"
participant MW as "Auth Middleware"
participant Ctrl as "Wearable Controller"
participant DB as "MongoDB"
participant WS as "Socket.IO"
Dev->>API : POST /api/wearable/ingest (Authorization : Bearer <token>)
API->>MW : protect()
MW-->>API : verified JWT + user info
API->>MW : authorize('patient')
MW-->>API : allowed
API->>Ctrl : ingestWearableData()
Ctrl->>Ctrl : validate request (patientId, data)
Ctrl->>DB : save WearableData
DB-->>Ctrl : saved record
Ctrl->>WS : emit 'wearable_update'
Ctrl->>WS : emit 'telemetry_update'
Ctrl-->>Dev : 201 JSON {success,message,data}
```

**Diagram sources**
- [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [WearableData.js:4-47](file://backend/models/WearableData.js#L4-L47)
- [server.js:20-36](file://backend/server.js#L20-L36)

## Detailed Component Analysis

### Endpoint Definition: POST /api/wearable/ingest
- Purpose: Accept wearable sensor data from devices and mobile apps.
- Authentication: Required JWT Bearer token.
- Authorization: Must be authenticated as a patient; doctor access is not permitted for ingestion.
- Request headers:
  - Authorization: Bearer <JWT>
  - Content-Type: application/json
- Request body schema:
  - patientId: string (required)
  - deviceId: string (optional)
  - deviceType: string enum ["smartwatch","fitness-tracker","bp-monitor","glucometer"] (optional)
  - data: object (required)
    - heartRate: number (optional)
    - steps: number (optional)
    - caloriesBurned: number (optional)
    - sleepDuration: number (optional)
    - activeMinutes: number (optional)
    - bloodPressure: object { systolic: number, diastolic: number } (optional)
    - bloodSugar: number (optional)
    - oxygenLevel: number (optional)
    - stressScore: number (optional)
    - skinTemp: number (optional)
- Response:
  - 201 Created on success with JSON containing success, message, and data (persisted WearableData document).
  - 400 Bad Request if missing required fields.
  - 401 Unauthorized if missing/invalid token.
  - 403 Forbidden if not authorized (role mismatch).
  - 500 Internal Server Error on failure.

Validation and persistence:
- Controller extracts patientId and data, validates presence, and constructs a WearableData document with defaults for optional fields.
- Saves to MongoDB; upon success, emits two Socket.IO events to connected clients.

Real-time behavior:
- Emits wearable_update with patientId, wearableId, timestamp, data subset, and deviceType.
- Emits telemetry_update with time, riskIndex, anomalyRate, patientId, heartRate, and oxygenLevel.

**Section sources**
- [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [WearableData.js:4-47](file://backend/models/WearableData.js#L4-L47)
- [WEARABLE_INTEGRATION.md:31-66](file://WEARABLE_INTEGRATION.md#L31-L66)

### Authentication and Authorization
- JWT Bearer token is mandatory. The protect middleware verifies the token against the configured secret and attaches the user to the request.
- The authorize('patient') middleware ensures the authenticated user has the patient role.
- Authorization failures return 401 or 403 depending on whether a valid token was present.

**Section sources**
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)

### Data Validation Rules and Formats
- Required fields: patientId and data.
- Optional fields: deviceId, deviceType (enum), and all fields within data.
- Numeric fields are validated by the underlying Mongoose schema; invalid types will be rejected by the database layer.
- The data object supports:
  - heartRate, steps, caloriesBurned, sleepDuration, activeMinutes, bloodSugar, oxygenLevel, stressScore, skinTemp
  - bloodPressure as an object with numeric systolic and diastolic values

**Section sources**
- [wearableController.js:78-83](file://backend/controllers/wearableController.js#L78-L83)
- [WearableData.js:19-31](file://backend/models/WearableData.js#L19-L31)

### Response Schemas
- Successful ingestion (201):
  - success: boolean
  - message: string
  - data: WearableData document (includes patient, deviceId, deviceType, timestamp, data subset, synced)
- Error responses (400/401/403/500):
  - success: boolean
  - message: string
  - error: string (in some cases)

**Section sources**
- [wearableController.js:140-152](file://backend/controllers/wearableController.js#L140-L152)
- [API_REFERENCE.md:487-502](file://API_REFERENCE.md#L487-L502)

### Real-Time Ingestion Patterns
- On successful ingestion, the controller emits:
  - wearable_update: broadcast to all connected clients with patientId, wearableId, timestamp, data, and deviceType.
  - telemetry_update: includes time, riskIndex, anomalyRate, patientId, heartRate, and oxygenLevel.
- Clients can listen to these events for zero-latency updates without polling.

**Section sources**
- [wearableController.js:111-138](file://backend/controllers/wearableController.js#L111-L138)
- [server.js:20-36](file://backend/server.js#L20-L36)

### Code Examples
- Constructing a request:
  - Headers: Authorization: Bearer <token>, Content-Type: application/json
  - Body: { patientId, deviceId, deviceType, data: { heartRate, oxygenLevel, steps, sleepDuration, stressScore, skinTemp, bloodPressure: { systolic, diastolic }, caloriesBurned, activeMinutes } }
- Example request body and response are documented in the integration guide.
- Example client-side Socket.IO listeners and polling logic are demonstrated in the frontend component.

**Section sources**
- [WEARABLE_INTEGRATION.md:31-66](file://WEARABLE_INTEGRATION.md#L31-L66)
- [testWearableIntegration.js:28-105](file://backend/scripts/testWearableIntegration.js#L28-L105)
- [LiveHealthInput.jsx:421-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L464)

## Dependency Analysis
The ingestion endpoint depends on:
- Route registration for the endpoint and authorization guards.
- JWT middleware for authentication and role-based authorization.
- Controller logic for request validation, persistence, and real-time emission.
- Model schema for data typing and storage.
- Socket.IO server for real-time broadcasting.

```mermaid
graph LR
Routes["wearableRoutes.js"] --> Controller["wearableController.js"]
Routes --> Auth["auth.js"]
Controller --> Model["WearableData.js"]
Controller --> Server["server.js"]
Auth --> Model
```

**Diagram sources**
- [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [WearableData.js:4-47](file://backend/models/WearableData.js#L4-L47)
- [server.js:20-36](file://backend/server.js#L20-L36)

**Section sources**
- [wearableRoutes.js:13-14](file://backend/routes/wearableRoutes.js#L13-L14)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [WearableData.js:4-47](file://backend/models/WearableData.js#L4-L47)
- [server.js:20-36](file://backend/server.js#L20-L36)

## Performance Considerations
- Ingest latency: measured in tens of milliseconds for typical requests.
- Polling latest data: the frontend polls every 2 seconds for live display; adjust intervals based on device frequency.
- Socket.IO provides near-zero-latency updates compared to polling.
- Rate limiting: default policy allows up to 100 requests per 10 minutes per token; suitable for typical wearable update frequencies.

**Section sources**
- [WEARABLE_INTEGRATION.md:519-527](file://WEARABLE_INTEGRATION.md#L519-L527)
- [server.js:48-53](file://backend/server.js#L48-L53)

## Troubleshooting Guide
Common issues and resolutions:
- Missing patientId or data: Controller returns 400 with a descriptive message.
- No recent data found: GET /api/wearable/latest/:patientId returns 404 when no records are found within the 24-hour window.
- Authentication failures: Missing or invalid Bearer token yields 401; role mismatch yields 403.
- Socket.IO not receiving updates: Ensure the client connects with the same Bearer token and that the server is emitting events after successful ingestion.

**Section sources**
- [wearableController.js:78-83](file://backend/controllers/wearableController.js#L78-L83)
- [wearableController.js:159-215](file://backend/controllers/wearableController.js#L159-L215)
- [API_REFERENCE.md:487-502](file://API_REFERENCE.md#L487-L502)
- [API_REFERENCE.md:504-515](file://API_REFERENCE.md#L504-L515)

## Conclusion
The POST /api/wearable/ingest endpoint provides a secure, validated, and real-time pathway for integrating wearable sensor data. It enforces JWT-based authentication and patient role authorization, persists structured data, and broadcasts updates via Socket.IO for immediate display and alerting. The documented request/response schemas, validation rules, and examples enable reliable device and app integrations.

## Appendices

### Request and Response Reference
- Endpoint: POST /api/wearable/ingest
- Headers:
  - Authorization: Bearer <JWT>
  - Content-Type: application/json
- Request body:
  - patientId: string (required)
  - deviceId: string (optional)
  - deviceType: enum ["smartwatch","fitness-tracker","bp-monitor","glucometer"] (optional)
  - data: object (required)
    - heartRate, steps, caloriesBurned, sleepDuration, activeMinutes, bloodSugar, oxygenLevel, stressScore, skinTemp (numbers)
    - bloodPressure: { systolic, diastolic } (numbers)
- Successful response (201):
  - success: boolean
  - message: string
  - data: WearableData document
- Error responses (400/401/403/500):
  - success: boolean
  - message: string
  - error: string (when applicable)

**Section sources**
- [WEARABLE_INTEGRATION.md:31-66](file://WEARABLE_INTEGRATION.md#L31-L66)
- [wearableController.js:140-152](file://backend/controllers/wearableController.js#L140-L152)
- [API_REFERENCE.md:487-502](file://API_REFERENCE.md#L487-L502)

### Rate Limiting and Freshness
- Rate limiting: 100 requests per 10 minutes per token.
- Data freshness: Latest data retrieval is constrained to the last 24 hours; history queries support configurable hours and limits.

**Section sources**
- [server.js:48-53](file://backend/server.js#L48-L53)
- [wearableController.js:173-182](file://backend/controllers/wearableController.js#L173-L182)
- [wearableController.js:225-244](file://backend/controllers/wearableController.js#L225-L244)

### Real-Time and Frontend Integration
- Socket.IO events:
  - wearable_update: immediate broadcast of new wearable readings
  - telemetry_update: risk metrics derived from real data
- Frontend patterns:
  - Socket.IO listeners for live updates
  - Periodic polling for latest data every 2 seconds

**Section sources**
- [wearableController.js:111-138](file://backend/controllers/wearableController.js#L111-L138)
- [LiveHealthInput.jsx:421-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L464)
- [LiveHealthInput.jsx:406-419](file://backend/frontend/src/pages/LiveHealthInput.jsx#L406-L419)