# Alert Schema

<cite>
**Referenced Files in This Document**
- [Alert.js](file://backend/models/Alert.js)
- [HealthRecord.js](file://backend/models/HealthRecord.js)
- [User.js](file://backend/models/User.js)
- [alertService.js](file://backend/services/alertService.js)
- [alertController.js](file://backend/controllers/alertController.js)
- [alertRoutes.js](file://backend/routes/alertRoutes.js)
- [healthController.js](file://backend/controllers/healthController.js)
- [mlService.js](file://backend/services/mlService.js)
- [server.js](file://backend/server.js)
- [redis.js](file://backend/redis.js)
- [auth.js](file://backend/middleware/auth.js)
- [WearableData.js](file://backend/models/WearableData.js)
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
This document describes the Alert schema model and its ecosystem in the Cardio Sentinel system. It explains the alert structure, categorization, and escalation rules, and how alerts relate to HealthRecord and User models. It also covers automatic alert generation from health analytics and manual alert creation pathways, along with integration into the real-time communication system for instant notifications to authorized users.

## Project Structure
The Alert subsystem spans models, services, controllers, routes, middleware, and real-time infrastructure:
- Model layer defines the Alert schema and relationships to User and HealthRecord.
- Services encapsulate alert evaluation and creation logic.
- Controllers expose endpoints for retrieving and acknowledging alerts.
- Routes enforce authentication and role-based authorization.
- Middleware handles JWT-based authentication and role checks.
- Real-time infrastructure (Socket.IO) broadcasts alerts to connected clients.
- Redis provides optional caching support.

```mermaid
graph TB
subgraph "Models"
A["Alert.js"]
U["User.js"]
HR["HealthRecord.js"]
WD["WearableData.js"]
end
subgraph "Services"
AS["alertService.js"]
MLS["mlService.js"]
end
subgraph "Controllers"
AC["alertController.js"]
HC["healthController.js"]
end
subgraph "Routing"
AR["alertRoutes.js"]
end
subgraph "Middleware"
AM["auth.js"]
end
subgraph "Realtime"
SV["server.js"]
RDS["redis.js"]
end
A --> U
A --> HR
AS --> A
AS --> HR
AS --> MLS
AC --> A
AR --> AC
AR --> AM
HC --> AS
HC --> MLS
HC --> HR
SV --> AC
RDS --> SV
```

**Diagram sources**
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [alertController.js:1-45](file://backend/controllers/alertController.js#L1-L45)
- [alertRoutes.js:1-11](file://backend/routes/alertRoutes.js#L1-L11)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [server.js:1-118](file://backend/server.js#L1-L118)
- [redis.js:1-39](file://backend/redis.js#L1-L39)

**Section sources**
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [alertController.js:1-45](file://backend/controllers/alertController.js#L1-L45)
- [alertRoutes.js:1-11](file://backend/routes/alertRoutes.js#L1-L11)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [server.js:1-118](file://backend/server.js#L1-L118)
- [redis.js:1-39](file://backend/redis.js#L1-L39)

## Core Components
- Alert model: Defines alert identity, categorization, severity, content, read status, and metadata linking to HealthRecord and risk analysis.
- User model: Provides patient and doctor identities referenced by alerts.
- HealthRecord model: Supplies clinical context and risk metrics used to trigger alerts.
- alertService: Evaluates AI risk scores and creates alerts accordingly.
- healthController: Orchestrates health record creation, AI analysis, and alert triggering.
- alertController: Exposes endpoints to fetch doctor-specific alerts and mark them as read.
- alertRoutes: Enforces authentication and authorization for alert endpoints.
- auth middleware: Validates JWT tokens and role checks.
- Real-time infrastructure: Socket.IO server for broadcasting alerts; Redis client for optional caching.

Key schema fields and semantics:
- type: Severity classification for alerts (critical, warning, info).
- category: Functional domain of the alert (vitals, medication, appointment, risk-detection).
- title and message: Human-readable notification content.
- patient and doctor: ObjectId references to User model.
- isRead: Boolean flag indicating whether the alert was viewed by the doctor.
- metadata.healthRecordId: Reference to the originating HealthRecord.
- metadata.riskScore: Numeric risk score associated with the alert.
- metadata.actionRequired: Boolean flag indicating urgency.

**Section sources**
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)
- [User.js:5-54](file://backend/models/User.js#L5-L54)
- [HealthRecord.js:4-87](file://backend/models/HealthRecord.js#L4-L87)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [alertController.js:8-22](file://backend/controllers/alertController.js#L8-L22)
- [alertRoutes.js:7-8](file://backend/routes/alertRoutes.js#L7-L8)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)

## Architecture Overview
The alert lifecycle integrates wearable data ingestion, health record creation, AI risk analysis, and alert generation. Alerts are persisted and broadcast to the doctor’s real-time dashboard.

```mermaid
sequenceDiagram
participant Device as "Wearable Device"
participant API as "healthController.createHealthRecord"
participant ML as "mlService.analyzeHealthRecord"
participant AlertSvc as "alertService.evaluateAndCreateAlert"
participant AlertDoc as "Alert Model"
participant DB as "MongoDB"
participant WS as "Socket.IO Server"
participant Doctor as "Doctor Dashboard"
Device->>API : "Submit health/wearable data"
API->>ML : "Analyze vitals/lab/lifestyle/wearable"
ML-->>API : "riskScore, riskLevel, riskFactors"
API->>DB : "Persist HealthRecord with aiAnalysis"
API->>AlertSvc : "Trigger alert evaluation (riskScore)"
AlertSvc->>AlertDoc : "Create Alert with type/category/title/message"
AlertSvc->>DB : "Persist Alert"
AlertSvc-->>WS : "Emit 'new_alert'"
WS-->>Doctor : "Broadcast alert to connected clients"
```

**Diagram sources**
- [healthController.js:24-64](file://backend/controllers/healthController.js#L24-L64)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)
- [server.js:20-36](file://backend/server.js#L20-L36)

## Detailed Component Analysis

### Alert Schema Model
The Alert schema defines the structure and constraints for health event notifications:
- Identity and relationships:
  - patient: required ObjectId referencing User.
  - doctor: optional ObjectId referencing User.
- Categorization and severity:
  - type: enum [critical, warning, info], default info.
  - category: enum [vitals, medication, appointment, risk-detection].
- Content:
  - title: required string.
  - message: required string.
- Status and timestamps:
  - isRead: boolean, default false.
  - createdAt: Date, default now.
- Metadata:
  - healthRecordId: ObjectId reference to HealthRecord.
  - riskScore: number.
  - actionRequired: boolean.

```mermaid
classDiagram
class Alert {
+ObjectId patient
+ObjectId doctor
+Enum type
+Enum category
+String title
+String message
+Boolean isRead
+Date createdAt
+Object metadata
}
class User {
+String name
+String email
+String role
}
class HealthRecord {
+ObjectId patient
+ObjectId doctor
+Number riskScore
+Object aiAnalysis
}
Alert --> User : "references"
Alert --> HealthRecord : "metadata.healthRecordId"
```

**Diagram sources**
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)
- [User.js:5-54](file://backend/models/User.js#L5-L54)
- [HealthRecord.js:4-87](file://backend/models/HealthRecord.js#L4-L87)

**Section sources**
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)

### Alert Categorization and Escalation Workflow
Alerts are automatically categorized and escalated based on AI risk scores derived from health records:
- Risk thresholds:
  - riskScore >= 80 → type: critical, category: risk-detection, actionRequired: true.
  - riskScore >= 60 → type: warning, category: risk-detection, actionRequired: true.
  - riskScore >= 40 → type: info, category: risk-detection.
  - riskScore < 40 → no alert generated.
- Titles and messages reflect the severity and domain.

```mermaid
flowchart TD
Start(["Evaluate AI Analysis"]) --> CheckRisk["Extract riskScore"]
CheckRisk --> RiskValid{"riskScore exists?"}
RiskValid --> |No| EndNoop["Do nothing"]
RiskValid --> |Yes| Thresholds["Compare against thresholds"]
Thresholds --> Crit{"riskScore >= 80?"}
Crit --> |Yes| CreateCrit["Create critical alert<br/>category: risk-detection<br/>actionRequired: true"]
Crit --> |No| Warn{"riskScore >= 60?"}
Warn --> |Yes| CreateWarn["Create warning alert<br/>category: risk-detection<br/>actionRequired: true"]
Warn --> |No| Info{"riskScore >= 40?"}
Info --> |Yes| CreateInfo["Create info alert<br/>category: risk-detection"]
Info --> |No| EndNoop
CreateCrit --> Persist["Persist Alert"]
CreateWarn --> Persist
CreateInfo --> Persist
Persist --> End(["Done"])
```

**Diagram sources**
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)

**Section sources**
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)

### Automatic Alert Generation from Analytics
Automatic alerts are triggered during health record creation:
- After persisting a HealthRecord, the system computes AI analysis via mlService.
- If riskScore meets thresholds, alertService evaluates and persists an Alert.
- The Alert includes metadata.healthRecordId, riskScore, and actionRequired.

```mermaid
sequenceDiagram
participant HC as "healthController"
participant MLS as "mlService"
participant AS as "alertService"
participant DB as "MongoDB"
participant WS as "Socket.IO"
HC->>MLS : "analyzeHealthRecord(record)"
MLS-->>HC : "aiAnalysis {riskScore, ...}"
HC->>DB : "save HealthRecord"
HC->>AS : "evaluateAndCreateAlert(patientId, doctorId, aiAnalysis, recordId)"
AS->>DB : "create Alert"
AS-->>WS : "emit 'new_alert'"
```

**Diagram sources**
- [healthController.js:24-64](file://backend/controllers/healthController.js#L24-L64)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)
- [server.js:20-36](file://backend/server.js#L20-L36)

**Section sources**
- [healthController.js:24-64](file://backend/controllers/healthController.js#L24-L64)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)

### Manual Alert Creation by Healthcare Providers
Manual alerts are created by authorized users (doctors) through the alert endpoint. The workflow:
- Endpoint: GET /api/alerts (doctor-only) returns unread alerts sorted by recency.
- Endpoint: PUT /api/alerts/:id/read marks an alert as read.
- Authentication and authorization enforced via JWT and role checks.

```mermaid
sequenceDiagram
participant Doctor as "Doctor Client"
participant Auth as "auth.js"
participant Route as "alertRoutes.js"
participant Ctrl as "alertController.js"
participant DB as "MongoDB"
Doctor->>Route : "GET /api/alerts"
Route->>Auth : "protect(), authorize('doctor')"
Auth-->>Route : "req.user"
Route->>Ctrl : "getDoctorAlerts()"
Ctrl->>DB : "find({ doctor : req.user.id }).sort({ createdAt : -1 })"
DB-->>Ctrl : "alerts"
Ctrl-->>Doctor : "200 OK with alerts"
Doctor->>Route : "PUT /api/alerts/ : id/read"
Route->>Auth : "protect()"
Auth-->>Route : "req.user"
Route->>Ctrl : "markAlertRead()"
Ctrl->>DB : "findByIdAndUpdate(..., { isRead : true }, { new : true })"
DB-->>Ctrl : "updated alert"
Ctrl-->>Doctor : "200 OK with alert"
```

**Diagram sources**
- [alertRoutes.js:7-8](file://backend/routes/alertRoutes.js#L7-L8)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [alertController.js:8-44](file://backend/controllers/alertController.js#L8-L44)
- [Alert.js:31-34](file://backend/models/Alert.js#L31-L34)

**Section sources**
- [alertRoutes.js:7-8](file://backend/routes/alertRoutes.js#L7-L8)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [alertController.js:8-44](file://backend/controllers/alertController.js#L8-L44)

### Relationship with HealthRecord and User Models
- Alert.metadata.healthRecordId links alerts to the originating HealthRecord, enabling contextual retrieval of vitals, labs, and AI analysis.
- Alert.patient and Alert.doctor reference User documents, allowing display of patient and doctor identities.
- Populated fields in controllers provide enriched context for UI consumption.

```mermaid
erDiagram
USER {
ObjectId _id PK
string name
string email
string role
}
HEALTHRECORD {
ObjectId _id PK
ObjectId patient FK
ObjectId doctor FK
number riskScore
}
ALERT {
ObjectId _id PK
ObjectId patient FK
ObjectId doctor FK
enum type
enum category
string title
string message
boolean isRead
date createdAt
object metadata
}
USER ||--o{ HEALTHRECORD : "references"
USER ||--o{ ALERT : "references"
HEALTHRECORD ||--o{ ALERT : "metadata.healthRecordId"
```

**Diagram sources**
- [User.js:5-54](file://backend/models/User.js#L5-L54)
- [HealthRecord.js:4-87](file://backend/models/HealthRecord.js#L4-L87)
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)

**Section sources**
- [HealthRecord.js:4-87](file://backend/models/HealthRecord.js#L4-L87)
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)
- [alertController.js:10-12](file://backend/controllers/alertController.js#L10-L12)

### Real-Time Communication Integration
Alerts are broadcast to connected clients via Socket.IO:
- server.js initializes Socket.IO and exposes io on the app instance.
- alertService emits a 'new_alert' event upon successful alert creation.
- Doctor dashboard listens for 'new_alert' to update the alert panel and unread counters.

```mermaid
sequenceDiagram
participant AS as "alertService"
participant IO as "Socket.IO Server"
participant DocUI as "Doctor Dashboard"
AS->>IO : "emit('new_alert', alertPayload)"
IO-->>DocUI : "Deliver alert to subscribed sockets"
DocUI->>DocUI : "Update unread count and alert list"
```

**Diagram sources**
- [alertService.js:40-52](file://backend/services/alertService.js#L40-L52)
- [server.js:20-36](file://backend/server.js#L20-L36)

**Section sources**
- [server.js:20-36](file://backend/server.js#L20-L36)
- [alertService.js:40-52](file://backend/services/alertService.js#L40-L52)

### Sample Alert Documents
Below are representative alert documents illustrating different severity levels and resolution statuses. These samples demonstrate typical field values and relationships.

- Critical alert (high-risk detection)
  - type: critical
  - category: risk-detection
  - title: "Critical cardiovascular risk detected"
  - message: "AI detected significant deviation and high cardiovascular risk. Immediate review recommended."
  - metadata.actionRequired: true
  - metadata.riskScore: 85
  - metadata.healthRecordId: ObjectId reference to HealthRecord
  - isRead: false

- Warning alert (worsening trend)
  - type: warning
  - category: risk-detection
  - title: "Worsening cardiovascular trend"
  - message: "Progressive cardiovascular risk detected. Close monitoring advised."
  - metadata.actionRequired: true
  - metadata.riskScore: 65
  - metadata.healthRecordId: ObjectId reference to HealthRecord
  - isRead: false

- Info alert (mild deviation)
  - type: info
  - category: risk-detection
  - title: "Mild health deviation detected"
  - message: "Minor deviation from baseline observed. No immediate action required."
  - metadata.actionRequired: false
  - metadata.riskScore: 45
  - metadata.healthRecordId: ObjectId reference to HealthRecord
  - isRead: false

- Resolved alert (marked as read)
  - isRead: true
  - Other fields identical to the info alert above

Note: The actual ObjectId values and precise message texts are determined at runtime by the alert evaluation logic.

**Section sources**
- [alertService.js:14-38](file://backend/services/alertService.js#L14-L38)
- [Alert.js:31-34](file://backend/models/Alert.js#L31-L34)

## Dependency Analysis
The Alert subsystem exhibits clear separation of concerns:
- Controllers depend on models and services.
- Services depend on models and external analysis.
- Routes depend on controllers and middleware.
- Real-time layer depends on services and server initialization.

```mermaid
graph LR
AR["alertRoutes.js"] --> AC["alertController.js"]
AC --> A["Alert.js"]
AR --> AM["auth.js"]
HC["healthController.js"] --> AS["alertService.js"]
AS --> A
AS --> MLS["mlService.js"]
HC --> HR["HealthRecord.js"]
HC --> MLS
SV["server.js"] --> AC
RDS["redis.js"] --> SV
```

**Diagram sources**
- [alertRoutes.js:1-11](file://backend/routes/alertRoutes.js#L1-L11)
- [alertController.js:1-45](file://backend/controllers/alertController.js#L1-L45)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [server.js:1-118](file://backend/server.js#L1-L118)
- [redis.js:1-39](file://backend/redis.js#L1-L39)

**Section sources**
- [alertRoutes.js:1-11](file://backend/routes/alertRoutes.js#L1-L11)
- [alertController.js:1-45](file://backend/controllers/alertController.js#L1-L45)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [server.js:1-118](file://backend/server.js#L1-L118)

## Performance Considerations
- Indexing recommendations:
  - Compound index on Alert(doctor, createdAt, isRead) to optimize doctor alert queries and unread counts.
  - Ensure ObjectId indexes on patient and doctor fields for fast joins.
- Population strategies:
  - Populate only necessary fields (e.g., name, age, gender) to reduce payload sizes.
- Real-time scaling:
  - Use Redis-backed Socket.IO stores for horizontal scaling if needed.
- Caching:
  - Optional Redis client can cache frequently accessed metadata or user roles to reduce DB load.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Unauthorized access to alerts:
  - Ensure requests include a valid Bearer token and the user has role doctor.
  - Verify auth middleware and route authorization logic.
- Alerts not appearing in the UI:
  - Confirm Socket.IO server is initialized and emitting 'new_alert'.
  - Check doctor dashboard listeners for 'new_alert' and unread counter updates.
- Missing alert metadata:
  - Validate that health record creation triggers AI analysis and alert evaluation.
  - Confirm Alert.metadata.healthRecordId is populated and points to an existing HealthRecord.

**Section sources**
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [alertRoutes.js:7-8](file://backend/routes/alertRoutes.js#L7-L8)
- [server.js:20-36](file://backend/server.js#L20-L36)
- [healthController.js:56-64](file://backend/controllers/healthController.js#L56-L64)

## Conclusion
The Alert schema provides a robust foundation for capturing and communicating critical health events. Its integration with HealthRecord and User models ensures contextual awareness, while automatic alert generation from AI-driven risk analysis enables proactive care. The real-time communication layer guarantees instant visibility to authorized users, supporting timely interventions.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Appendix A: Alert Fields Reference
- type: Enum [critical, warning, info]
- category: Enum [vitals, medication, appointment, risk-detection]
- title: String (required)
- message: String (required)
- patient: ObjectId (required, references User)
- doctor: ObjectId (optional, references User)
- isRead: Boolean (default false)
- createdAt: Date (default now)
- metadata.healthRecordId: ObjectId (references HealthRecord)
- metadata.riskScore: Number
- metadata.actionRequired: Boolean

**Section sources**
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)