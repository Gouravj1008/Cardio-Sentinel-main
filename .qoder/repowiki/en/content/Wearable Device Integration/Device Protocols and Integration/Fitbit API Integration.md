# Fitbit API Integration

<cite>
**Referenced Files in This Document**
- [server.js](file://backend/server.js)
- [wearableController.js](file://backend/controllers/wearableController.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [WearableData.js](file://backend/models/WearableData.js)
- [auth.js](file://backend/middleware/auth.js)
- [authController.js](file://backend/controllers/authController.js)
- [database.js](file://backend/config/database.js)
- [testWearableIntegration.js](file://backend/scripts/testWearableIntegration.js)
- [WEARABLE_INTEGRATION.md](file://WEARABLE_INTEGRATION.md)
- [QUICKSTART_WEARABLE.md](file://QUICKSTART_WEARABLE.md)
- [package.json](file://backend/package.json)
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
This document explains how to integrate Fitbit Cloud API with the Cardio Sentinel backend using a Node.js server-side proxy. It covers the OAuth 2.0 authentication flow, webhook subscription management, and data retrieval patterns for Fitbit activities, heart rate, and sleep metrics. It documents the webhook endpoint implementation for receiving Fitbit notifications, the proxy server architecture for fetching latest data from Fitbit’s API, and the transformation of Fitbit data into Cardio Sentinel’s ingest format. It also addresses Fitbit-specific considerations such as subscription management, rate limiting, data freshness requirements, and user data privacy, along with guidance on secure token storage, webhook verification, and managing the OAuth refresh token cycle for continuous data access.

## Project Structure
The Cardio Sentinel backend provides:
- An Express server with Socket.IO for real-time updates
- Wearable ingestion endpoints for ingesting and retrieving health metrics
- A MongoDB-backed WearableData model
- Authentication middleware and routes
- A test script to validate the wearable integration flow

```mermaid
graph TB
subgraph "Backend"
S["Express Server<br/>server.js"]
IO["Socket.IO Server<br/>server.js"]
R["Routes<br/>wearableRoutes.js"]
C["Controller<br/>wearableController.js"]
M["Model<br/>WearableData.js"]
AUTH["Auth Middleware<br/>auth.js"]
DB["MongoDB<br/>database.js"]
end
subgraph "Fitbit Cloud API"
FB["Fitbit API"]
WH["Webhook Endpoint<br/>/webhooks/fitbit"]
end
S --> R
R --> C
C --> M
C --> IO
S --> DB
WH --> S
FB --> WH
```

**Diagram sources**
- [server.js:1-118](file://backend/server.js#L1-L118)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-305](file://backend/controllers/wearableController.js#L1-L305)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)
- [database.js:1-24](file://backend/config/database.js#L1-L24)

**Section sources**
- [server.js:1-118](file://backend/server.js#L1-L118)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-305](file://backend/controllers/wearableController.js#L1-L305)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)
- [database.js:1-24](file://backend/config/database.js#L1-L24)

## Core Components
- Webhook Receiver: Receives Fitbit subscription notifications and proxies latest Fitbit data to Cardio Sentinel’s ingest endpoint.
- Fitbit Proxy: Authenticates with Fitbit using stored access tokens, retrieves activity summaries and heart rate samples, and transforms them into Cardio Sentinel’s ingest format.
- Ingest Endpoint: Validates JWT, persists wearable data, emits Socket.IO events for real-time updates, and calculates telemetry metrics.
- Data Model: Stores wearable metrics with indexing for fast retrieval and time-series optimization.
- Authentication: JWT-based protection for wearable endpoints with role-based authorization.

**Section sources**
- [WEARABLE_INTEGRATION.md:286-318](file://WEARABLE_INTEGRATION.md#L286-L318)
- [QUICKSTART_WEARABLE.md:134-199](file://QUICKSTART_WEARABLE.md#L134-L199)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)
- [auth.js:5-42](file://backend/middleware/auth.js#L5-L42)

## Architecture Overview
The Fitbit integration follows a webhook-driven proxy pattern:
- Fitbit Cloud API posts notifications to the webhook endpoint upon data availability.
- The webhook handler authenticates with Fitbit, fetches the latest activity data, and relays it to Cardio Sentinel’s ingest endpoint.
- The ingest controller validates the request, persists the data, and emits real-time updates via Socket.IO.

```mermaid
sequenceDiagram
participant FB as "Fitbit Cloud API"
participant WH as "Webhook Receiver<br/>/webhooks/fitbit"
participant AX as "Axios Client"
participant API as "Cardio Sentinel API"
participant CTRL as "wearableController.ingestWearableData"
participant DB as "MongoDB"
participant WS as "Socket.IO"
FB->>WH : "POST /webhooks/fitbit"<br/>subscription notification
WH->>AX : "GET https : //api.fitbit.com/.../activities/date/today.json"<br/>with Fitbit Access Token
AX-->>WH : "Fitbit Activity Data"
WH->>API : "POST /api/wearable/ingest"<br/>with Cardio Sentinel Bearer Token
API->>CTRL : "ingestWearableData()"
CTRL->>DB : "save WearableData"
CTRL->>WS : "emit wearable_update"
WH-->>FB : "{ success : true }"
```

**Diagram sources**
- [QUICKSTART_WEARABLE.md:142-196](file://QUICKSTART_WEARABLE.md#L142-L196)
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)
- [server.js:20-36](file://backend/server.js#L20-L36)

## Detailed Component Analysis

### Webhook Endpoint Implementation
The webhook endpoint receives Fitbit subscription notifications, authenticates with Fitbit, retrieves the latest activity data, and forwards it to Cardio Sentinel’s ingest endpoint. It handles potential errors gracefully and responds with success or failure.

Key behaviors:
- Extracts subscription metadata from the request payload.
- Calls Fitbit API with a stored access token.
- Transforms Fitbit fields into Cardio Sentinel’s ingest format.
- Sends transformed data to the ingest endpoint with a Cardio Sentinel Bearer Token.
- Emits success/failure responses based on downstream outcomes.

```mermaid
flowchart TD
Start(["Webhook Entry"]) --> Parse["Parse Request Payload"]
Parse --> Validate{"Payload Valid?"}
Validate --> |No| ErrResp["Respond 400 Bad Request"]
Validate --> |Yes| FetchFitbit["Call Fitbit API with Access Token"]
FetchFitbit --> FBSuccess{"Fitbit Response OK?"}
FBSuccess --> |No| FBErr["Log Error and Respond 500"]
FBSuccess --> |Yes| Transform["Transform to Ingest Format"]
Transform --> SendAPI["POST /api/wearable/ingest with Bearer Token"]
SendAPI --> APISuccess{"Ingest Success?"}
APISuccess --> |No| APIErr["Log Error and Respond 500"]
APISuccess --> |Yes| OkResp["Respond 200 Success"]
```

**Diagram sources**
- [QUICKSTART_WEARABLE.md:142-196](file://QUICKSTART_WEARABLE.md#L142-L196)

**Section sources**
- [QUICKSTART_WEARABLE.md:134-199](file://QUICKSTART_WEARABLE.md#L134-L199)

### Data Retrieval Patterns from Fitbit
The webhook proxy retrieves:
- Activity summaries (steps, calories, distance, floors, sedentary/light/fairly/very active minutes).
- Heart rate samples (latest or daily average).
- Sleep metrics (duration and composition).
- Additional metrics such as elevation gain and start time.

Transformation to ingest format:
- Map Fitbit fields to Cardio Sentinel’s data schema.
- Ensure numeric types and units match expectations.
- Include device metadata (deviceId, deviceType) and patient mapping.

**Section sources**
- [QUICKSTART_WEARABLE.md:146-182](file://QUICKSTART_WEARABLE.md#L146-L182)
- [WEARABLE_INTEGRATION.md:286-318](file://WEARABLE_INTEGRATION.md#L286-L318)

### Ingest Endpoint and Real-Time Broadcasting
The ingest endpoint validates JWT, persists wearable data, and emits Socket.IO events for real-time updates. It also computes telemetry metrics and broadcasts them to connected clients.

Processing logic:
- Validate presence of patientId and data payload.
- Persist WearableData to MongoDB with indexed fields.
- Emit wearable_update and telemetry_update events via Socket.IO.
- Return success response with persisted data.

```mermaid
sequenceDiagram
participant WH as "Webhook Receiver"
participant API as "Cardio Sentinel API"
participant CTRL as "ingestWearableData"
participant DB as "MongoDB"
participant WS as "Socket.IO"
WH->>API : "POST /api/wearable/ingest"
API->>CTRL : "Validate JWT and Request Body"
CTRL->>DB : "Save WearableData"
CTRL->>WS : "emit wearable_update"
CTRL->>WS : "emit telemetry_update"
CTRL-->>API : "201 Created with data"
```

**Diagram sources**
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)
- [server.js:20-36](file://backend/server.js#L20-L36)

**Section sources**
- [wearableController.js:74-153](file://backend/controllers/wearableController.js#L74-L153)
- [WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)

### Data Model and Indexing
The WearableData model defines the schema for storing wearable metrics, including heart rate, steps, calories, sleep duration, blood pressure, oxygen level, stress score, and skin temperature. It includes time-series optimization and indexing for efficient queries.

Key schema elements:
- Patient reference, device metadata, and timestamp.
- Nested blood pressure object.
- Boolean synced flag for data validity.
- Timeseries configuration for minute-granularity optimization.

**Section sources**
- [WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)

### Authentication and Authorization
Endpoints are protected with JWT-based middleware and role-based authorization:
- protect middleware verifies Bearer tokens and attaches user context.
- authorize middleware restricts routes to allowed roles.
- Auth endpoints issue JWT tokens for subsequent API access.

**Section sources**
- [auth.js:5-42](file://backend/middleware/auth.js#L5-L42)
- [authController.js:15-108](file://backend/controllers/authController.js#L15-L108)

### Testing the Integration
A test script demonstrates the complete wearable integration flow:
- Ingest wearable data via POST /api/wearable/ingest.
- Fetch latest data via GET /api/wearable/latest/:patientId.
- Retrieve history via GET /api/wearable/history/:patientId.
- Listen for real-time Socket.IO events.

**Section sources**
- [testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)

## Dependency Analysis
The backend integrates several libraries and services:
- Express for HTTP routing and middleware.
- Socket.IO for real-time event broadcasting.
- Axios for outbound HTTP calls to Fitbit and internal APIs.
- Helmet and CORS for security and cross-origin support.
- Rate limiting to prevent abuse.
- MongoDB via Mongoose for persistence.
- Redis client initialization for optional caching.

```mermaid
graph LR
P["package.json"]
E["Express"]
IO["Socket.IO"]
AX["Axios"]
HM["Helmet + CORS"]
RL["Rate Limit"]
MG["Mongoose"]
RD["Redis"]
P --> E
P --> IO
P --> AX
P --> HM
P --> RL
P --> MG
P --> RD
```

**Diagram sources**
- [package.json:12-28](file://backend/package.json#L12-L28)

**Section sources**
- [package.json:12-28](file://backend/package.json#L12-L28)
- [server.js:42-56](file://backend/server.js#L42-L56)

## Performance Considerations
- Real-time updates: Socket.IO enables zero-latency broadcasting of wearable updates.
- Polling fallback: The frontend polls every 2 seconds for latest data when Socket.IO is unavailable.
- Rate limiting: The backend enforces a 100-request window over 10 minutes to manage load.
- Data freshness: Latest data is filtered within a 24-hour window for retrieval endpoints.
- Caching: Optional Redis client initialization supports caching strategies for frequently accessed endpoints.

**Section sources**
- [WEARABLE_INTEGRATION.md:83-96](file://WEARABLE_INTEGRATION.md#L83-L96)
- [server.js:48-56](file://backend/server.js#L48-L56)
- [wearableController.js:173-182](file://backend/controllers/wearableController.js#L173-L182)

## Troubleshooting Guide
Common issues and resolutions:
- “No recent wearable data found”: Verify patientId, confirm ingestion, and ensure data is within the 24-hour window.
- Socket.IO not receiving updates: Confirm client connection, check ingest logs, and verify CORS configuration.
- High latency: Check network latency, MongoDB responsiveness, and consider Redis caching.
- Authentication failures: Ensure valid Bearer tokens and correct role-based access.
- Webhook errors: Validate Fitbit access token, check webhook URL registration, and inspect downstream ingest responses.

**Section sources**
- [WEARABLE_INTEGRATION.md:474-490](file://WEARABLE_INTEGRATION.md#L474-L490)
- [auth.js:12-28](file://backend/middleware/auth.js#L12-L28)

## Conclusion
The Fitbit integration leverages a webhook-driven proxy to continuously fetch and transform wearable data into Cardio Sentinel’s ingest format. With JWT-based authentication, Socket.IO real-time updates, and robust data modeling, the system supports live monitoring and rapid alerting. Proper token management, webhook verification, and adherence to rate limits and data freshness requirements ensure reliable operation at scale.

## Appendices

### OAuth 2.0 Authentication Flow
- Obtain Fitbit access tokens during user authorization.
- Store tokens securely (encrypted secrets or vault).
- Use access tokens to call Fitbit endpoints in the webhook handler.
- Refresh tokens as needed to maintain continuous access.

[No sources needed since this section provides general guidance]

### Secure Token Storage
- Environment variables for access tokens and secrets.
- Encryption at rest for sensitive configuration.
- Rotation policies for long-lived tokens.
- Principle of least privilege for webhook endpoints.

[No sources needed since this section provides general guidance]

### Webhook Verification and Subscription Management
- Fitbit requires challenge-response verification for webhooks.
- Maintain a registry of user subscriptions and associated tokens.
- Validate webhook signatures and handle retries.
- Manage subscription lifecycle (create, renew, cancel).

[No sources needed since this section provides general guidance]

### Data Transformation to Cardio Sentinel Ingest Format
- Map Fitbit fields to Cardio Sentinel schema.
- Normalize units and types.
- Include device metadata and patient mapping.
- Validate payloads before ingestion.

**Section sources**
- [QUICKSTART_WEARABLE.md:160-182](file://QUICKSTART_WEARABLE.md#L160-L182)
- [WEARABLE_INTEGRATION.md:286-318](file://WEARABLE_INTEGRATION.md#L286-L318)