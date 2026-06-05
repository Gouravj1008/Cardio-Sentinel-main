# Alert and Notification API

<cite>
**Referenced Files in This Document**
- [alertRoutes.js](file://backend/routes/alertRoutes.js)
- [alertController.js](file://backend/controllers/alertController.js)
- [Alert.js](file://backend/models/Alert.js)
- [alertService.js](file://backend/services/alertService.js)
- [server.js](file://backend/server.js)
- [errorHandler.js](file://backend/middleware/errorHandler.js)
- [auditLogger.js](file://backend/utils/auditLogger.js)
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
This document provides comprehensive API documentation for the alert and notification system. It covers alert management endpoints for retrieving and acknowledging alerts, the alert data model, severity levels, and integration points for real-time delivery and audit logging. It also outlines current capabilities and extension points for notification preferences, escalation policies, and external notification integrations.

## Project Structure
The alert system spans routing, controller, model, service, server, error handling, and audit utilities:

- Routes define the HTTP endpoints for alerts
- Controllers implement request handling and response formatting
- Model defines the alert data schema
- Service evaluates risk and creates alerts
- Server initializes the API and WebSocket infrastructure
- Error handler standardizes error responses
- Audit logger captures operational traces

```mermaid
graph TB
subgraph "API Layer"
R["Routes<br/>alertRoutes.js"]
C["Controllers<br/>alertController.js"]
S["Services<br/>alertService.js"]
end
M["Models<br/>Alert.js"]
SVR["Server<br/>server.js"]
EH["Error Handler<br/>errorHandler.js"]
AL["Audit Logger<br/>auditLogger.js"]
SVR --> R
R --> C
C --> S
S --> M
C --> M
SVR --> EH
S --> AL
```

**Diagram sources**
- [alertRoutes.js:1-11](file://backend/routes/alertRoutes.js#L1-L11)
- [alertController.js:1-45](file://backend/controllers/alertController.js#L1-L45)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)

**Section sources**
- [alertRoutes.js:1-11](file://backend/routes/alertRoutes.js#L1-L11)
- [alertController.js:1-45](file://backend/controllers/alertController.js#L1-L45)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)

## Core Components
- Alert model: Defines fields for patient, doctor, severity, category, title, message, read status, creation timestamp, and metadata.
- Alert service: Evaluates AI risk scores and creates alerts with appropriate severity and messaging.
- Alert routes and controller: Expose GET /api/alerts and PUT /api/alerts/:id/read endpoints with role-based authorization.
- Server: Initializes Express, Socket.IO for real-time telemetry, and registers routes.
- Error handling: Centralized error response formatting.
- Audit logging: Utility to capture user actions and metadata.

**Section sources**
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)
- [alertRoutes.js:7-8](file://backend/routes/alertRoutes.js#L7-L8)
- [alertController.js:8-22](file://backend/controllers/alertController.js#L8-L22)
- [alertController.js:29-44](file://backend/controllers/alertController.js#L29-L44)
- [server.js:20-48](file://backend/server.js#L20-L48)
- [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)
- [auditLogger.js:7-46](file://backend/utils/auditLogger.js#L7-L46)

## Architecture Overview
The alert workflow integrates AI risk evaluation with alert persistence and real-time delivery:

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Express Server"
participant Route as "Alert Routes"
participant Ctrl as "Alert Controller"
participant Svc as "Alert Service"
participant Model as "Alert Model"
participant WS as "Socket.IO Server"
Client->>API : "POST /api/health (trigger AI analysis)"
API->>Route : "Forward request"
Route->>Svc : "evaluateAndCreateAlert(...)"
Svc->>Model : "Create Alert with severity/type"
Model-->>Svc : "Persisted Alert"
Svc-->>Route : "Success"
Route-->>Client : "201 Created"
Note over WS,Client : "Real-time telemetry updates emitted via WebSocket"
```

**Diagram sources**
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)
- [server.js:20-48](file://backend/server.js#L20-L48)

## Detailed Component Analysis

### Alert Data Model
The Alert model defines the alert entity with the following fields:
- patient: Reference to the patient user
- doctor: Reference to the treating doctor
- type: Severity level (enum: critical, warning, info)
- category: Alert category (enum: vitals, medication, appointment, risk-detection)
- title: Short description
- message: Detailed alert content
- isRead: Read/unread flag
- createdAt: Timestamp
- metadata: Additional structured data including healthRecordId, riskScore, and actionRequired

```mermaid
erDiagram
ALERT {
objectid _id PK
objectid patient FK
objectid doctor FK
enum type
enum category
string title
string message
boolean isRead
datetime createdAt
object metadata
}
USER {
objectid _id PK
string name
string role
}
USER ||--o{ ALERT : "treated_by(doctor)"
USER ||--o{ ALERT : "has(patient)"
```

**Diagram sources**
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)

**Section sources**
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)

### Alert Management Endpoints

#### GET /api/alerts
- Method: GET
- URL: /api/alerts
- Authentication: Required (protected route)
- Authorization: Doctor role required
- Description: Retrieves alerts for the authenticated doctor, sorted by newest first, with patient populated
- Response: success flag, count, and array of alert objects
- Notes: Populated patient includes name, age, and gender

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Express Server"
participant Route as "Alert Routes"
participant Ctrl as "Alert Controller"
participant Model as "Alert Model"
Client->>API : "GET /api/alerts"
API->>Route : "GET /api/alerts"
Route->>Ctrl : "getDoctorAlerts(req,res,next)"
Ctrl->>Model : "find({ doctor : req.user.id }).sort().populate()"
Model-->>Ctrl : "Alerts[]"
Ctrl-->>Client : "{ success, count, data }"
```

**Diagram sources**
- [alertRoutes.js:7](file://backend/routes/alertRoutes.js#L7)
- [alertController.js:8-22](file://backend/controllers/alertController.js#L8-L22)
- [Alert.js:5-13](file://backend/models/Alert.js#L5-L13)

**Section sources**
- [alertRoutes.js:7](file://backend/routes/alertRoutes.js#L7)
- [alertController.js:8-22](file://backend/controllers/alertController.js#L8-L22)

#### PUT /api/alerts/:id/read
- Method: PUT
- URL: /api/alerts/:id/read
- Authentication: Required (protected route)
- Description: Marks a specific alert as read by updating isRead to true
- Response: success flag and updated alert object
- Notes: Uses alert ID from path parameter

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Express Server"
participant Route as "Alert Routes"
participant Ctrl as "Alert Controller"
participant Model as "Alert Model"
Client->>API : "PUT /api/alerts/ : id/read"
API->>Route : "PUT /api/alerts/ : id/read"
Route->>Ctrl : "markAlertRead(req,res,next)"
Ctrl->>Model : "findByIdAndUpdate({ isRead : true }, { new : true })"
Model-->>Ctrl : "Updated Alert"
Ctrl-->>Client : "{ success, data }"
```

**Diagram sources**
- [alertRoutes.js:8](file://backend/routes/alertRoutes.js#L8)
- [alertController.js:29-44](file://backend/controllers/alertController.js#L29-L44)

**Section sources**
- [alertRoutes.js:8](file://backend/routes/alertRoutes.js#L8)
- [alertController.js:29-44](file://backend/controllers/alertController.js#L29-L44)

### Alert Creation and Severity Mapping
Alerts are created by evaluating AI risk scores. The service maps risk score ranges to severity levels and categories, then persists the alert.

```mermaid
flowchart TD
Start(["evaluateAndCreateAlert"]) --> CheckAI["Check aiAnalysis.riskScore"]
CheckAI --> |Missing| Exit["Return (no alert)"]
CheckAI --> |Present| Risk["Get riskScore"]
Risk --> Range1{"risk >= 80?"}
Range1 --> |Yes| Critical["type=critical<br/>title/caption/actionRequired set"]
Range1 --> |No| Range2{"risk >= 60?"}
Range2 --> |Yes| Warning["type=warning<br/>title/caption/actionRequired set"]
Range2 --> |No| Range3{"risk >= 40?"}
Range3 --> |Yes| Info["type=info<br/>title/caption/actionRequired=false"]
Range3 --> |No| Default["type=info<br/>default title/message"]
Critical --> Create["Create Alert with metadata"]
Warning --> Create
Info --> Create
Default --> Create
Create --> Exit
```

**Diagram sources**
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)

**Section sources**
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)

### Real-Time Alert Delivery via WebSocket
The server initializes Socket.IO and emits periodic telemetry updates. While the current implementation focuses on telemetry, the same mechanism can be leveraged for real-time alert delivery by emitting alert events to subscribed clients.

```mermaid
sequenceDiagram
participant Server as "server.js"
participant IO as "Socket.IO"
participant Client as "Client"
Server->>IO : "Initialize Server"
Server->>IO : "Emit telemetry_update periodically"
IO-->>Client : "telemetry_update payload"
Note over Server,Client : "Extend to emit alert events to subscribers"
```

**Diagram sources**
- [server.js:20-48](file://backend/server.js#L20-L48)

**Section sources**
- [server.js:20-48](file://backend/server.js#L20-L48)

### Audit Trails for Alert Actions
The audit logger utility captures user actions with request metadata. It can be integrated to log alert-related operations such as creation, read acknowledgment, and resolution.

```mermaid
flowchart TD
A["Alert Action Detected"] --> B["Collect user, action, resource"]
B --> C["Extract IP and User-Agent"]
C --> D["Build auditEntry with metadata"]
D --> E{"Development?"}
E --> |Yes| F["Console log auditEntry"]
E --> |No| G["TODO: Persist to DB"]
F --> H["Return auditEntry"]
G --> H
```

**Diagram sources**
- [auditLogger.js:7-46](file://backend/utils/auditLogger.js#L7-L46)

**Section sources**
- [auditLogger.js:7-46](file://backend/utils/auditLogger.js#L7-L46)

## Dependency Analysis
The alert system exhibits clear separation of concerns with minimal coupling:

- Routes depend on controllers
- Controllers depend on models and services
- Services depend on models and external systems (AI)
- Server composes routes and provides runtime environment
- Error handler is globally registered
- Audit logger is invoked by services

```mermaid
graph LR
Routes["alertRoutes.js"] --> Controller["alertController.js"]
Controller --> Model["Alert.js"]
Controller --> Service["alertService.js"]
Service --> Model
Server["server.js"] --> Routes
Server --> ErrorHandler["errorHandler.js"]
Service --> Audit["auditLogger.js"]
```

**Diagram sources**
- [alertRoutes.js:1-11](file://backend/routes/alertRoutes.js#L1-L11)
- [alertController.js:1-45](file://backend/controllers/alertController.js#L1-L45)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [server.js:70-88](file://backend/server.js#L70-L88)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)

**Section sources**
- [alertRoutes.js:1-11](file://backend/routes/alertRoutes.js#L1-L11)
- [alertController.js:1-45](file://backend/controllers/alertController.js#L1-L45)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [server.js:70-88](file://backend/server.js#L70-L88)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)

## Performance Considerations
- Indexing: Add database indexes on Alert fields frequently queried (doctor, createdAt, isRead) to optimize retrieval performance.
- Pagination: For large alert histories, implement pagination in GET /api/alerts to limit response sizes.
- Caching: Introduce Redis caching for recent alerts per doctor to reduce database load.
- Asynchronous processing: Offload alert creation to a queue to decouple AI analysis from alert persistence.
- WebSocket scaling: Use a production-grade WebSocket solution (e.g., Redis-backed Socket.IO cluster) for horizontal scaling.

## Troubleshooting Guide
Common errors and their handling:

- Resource not found (invalid ObjectId): CastError mapped to 404 with "Resource not found".
- Duplicate field values: Duplicate key error mapped to 400 with "Duplicate field value entered".
- Validation errors: ValidationError mapped to 400 with aggregated error messages.
- Server errors: Unhandled errors default to 500 with generic "Server Error".

Operational checks:
- Verify MongoDB connectivity during startup; server halts if connection fails.
- Confirm Redis health test runs and logs; continue gracefully if unavailable.
- Ensure Socket.IO initialization succeeds and telemetry updates are emitted.

**Section sources**
- [errorHandler.js:8-24](file://backend/middleware/errorHandler.js#L8-L24)
- [server.js:92-119](file://backend/server.js#L92-L119)
- [server.js:98-109](file://backend/server.js#L98-L109)

## Conclusion
The alert and notification system provides a solid foundation for alert retrieval and acknowledgment, with robust risk-based alert creation and real-time telemetry delivery via WebSocket. Extending the system to support comprehensive notification preferences, escalation policies, and external notification channels would enhance operational responsiveness. Integrating audit logging for alert actions ensures compliance and traceability. The current architecture supports incremental enhancements while maintaining clear separation of concerns.