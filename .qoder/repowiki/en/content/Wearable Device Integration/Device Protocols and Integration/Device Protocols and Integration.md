# Device Protocols and Integration

<cite>
**Referenced Files in This Document**
- [WEARABLE_INTEGRATION.md](file://WEARABLE_INTEGRATION.md)
- [QUICKSTART_WEARABLE.md](file://QUICKSTART_WEARABLE.md)
- [ARCHITECTURE_VISUAL.md](file://ARCHITECTURE_VISUAL.md)
- [backend/server.js](file://backend/server.js)
- [backend/routes/wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [backend/controllers/wearableController.js](file://backend/controllers/wearableController.js)
- [backend/models/WearableData.js](file://backend/models/WearableData.js)
- [backend/middleware/auth.js](file://backend/middleware/auth.js)
- [backend/models/User.js](file://backend/models/User.js)
- [backend/scripts/testWearableIntegration.js](file://backend/scripts/testWearableIntegration.js)
- [backend/frontend/src/pages/LiveHealthInput.jsx](file://backend/frontend/src/pages/LiveHealthInput.jsx)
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
This document explains how to integrate wearable device data into the Cardio Sentinel system and power real-time dashboards for doctors. It covers supported device categories (smartwatches, fitness trackers, and medical devices), the ingestion pipeline, authentication and authorization, device registration and mapping, webhook configuration for automatic updates, and step-by-step integration guides with code examples in Swift, Kotlin, JavaScript, and Node.js. It also documents data mapping, validation rules, connectivity troubleshooting, token management, and retry strategies for robust deployments.

## Project Structure
The wearable integration spans three layers:
- Device Layer: Apple Watch (HealthKit), Garmin (device OS), Android Health Connect, Fitbit Cloud API
- Backend Layer: Express server with Socket.IO, JWT-protected routes, MongoDB persistence
- Frontend Layer: React patient UI and doctor dashboard with real-time updates

```mermaid
graph TB
subgraph "Device Layer"
A1["Apple Watch<br/>HealthKit"]
A2["Garmin Smartwatch<br/>Device OS"]
A3["Android Phone<br/>Health Connect"]
A4["Fitbit Device<br/>Cloud API"]
end
subgraph "Backend Layer"
B1["Express Server"]
B2["Socket.IO Server"]
B3["JWT Auth Middleware"]
B4["Wearable Routes"]
B5["Wearable Controller"]
B6["MongoDB<br/>WearableData"]
end
subgraph "Frontend Layer"
F1["LiveHealthInput.jsx<br/>Patient UI"]
F2["Doctor Dashboard<br/>Socket.IO"]
end
A1 --> |"HTTP POST ingest"| B1
A2 --> |"HTTP POST ingest"| B1
A3 --> |"HTTP POST ingest"| B1
A4 --> |"Webhook notification"| B1
B1 --> B3
B1 --> B4
B4 --> B5
B5 --> B6
B5 --> B2
B2 --> F1
B2 --> F2
```

**Diagram sources**
- [backend/server.js:20-33](file://backend/server.js#L20-L33)
- [backend/routes/wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [backend/controllers/wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [backend/models/WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [backend/frontend/src/pages/LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)

**Section sources**
- [WEARABLE_INTEGRATION.md:1-19](file://WEARABLE_INTEGRATION.md#L1-L19)
- [ARCHITECTURE_VISUAL.md:1-83](file://ARCHITECTURE_VISUAL.md#L1-L83)

## Core Components
- Wearable ingestion endpoint: POST /api/wearable/ingest validates and persists wearable data, emits a Socket.IO event to all clients, and returns the stored record.
- Latest data retrieval: GET /api/wearable/latest/:patientId returns the most recent wearable record for a given patient.
- Historical data retrieval: GET /api/wearable/history/:patientId returns time-series data filtered by hours and limit.
- Manual correction: PUT /api/wearable/:wearableId updates wearable data fields for corrections.
- Real-time updates: Socket.IO event wearable_update broadcasts new data to connected clients.
- Frontend integration: LiveHealthInput.jsx polls latest data every 2 seconds and listens to Socket.IO for live updates.

Key implementation references:
- Ingest endpoint and controller logic: [ingestWearableData:9-70](file://backend/controllers/wearableController.js#L9-L70)
- Latest data endpoint and controller logic: [getLatestWearableData:76-133](file://backend/controllers/wearableController.js#L76-L133)
- History endpoint and controller logic: [getWearableHistory:139-185](file://backend/controllers/wearableController.js#L139-L185)
- Update endpoint and controller logic: [updateWearableData:191-221](file://backend/controllers/wearableController.js#L191-L221)
- Route bindings: [wearableRoutes:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- Socket.IO setup: [server.js:20-33](file://backend/server.js#L20-L33)
- Frontend listeners: [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)

**Section sources**
- [backend/controllers/wearableController.js:9-221](file://backend/controllers/wearableController.js#L9-L221)
- [backend/routes/wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [backend/server.js:20-33](file://backend/server.js#L20-L33)
- [backend/frontend/src/pages/LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)

## Architecture Overview
The integration follows a straightforward ingestion-to-broadcast-to-consumption flow:
- Devices send JSON payloads to POST /api/wearable/ingest with a Bearer token.
- Backend validates the payload, persists to MongoDB, and emits a wearable_update event via Socket.IO.
- Clients (patient app and doctor dashboard) listen for wearable_update to reflect live changes.
- The patient app also periodically polls GET /api/wearable/latest/:patientId to keep values fresh.

```mermaid
sequenceDiagram
participant Dev as "Device"
participant API as "Express Server"
participant Ctrl as "Wearable Controller"
participant DB as "MongoDB"
participant IO as "Socket.IO"
participant UI as "LiveHealthInput.jsx"
Dev->>API : "POST /api/wearable/ingest"<br/>Authorization : Bearer token
API->>Ctrl : "ingestWearableData()"
Ctrl->>DB : "Save WearableData"
DB-->>Ctrl : "Saved record"
Ctrl->>IO : "emit('wearable_update', payload)"
IO-->>UI : "receive wearable_update"
UI-->>UI : "Update live vitals"
```

**Diagram sources**
- [backend/controllers/wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [backend/server.js:20-33](file://backend/server.js#L20-L33)
- [backend/frontend/src/pages/LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)

**Section sources**
- [WEARABLE_INTEGRATION.md:21-113](file://WEARABLE_INTEGRATION.md#L21-L113)
- [ARCHITECTURE_VISUAL.md:202-242](file://ARCHITECTURE_VISUAL.md#L202-L242)

## Detailed Component Analysis

### Authentication and Authorization
- Authentication: All wearable endpoints require Authorization: Bearer <JWT>.
- Authorization roles:
  - Patient: can POST /api/wearable/ingest and GET /api/wearable/latest/:patientId for themselves.
  - Doctor: can GET /api/wearable/history/:patientId and PUT /api/wearable/:wearableId for assigned patients.
- Token lifecycle: Tokens are generated at login and expire after 24 hours.

Implementation references:
- JWT verification middleware: [protect:5-29](file://backend/middleware/auth.js#L5-L29)
- Role-based authorization middleware: [authorize:31-41](file://backend/middleware/auth.js#L31-L41)
- User model roles: [User:24-28](file://backend/models/User.js#L24-L28)
- Route protections: [wearableRoutes:14-23](file://backend/routes/wearableRoutes.js#L14-L23)

**Section sources**
- [backend/middleware/auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [backend/models/User.js:24-28](file://backend/models/User.js#L24-L28)
- [backend/routes/wearableRoutes.js:14-23](file://backend/routes/wearableRoutes.js#L14-L23)

### Data Ingestion Pipeline
- Endpoint: POST /api/wearable/ingest
- Required fields: patientId, data
- Optional fields: deviceId, deviceType
- Validation: Controller extracts and stores heartRate, steps, sleepDuration, bloodPressure, oxygenLevel, stressScore, skinTemp, caloriesBurned, activeMinutes, bloodSugar.
- Persistence: Saves to WearableData collection with synced flag.
- Real-time: Emits wearable_update to all clients.

References:
- Controller logic: [ingestWearableData:9-70](file://backend/controllers/wearableController.js#L9-L70)
- Model schema: [WearableData:4-44](file://backend/models/WearableData.js#L4-L44)

**Section sources**
- [backend/controllers/wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [backend/models/WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)

### Data Retrieval APIs
- Latest data: GET /api/wearable/latest/:patientId returns the most recent synced record within the last 24 hours.
- History: GET /api/wearable/history/:patientId returns time-series data with hours and limit parameters.
- Manual correction: PUT /api/wearable/:wearableId updates wearable data fields.

References:
- Controller logic: [getLatestWearableData:76-133](file://backend/controllers/wearableController.js#L76-L133), [getWearableHistory:139-185](file://backend/controllers/wearableController.js#L139-L185), [updateWearableData:191-221](file://backend/controllers/wearableController.js#L191-L221)
- Route bindings: [wearableRoutes:16-23](file://backend/routes/wearableRoutes.js#L16-L23)

**Section sources**
- [backend/controllers/wearableController.js:76-221](file://backend/controllers/wearableController.js#L76-L221)
- [backend/routes/wearableRoutes.js:16-23](file://backend/routes/wearableRoutes.js#L16-L23)

### Real-Time Updates and Frontend Integration
- Socket.IO setup emits wearable_update on successful ingestion.
- Patient UI:
  - Polls GET /api/wearable/latest/:patientId every 2 seconds.
  - Listens to wearable_update to immediately reflect live values.
- Doctor dashboard receives wearable_update and new_alert events for live alerts.

References:
- Socket.IO initialization: [server.js:20-33](file://backend/server.js#L20-L33)
- Frontend listeners: [LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)

**Section sources**
- [backend/server.js:20-33](file://backend/server.js#L20-L33)
- [backend/frontend/src/pages/LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)

### Supported Device Types and Platforms
- Smartwatches: Apple Watch (HealthKit), Garmin (device OS), generic BLE/HTTP-capable smartwatches.
- Fitness trackers: Android Health Connect, Fitbit Cloud API.
- Medical devices: Generic devices that can POST to /api/wearable/ingest with required fields.

References:
- Integration examples and endpoints: [WEARABLE_INTEGRATION.md:181-318](file://WEARABLE_INTEGRATION.md#L181-L318)
- Quick start options: [QUICKSTART_WEARABLE.md:24-200](file://QUICKSTART_WEARABLE.md#L24-L200)

**Section sources**
- [WEARABLE_INTEGRATION.md:181-318](file://WEARABLE_INTEGRATION.md#L181-L318)
- [QUICKSTART_WEARABLE.md:24-200](file://QUICKSTART_WEARABLE.md#L24-L200)

### Authentication Requirements
- Obtain a Bearer token by logging in.
- Use the token for all wearable endpoints.
- Tokens expire after 24 hours; refresh as needed.

References:
- Auth middleware: [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- Routes protected by auth: [wearableRoutes:14-23](file://backend/routes/wearableRoutes.js#L14-L23)

**Section sources**
- [backend/middleware/auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [backend/routes/wearableRoutes.js:14-23](file://backend/routes/wearableRoutes.js#L14-L23)

### Device Registration and Mapping
- deviceId: Unique identifier for the device (e.g., apple-watch-001).
- deviceType: Enumerated type (smartwatch, fitness-tracker, bp-monitor, glucometer).
- Mapping: Device SDKs collect native metrics and map them to the data payload fields.

References:
- Model schema: [WearableData:10-14](file://backend/models/WearableData.js#L10-L14)
- Payload examples: [WEARABLE_INTEGRATION.md:31-66](file://WEARABLE_INTEGRATION.md#L31-L66)

**Section sources**
- [backend/models/WearableData.js:10-14](file://backend/models/WearableData.js#L10-L14)
- [WEARABLE_INTEGRATION.md:31-66](file://WEARABLE_INTEGRATION.md#L31-L66)

### Webhook Configuration for Automatic Updates
- Fitbit webhook: Backend endpoint receives subscription notifications and fetches latest data from Fitbit API, then relays to Cardio Sentinel.
- Device SDKs: For platforms without webhooks, poll or background tasks can POST to /api/wearable/ingest periodically.

References:
- Fitbit webhook example: [WEARABLE_INTEGRATION.md:286-318](file://WEARABLE_INTEGRATION.md#L286-L318)
- Quick start webhook example: [QUICKSTART_WEARABLE.md:134-199](file://QUICKSTART_WEARABLE.md#L134-L199)

**Section sources**
- [WEARABLE_INTEGRATION.md:286-318](file://WEARABLE_INTEGRATION.md#L286-L318)
- [QUICKSTART_WEARABLE.md:134-199](file://QUICKSTART_WEARABLE.md#L134-L199)

### Step-by-Step Integration Guides

#### Apple HealthKit (iOS/Swift)
- Steps:
  1. Request HealthKit authorization for heart rate, steps, body mass.
  2. Query latest heart rate sample.
  3. POST to /api/wearable/ingest with Authorization: Bearer <token>.
- Example reference:
  - [WEARABLE_INTEGRATION.md:183-218](file://WEARABLE_INTEGRATION.md#L183-L218)
  - [QUICKSTART_WEARABLE.md:68-126](file://QUICKSTART_WEARABLE.md#L68-L126)

**Section sources**
- [WEARABLE_INTEGRATION.md:183-218](file://WEARABLE_INTEGRATION.md#L183-L218)
- [QUICKSTART_WEARABLE.md:68-126](file://QUICKSTART_WEARABLE.md#L68-L126)

#### Garmin Smartwatch (JavaScript)
- Steps:
  1. Collect sensor data (heart rate, steps, sleep, stress).
  2. POST to /api/wearable/ingest with Authorization: Bearer <token>.
- Example reference:
  - [WEARABLE_INTEGRATION.md:220-249](file://WEARABLE_INTEGRATION.md#L220-L249)
  - [QUICKSTART_WEARABLE.md:28-60](file://QUICKSTART_WEARABLE.md#L28-L60)

**Section sources**
- [WEARABLE_INTEGRATION.md:220-249](file://WEARABLE_INTEGRATION.md#L220-L249)
- [QUICKSTART_WEARABLE.md:28-60](file://QUICKSTART_WEARABLE.md#L28-L60)

#### Android Health Connect (Kotlin)
- Steps:
  1. Request Health Connect authorization.
  2. Read heart rate records from the last 5 minutes.
  3. POST to /api/wearable/ingest with Authorization: Bearer <token>.
- Example reference:
  - [WEARABLE_INTEGRATION.md:251-284](file://WEARABLE_INTEGRATION.md#L251-L284)
  - [QUICKSTART_WEARABLE.md:28-60](file://QUICKSTART_WEARABLE.md#L28-L60)

**Section sources**
- [WEARABLE_INTEGRATION.md:251-284](file://WEARABLE_INTEGRATION.md#L251-L284)
- [QUICKSTART_WEARABLE.md:28-60](file://QUICKSTART_WEARABLE.md#L28-L60)

#### Fitbit Cloud API (Node.js)
- Steps:
  1. Configure Fitbit webhook endpoint on your backend.
  2. On webhook receipt, fetch latest Fitbit data.
  3. POST mapped fields to /api/wearable/ingest.
- Example reference:
  - [WEARABLE_INTEGRATION.md:286-318](file://WEARABLE_INTEGRATION.md#L286-L318)
  - [QUICKSTART_WEARABLE.md:134-199](file://QUICKSTART_WEARABLE.md#L134-L199)

**Section sources**
- [WEARABLE_INTEGRATION.md:286-318](file://WEARABLE_INTEGRATION.md#L286-L318)
- [QUICKSTART_WEARABLE.md:134-199](file://QUICKSTART_WEARABLE.md#L134-L199)

### Device-Specific Data Mapping and Validation
- Supported fields:
  - heartRate (bpm), oxygenLevel (%), steps (count), sleepDuration (hours), stressScore (%), skinTemp (°C), bloodPressure (systolic/diastolic), bloodSugar (mg/dL), caloriesBurned (kcal), activeMinutes (minutes), temperature (°C).
- Validation rules:
  - Numeric bounds and presence checks are performed during ingestion.
  - Only provided fields are persisted; missing fields are stored as null.
- DeviceType enum: smartwatch, fitness-tracker, bp-monitor, glucometer.

References:
- Controller extraction and defaults: [ingestWearableData:20-40](file://backend/controllers/wearableController.js#L20-L40)
- Model schema: [WearableData:19-35](file://backend/models/WearableData.js#L19-L35)
- Field list: [QUICKSTART_WEARABLE.md:270-289](file://QUICKSTART_WEARABLE.md#L270-L289)

**Section sources**
- [backend/controllers/wearableController.js:20-40](file://backend/controllers/wearableController.js#L20-L40)
- [backend/models/WearableData.js:19-35](file://backend/models/WearableData.js#L19-L35)
- [QUICKSTART_WEARABLE.md:270-289](file://QUICKSTART_WEARABLE.md#L270-L289)

### Connectivity, Token Management, and Retry Mechanisms
- Connectivity:
  - Ensure HTTPS in production, enable CORS, and verify MongoDB availability.
- Token management:
  - Use Bearer tokens obtained from login; refresh when expired.
- Retry strategy:
  - Immediate retry, then 5-second and 30-second retries; otherwise notify the user.
- Monitoring:
  - Use the test script to ingest, fetch latest, fetch history, and listen for Socket.IO events.

References:
- Error handling and retry flow: [ARCHITECTURE_VISUAL.md:352-382](file://ARCHITECTURE_VISUAL.md#L352-L382)
- Test script usage: [WEARABLE_INTEGRATION.md:383-398](file://WEARABLE_INTEGRATION.md#L383-L398)
- Test script logic: [testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)

**Section sources**
- [ARCHITECTURE_VISUAL.md:352-382](file://ARCHITECTURE_VISUAL.md#L352-L382)
- [WEARABLE_INTEGRATION.md:383-398](file://WEARABLE_INTEGRATION.md#L383-L398)
- [backend/scripts/testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)

## Dependency Analysis
The wearable integration depends on:
- Express routes bound to controller actions.
- JWT middleware for authentication and role-based authorization.
- Socket.IO for real-time broadcasting.
- MongoDB for persistence with indexed fields for fast queries.

```mermaid
graph LR
R["routes/wearableRoutes.js"] --> C["controllers/wearableController.js"]
C --> M["models/WearableData.js"]
C --> S["server.js (Socket.IO)"]
MW["middleware/auth.js"] --> R
U["models/User.js"] --> MW
F["LiveHealthInput.jsx"] --> S
```

**Diagram sources**
- [backend/routes/wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [backend/controllers/wearableController.js:9-221](file://backend/controllers/wearableController.js#L9-L221)
- [backend/models/WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [backend/server.js:20-33](file://backend/server.js#L20-L33)
- [backend/middleware/auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [backend/models/User.js:24-28](file://backend/models/User.js#L24-L28)
- [backend/frontend/src/pages/LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)

**Section sources**
- [backend/routes/wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [backend/controllers/wearableController.js:9-221](file://backend/controllers/wearableController.js#L9-L221)
- [backend/server.js:20-33](file://backend/server.js#L20-L33)
- [backend/middleware/auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [backend/models/WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [backend/models/User.js:24-28](file://backend/models/User.js#L24-L28)
- [backend/frontend/src/pages/LiveHealthInput.jsx:420-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L420-L458)

## Performance Considerations
- Ingest latency: ~50–100 ms.
- Latest data fetch: ~10–50 ms.
- Socket.IO broadcast: ~5–20 ms.
- Frontend update with socket: <100 ms.
- Total device-to-doctor visibility: <300 ms.
- Rate limiting: 100 requests per 10 minutes per token.
- Caching: Redis can be used to reduce load for frequent polling.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- No recent wearable data found:
  - Verify patientId correctness and ingestion logs.
  - Confirm data is within the 24-hour window.
- Socket.IO not receiving updates:
  - Ensure client connects and listens for wearable_update.
  - Confirm data is being ingested and backend logs show emission.
- High latency (>2 seconds):
  - Check network latency and MongoDB responsiveness.
  - Consider Redis caching for high concurrency.
- Authentication failures:
  - Ensure Authorization: Bearer token is present and valid.
  - Re-login to refresh token if expired.

References:
- Troubleshooting entries: [WEARABLE_INTEGRATION.md:474-490](file://WEARABLE_INTEGRATION.md#L474-L490)
- Error handling flow: [ARCHITECTURE_VISUAL.md:352-382](file://ARCHITECTURE_VISUAL.md#L352-L382)

**Section sources**
- [WEARABLE_INTEGRATION.md:474-490](file://WEARABLE_INTEGRATION.md#L474-L490)
- [ARCHITECTURE_VISUAL.md:352-382](file://ARCHITECTURE_VISUAL.md#L352-L382)

## Conclusion
The Cardio Sentinel wearable integration provides a robust, real-time pipeline for collecting vital data from diverse devices and exposing it to both patients and doctors. With JWT-based authentication, role-aware authorization, structured ingestion and retrieval APIs, and Socket.IO-driven live updates, the system supports scalable deployment across Apple HealthKit, Android Health Connect, Garmin, and Fitbit ecosystems. The included examples and test utilities accelerate integration and ongoing validation.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### API Reference Summary
- POST /api/wearable/ingest
  - Headers: Authorization: Bearer <token>, Content-Type: application/json
  - Body: { patientId, deviceId, deviceType, data }
- GET /api/wearable/latest/:patientId
  - Headers: Authorization: Bearer <token>
- GET /api/wearable/history/:patientId?hours=24&limit=100
  - Headers: Authorization: Bearer <token>
- PUT /api/wearable/:wearableId
  - Headers: Authorization: Bearer <token>
  - Body: { data: { ... } }

References:
- Endpoints and examples: [WEARABLE_INTEGRATION.md:150-178](file://WEARABLE_INTEGRATION.md#L150-L178)
- Route bindings: [wearableRoutes:13-23](file://backend/routes/wearableRoutes.js#L13-L23)

**Section sources**
- [WEARABLE_INTEGRATION.md:150-178](file://WEARABLE_INTEGRATION.md#L150-L178)
- [backend/routes/wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)

### Database Schema Summary
- WearableData collection:
  - patient (ObjectId), deviceId (String), deviceType (enum), timestamp (Date), data (fields listed above), synced (Boolean), createdAt/updatedAt.
- Indexes:
  - patient + timestamp
  - patient + synced

References:
- Schema definition: [WearableData:4-44](file://backend/models/WearableData.js#L4-L44)

**Section sources**
- [backend/models/WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)