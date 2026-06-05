# Google Health Connect Integration

<cite>
**Referenced Files in This Document**
- [WEARABLE_INTEGRATION.md](file://WEARABLE_INTEGRATION.md)
- [QUICKSTART_WEARABLE.md](file://QUICKSTART_WEARABLE.md)
- [IMPLEMENTATION_SUMMARY.md](file://IMPLEMENTATION_SUMMARY.md)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [wearableController.js](file://backend/controllers/wearableController.js)
- [WearableData.js](file://backend/models/WearableData.js)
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
This document explains how to integrate Google Health Connect into the Cardio Sentinel platform on Android. It covers Health Connect client setup, permission model, and data access patterns for retrieving heart rate metrics. It also documents the Kotlin implementation for reading Health Connect records, applying time range filters, and sending data to Cardio Sentinel’s ingest endpoint. Android-specific considerations such as runtime permissions, Health Connect availability checks, handling fragmented data streams, and managing battery optimization settings are addressed to ensure reliable background data collection.

## Project Structure
The integration spans Android device code (Health Connect client), backend APIs, and frontend consumption of live data. The backend exposes:
- Ingest endpoint for wearable data
- Latest data retrieval endpoint
- History/time-series endpoint
- Socket.IO real-time broadcasting

```mermaid
graph TB
subgraph "Android Device"
HC["Health Connect Client<br/>Kotlin"]
end
subgraph "Backend"
API["Express Routes<br/>wearableRoutes.js"]
CTRL["Controller<br/>wearableController.js"]
MODEL["WearableData Model<br/>WearableData.js"]
DB["MongoDB"]
WS["Socket.IO"]
end
subgraph "Frontend"
UI["LiveHealthInput.jsx"]
end
HC --> API
API --> CTRL
CTRL --> MODEL
MODEL --> DB
CTRL --> WS
UI --> WS
UI --> API
```

**Diagram sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-305](file://backend/controllers/wearableController.js#L1-L305)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)
- [LiveHealthInput.jsx:1-734](file://backend/frontend/src/pages/LiveHealthInput.jsx#L1-L734)

**Section sources**
- [WEARABLE_INTEGRATION.md:1-503](file://WEARABLE_INTEGRATION.md#L1-L503)
- [IMPLEMENTATION_SUMMARY.md:1-309](file://IMPLEMENTATION_SUMMARY.md#L1-L309)

## Core Components
- Health Connect client (Android): Reads heart rate records within a time window and posts JSON payloads to the ingest endpoint.
- Backend ingest pipeline: Validates, persists, and emits real-time updates.
- Frontend live display: Polls latest data and listens to Socket.IO events for zero-latency updates.

Key capabilities:
- Health Connect client initialization and record reading
- Time range filtering for recent heart rate samples
- HTTP communication to ingest endpoint with bearer token
- Real-time broadcast and live UI updates

**Section sources**
- [WEARABLE_INTEGRATION.md:251-284](file://WEARABLE_INTEGRATION.md#L251-L284)
- [QUICKSTART_WEARABLE.md:24-63](file://QUICKSTART_WEARABLE.md#L24-L63)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [LiveHealthInput.jsx:374-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L374-L464)

## Architecture Overview
The end-to-end flow integrates Android Health Connect with Cardio Sentinel backend and frontend.

```mermaid
sequenceDiagram
participant Device as "Android Device"
participant HC as "Health Connect Client"
participant API as "Backend Ingest Endpoint"
participant CTRL as "Controller"
participant DB as "MongoDB"
participant WS as "Socket.IO"
participant UI as "LiveHealthInput.jsx"
Device->>HC : Initialize client and read records
HC->>HC : Filter by time range
HC->>API : POST /api/wearable/ingest (JSON payload)
API->>CTRL : Route handler
CTRL->>DB : Save WearableData
CTRL->>WS : Emit wearable_update
WS-->>UI : Real-time event
UI-->>UI : Update live vitals and risk
```

**Diagram sources**
- [WEARABLE_INTEGRATION.md:251-284](file://WEARABLE_INTEGRATION.md#L251-L284)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [LiveHealthInput.jsx:421-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L464)

## Detailed Component Analysis

### Android Health Connect Client Setup and Permissions
- Client initialization and availability checks
- Requesting and handling runtime permissions
- Reading heart rate records with time range filter
- Posting JSON payload to ingest endpoint

Implementation references:
- Client creation and record reading pattern
- Time range filter usage
- HTTP request construction with bearer token

**Section sources**
- [WEARABLE_INTEGRATION.md:251-284](file://WEARABLE_INTEGRATION.md#L251-L284)
- [QUICKSTART_WEARABLE.md:24-63](file://QUICKSTART_WEARABLE.md#L24-L63)

### Kotlin Implementation: HealthConnectClient Initialization and Read Records
- HealthConnectClient.getOrCreate(context)
- ReadRecordsRequest with HeartRateRecord and TimeRangeFilter.after(...)
- Iterating over samples and building JSON payload
- Sending HTTP POST to ingest endpoint

Code snippet paths:
- [WEARABLE_INTEGRATION.md:258-283](file://WEARABLE_INTEGRATION.md#L258-L283)
- [QUICKSTART_WEARABLE.md:29-59](file://QUICKSTART_WEARABLE.md#L29-L59)

**Section sources**
- [WEARABLE_INTEGRATION.md:251-284](file://WEARABLE_INTEGRATION.md#L251-L284)
- [QUICKSTART_WEARABLE.md:24-63](file://QUICKSTART_WEARABLE.md#L24-L63)

### Backend Ingest Pipeline: Validation, Persistence, and Real-Time Broadcast
- Route protection and authorization
- Data validation and persistence to WearableData
- Socket.IO emission of wearable_update and telemetry_update

```mermaid
flowchart TD
Start(["Ingest Request"]) --> Validate["Validate patientId and data fields"]
Validate --> Persist["Persist WearableData to MongoDB"]
Persist --> Emit["Emit wearable_update and telemetry_update"]
Emit --> Respond["Return 201 with saved record"]
Validate --> |Invalid| Err["Return 400/500 with error"]
```

**Diagram sources**
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)

**Section sources**
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)

### Frontend Real-Time Consumption: Polling and Socket.IO
- Polling latest data every 2 seconds
- Listening to Socket.IO wearable_update events
- Updating live vitals and triggering risk recalculation

```mermaid
sequenceDiagram
participant UI as "LiveHealthInput.jsx"
participant API as "GET /api/wearable/latest/ : patientId"
participant WS as "Socket.IO"
UI->>API : Fetch latest every 2s
API-->>UI : Latest vitals
WS-->>UI : wearable_update event
UI->>UI : Update form and live display
```

**Diagram sources**
- [LiveHealthInput.jsx:374-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L374-L464)

**Section sources**
- [LiveHealthInput.jsx:374-464](file://backend/frontend/src/pages/LiveHealthInput.jsx#L374-L464)

### Data Access Patterns: Heart Rate, Activity, and Sleep Metrics
- Heart rate: primary focus via HealthConnectClient readRecords with HeartRateRecord
- Activity and sleep: supported by WearableData schema fields; can be extended similarly

References:
- WearableData schema supports steps, sleepDuration, activeMinutes, and other fields
- Ingest endpoint accepts structured JSON payload

**Section sources**
- [WearableData.js:19-37](file://backend/models/WearableData.js#L19-L37)
- [wearableController.js:86-107](file://backend/controllers/wearableController.js#L86-L107)

### Handling Time Range Filters and Fragmented Streams
- Use TimeRangeFilter.after(...) to avoid fetching excessive data
- Iterate over record.samples to handle fragmented streams
- Send individual payloads per sample or batch as appropriate

**Section sources**
- [WEARABLE_INTEGRATION.md:258-283](file://WEARABLE_INTEGRATION.md#L258-L283)
- [QUICKSTART_WEARABLE.md:33-59](file://QUICKSTART_WEARABLE.md#L33-L59)

### Webhook-Style Notifications and Background Collection
- Current integration uses periodic background tasks to read Health Connect and POST to ingest endpoint
- For webhook-style push from Health Connect, implement a service that subscribes to changes and triggers ingest
- Manage battery optimization to ensure background collection remains reliable

[No sources needed since this section provides general guidance]

## Dependency Analysis
- Android Health Connect client depends on Health Connect SDK and device permissions
- Backend routes depend on controller logic and Socket.IO instance
- Frontend depends on controller-provided endpoints and Socket.IO server

```mermaid
graph LR
HC["HealthConnectClient (Android)"] --> INGEST["POST /api/wearable/ingest"]
INGEST --> ROUTES["wearableRoutes.js"]
ROUTES --> CTRL["wearableController.js"]
CTRL --> MODEL["WearableData.js"]
CTRL --> WS["Socket.IO"]
WS --> UI["LiveHealthInput.jsx"]
```

**Diagram sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-305](file://backend/controllers/wearableController.js#L1-L305)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)
- [LiveHealthInput.jsx:1-734](file://backend/frontend/src/pages/LiveHealthInput.jsx#L1-L734)

**Section sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-305](file://backend/controllers/wearableController.js#L1-L305)

## Performance Considerations
- Health Connect reads should be scoped to short time windows to minimize payload size
- Batch or throttle ingest frequency to balance freshness and battery usage
- Use Socket.IO for near-real-time updates; fall back to polling if needed
- Database indexing on patient + timestamp improves history queries

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- “No recent wearable data found”: verify ingest succeeded and data is within 24-hour window
- Socket.IO not receiving updates: confirm client connection and backend broadcast
- “Not authorized” error: ensure bearer token is valid and patient ID matches
- Data not showing in MongoDB: check backend logs for ingestion errors
- Slow updates: prefer Socket.IO over long polling

**Section sources**
- [WEARABLE_INTEGRATION.md:474-490](file://WEARABLE_INTEGRATION.md#L474-L490)
- [IMPLEMENTATION_SUMMARY.md:215-243](file://IMPLEMENTATION_SUMMARY.md#L215-L243)

## Conclusion
The Cardio Sentinel platform supports seamless Android Health Connect integration. By initializing the Health Connect client, applying time-range filters, and posting structured JSON payloads to the ingest endpoint, devices can reliably feed heart rate and other metrics. The backend validates and persists data while broadcasting real-time updates via Socket.IO, enabling immediate UI updates and downstream risk analysis.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### API Reference: Wearable Endpoints
- POST /api/wearable/ingest
- GET /api/wearable/latest/:patientId
- GET /api/wearable/history/:patientId
- PUT /api/wearable/:wearableId

**Section sources**
- [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [IMPLEMENTATION_SUMMARY.md:160-190](file://IMPLEMENTATION_SUMMARY.md#L160-L190)

### Android Integration References
- Health Connect client initialization and record reading
- Time range filtering and sample iteration
- HTTP request construction with bearer token

**Section sources**
- [WEARABLE_INTEGRATION.md:251-284](file://WEARABLE_INTEGRATION.md#L251-L284)
- [QUICKSTART_WEARABLE.md:24-63](file://QUICKSTART_WEARABLE.md#L24-L63)