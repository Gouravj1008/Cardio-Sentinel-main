# Data Governance and Lifecycle Management

<cite>
**Referenced Files in This Document**
- [auditLogger.js](file://backend/utils/auditLogger.js)
- [auditLogger.js](file://ml-models/utils/auditLogger.js)
- [HealthRecord.js](file://backend/models/HealthRecord.js)
- [healthController.js](file://backend/controllers/healthController.js)
- [healthRoutes.js](file://backend/routes/healthRoutes.js)
- [auth.js](file://backend/middleware/auth.js)
- [User.js](file://backend/models/User.js)
- [Alert.js](file://backend/models/Alert.js)
- [Alert.js](file://backend/services/alertService.js)
- [AuditLog.js](file://ml-models/models/AuditLog.js)
- [server.js](file://backend/server.js)
- [database.js](file://backend/config/database.js)
- [ARCHITECTURE_VISUAL.md](file://ARCHITECTURE_VISUAL.md)
- [requirements.md](file://requirements.md)
- [design.md](file://design.md)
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
This document defines health data governance and lifecycle management for the Cardio Sentinel system. It covers data retention and secure deletion, audit trail implementation via the audit logger utility, healthcare privacy and HIPAA compliance considerations, access control mechanisms for health records, lifecycle stages from creation through archival and secure destruction, validation and integrity measures, backup and recovery, disaster recovery planning, access logging, data lineage tracking, compliance reporting, and anonymization techniques for research. The content is grounded in the repository’s code and architecture documents.

## Project Structure
The system is organized into:
- Backend API with Express, Mongoose, JWT-based auth, and audit logging
- Machine learning models and audit logging in a separate module
- Frontend SPA (React) and Next.js UI components
- ML microservice for analytics
- Docker and deployment artifacts

Key governance-relevant areas:
- Authentication and authorization middleware
- Health record model and controller
- Audit logging utilities (backend and ML)
- Alerting and storage models
- Server configuration and database connection
- Architecture and compliance statements

```mermaid
graph TB
subgraph "Backend API"
SRV["server.js"]
AUTH["auth.js"]
HRCTRL["healthController.js"]
HRR["healthRoutes.js"]
AUDU["backend/utils/auditLogger.js"]
AUDML["ml-models/utils/auditLogger.js"]
HRM["HealthRecord.js"]
ALM["Alert.js"]
USR["User.js"]
DB["database.js"]
end
subgraph "ML Module"
AUDLOG["ml-models/models/AuditLog.js"]
end
SRV --> HRR
HRR --> HRCTRL
HRCTRL --> HRM
HRCTRL --> AUDU
AUDU --> AUDLOG
AUDML --> AUDLOG
AUTH --> SRV
SRV --> DB
HRCTRL --> ALM
HRCTRL --> USR
```

**Diagram sources**
- [server.js:1-130](file://backend/server.js#L1-L130)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [healthRoutes.js:1-28](file://backend/routes/healthRoutes.js#L1-L28)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [auditLogger.js](file://backend/utils/auditLogger.js:1-48)
- [auditLogger.js](file://ml-models/utils/auditLogger.js:1-25)
- [AuditLog.js](file://ml-models/models/AuditLog.js:1-24)
- [database.js:1-24](file://backend/config/database.js#L1-L24)

**Section sources**
- [server.js:1-130](file://backend/server.js#L1-L130)
- [healthRoutes.js:1-28](file://backend/routes/healthRoutes.js#L1-L28)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [auditLogger.js](file://backend/utils/auditLogger.js:1-48)
- [auditLogger.js](file://ml-models/utils/auditLogger.js:1-25)
- [AuditLog.js](file://ml-models/models/AuditLog.js:1-24)
- [database.js:1-24](file://backend/config/database.js#L1-L24)

## Core Components
- Health Record Model: Defines the schema for clinical and wearable data, computed fields (e.g., BMI), and timestamps.
- Health Controller: Orchestrates creation, retrieval, updates, and AI analysis; emits audit logs and triggers alerts.
- Audit Logger Utilities: Capture user actions, resource access, IP, and user agent; backend utility supports development console logging and placeholder for persistence; ML utility persists to a dedicated AuditLog model.
- Authentication and Authorization Middleware: Enforces JWT verification and role-based access control.
- Alerts Model and Service: Encapsulate risk-based alerts and metadata for downstream care.
- Server and Database: Configure security headers, rate limiting, CORS, and connect to MongoDB with DNS override for Atlas.

**Section sources**
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [auditLogger.js](file://backend/utils/auditLogger.js:7-47)
- [auditLogger.js](file://ml-models/utils/auditLogger.js:3-24)
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [Alert.js](file://backend/services/alertService.js:6-53)
- [server.js:50-88](file://backend/server.js#L50-L88)
- [database.js:8-21](file://backend/config/database.js#L8-L21)

## Architecture Overview
The system enforces layered security and governance:
- Authentication: JWT bearer tokens verified on each request
- Authorization: Role-based access control (patient, doctor, admin)
- Data Validation: Mongoose schema validation, numeric bounds, sanitization
- Network Security: HTTPS/TLS, CORS, Helmet, rate limiting
- Data Storage: MongoDB with encryption at rest, backup encryption, access logs, and 7-year retention aligned with HIPAA

```mermaid
graph TB
CLI["Client"]
GW["Express Server<br/>security headers, rate limit, CORS"]
AUTH["JWT + RBAC Middleware"]
CTRL["Controllers"]
MODEL["Mongoose Models"]
DB["MongoDB"]
AUD["Audit Logger (Backend)"]
AUDML["Audit Logger (ML)"]
CLI --> GW --> AUTH --> CTRL --> MODEL --> DB
CTRL --> AUD
AUD --> AUDML --> AUDLOG["AuditLog Model"]
```

**Diagram sources**
- [server.js:50-88](file://backend/server.js#L50-L88)
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [auditLogger.js](file://backend/utils/auditLogger.js:7-47)
- [auditLogger.js](file://ml-models/utils/auditLogger.js:3-24)
- [AuditLog.js](file://ml-models/models/AuditLog.js:1-24)

**Section sources**
- [ARCHITECTURE_VISUAL.md:474-529](file://ARCHITECTURE_VISUAL.md#L474-L529)
- [server.js:50-88](file://backend/server.js#L50-L88)
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)

## Detailed Component Analysis

### Audit Trail Implementation
The audit logging system captures user actions against resources with contextual metadata:
- Backend utility extracts IP and user agent, logs in development, and includes a placeholder for persistent storage
- ML utility persists entries to a dedicated AuditLog model with user, action, resource, IP, user agent, timestamp, and metadata
- Controllers trigger audit logging after critical operations (e.g., creating health records)

```mermaid
sequenceDiagram
participant C as "Client"
participant S as "Server"
participant M as "Middleware"
participant HC as "HealthController"
participant AU as "Backend AuditLogger"
participant AM as "ML AuditLogger"
participant AL as "AuditLog"
C->>S : "HTTP Request"
S->>M : "JWT + RBAC"
M-->>S : "Authorized"
S->>HC : "Route Handler"
HC->>AU : "logAudit({...})"
AU-->>HC : "Development console log"
HC->>AM : "Persist audit (ML)"
AM->>AL : "Create AuditLog"
AL-->>AM : "Success"
HC-->>C : "Response"
```

**Diagram sources**
- [healthController.js:39-49](file://backend/controllers/healthController.js#L39-L49)
- [auditLogger.js](file://backend/utils/auditLogger.js:7-47)
- [auditLogger.js](file://ml-models/utils/auditLogger.js:3-24)
- [AuditLog.js](file://ml-models/models/AuditLog.js:1-24)

**Section sources**
- [auditLogger.js](file://backend/utils/auditLogger.js:7-47)
- [auditLogger.js](file://ml-models/utils/auditLogger.js:3-24)
- [AuditLog.js](file://ml-models/models/AuditLog.js:1-24)
- [healthController.js:39-49](file://backend/controllers/healthController.js#L39-L49)

### Access Control Mechanisms for Health Records
Access control is enforced via:
- JWT middleware verifying tokens and attaching user context
- Role-based authorization restricting routes to permitted roles
- Route guards applied to health record endpoints

```mermaid
flowchart TD
Start(["Incoming Request"]) --> CheckAuth["Verify Bearer Token"]
CheckAuth --> AuthOK{"Valid JWT?"}
AuthOK --> |No| Deny["401 Unauthorized"]
AuthOK --> |Yes| AttachUser["Attach User to Request"]
AttachUser --> CheckRole["Check Role-Based Authorization"]
CheckRole --> RoleOK{"Authorized Role?"}
RoleOK --> |No| Forbidden["403 Forbidden"]
RoleOK --> |Yes| Proceed["Proceed to Controller"]
```

**Diagram sources**
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [healthRoutes.js:14-26](file://backend/routes/healthRoutes.js#L14-L26)

**Section sources**
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [healthRoutes.js:14-26](file://backend/routes/healthRoutes.js#L14-L26)

### Data Lifecycle Stages
- Creation: Health records are created by patients or doctors; AI analysis enriches records; audit logs are emitted; baselines are updated asynchronously
- Processing: Longitudinal analysis is performed via ML service; alerts are generated based on risk thresholds
- Archival: Data is stored in MongoDB with indices optimized for queries; retention policy is defined as 7 years
- Secure Destruction: Not implemented in code; recommended practices include secure deletion procedures and data minimization aligned with HIPAA

```mermaid
flowchart TD
Create["Create Health Record"] --> Analyze["Run AI Analysis"]
Analyze --> Audit["Emit Audit Log"]
Audit --> Baseline["Update Baseline (async)"]
Baseline --> AlertEval["Evaluate Risk & Create Alerts"]
AlertEval --> Store["Store in MongoDB"]
Store --> Retention["Apply Retention Policy (7 Years)"]
Retention --> Archive["Archive/Compliance"]
Archive --> SecureDelete["Secure Deletion Procedures (Recommended)"]
```

**Diagram sources**
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [healthController.js:112-149](file://backend/controllers/healthController.js#L112-L149)
- [Alert.js](file://backend/services/alertService.js:6-53)
- [ARCHITECTURE_VISUAL.md:474-529](file://ARCHITECTURE_VISUAL.md#L474-L529)

**Section sources**
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [healthController.js:112-149](file://backend/controllers/healthController.js#L112-L149)
- [Alert.js](file://backend/services/alertService.js:6-53)
- [ARCHITECTURE_VISUAL.md:474-529](file://ARCHITECTURE_VISUAL.md#L474-L529)

### Data Validation and Integrity Measures
- Schema validation: Mongoose schemas define required fields, enums, and nested structures for health records
- Computed fields: BMI is computed pre-save based on weight and height
- Numeric bounds and sanitization: Controllers and middleware enforce type checks and sanitize inputs
- Indexes: Collections are indexed for performance and compliance (e.g., patient-recordDate compound index)

```mermaid
classDiagram
class HealthRecord {
+patient : ObjectId
+doctor : ObjectId
+recordDate : Date
+vitals : object
+labResults : object
+wearable : object
+lifestyle : object
+symptoms : string[]
+diagnosis : string
+medications : array
+notes : string
+attachments : array
+riskScore : number
+aiAnalysis : object
+timestamps
+calculateBMI()
}
```

**Diagram sources**
- [HealthRecord.js:4-98](file://backend/models/HealthRecord.js#L4-L98)

**Section sources**
- [HealthRecord.js:4-98](file://backend/models/HealthRecord.js#L4-L98)
- [design.md:341-360](file://design.md#L341-L360)

### Backup and Recovery Procedures
- Daily database backups are required by non-functional requirements
- Backup encryption is part of the storage security layer
- Graceful handling of unhandled promise rejections and offline mode considerations are implemented

**Section sources**
- [requirements.md:116-118](file://requirements.md#L116-L118)
- [ARCHITECTURE_VISUAL.md:474-529](file://ARCHITECTURE_VISUAL.md#L474-L529)
- [server.js:121-129](file://backend/server.js#L121-L129)
- [database.js:8-21](file://backend/config/database.js#L8-L21)

### Disaster Recovery Planning
- Redis health checks and graceful degradation are supported
- MongoDB Atlas connectivity with DNS override for hostname resolution
- Production error handling and shutdown procedures are defined

**Section sources**
- [server.js:92-114](file://backend/server.js#L92-L114)
- [database.js:5-21](file://backend/config/database.js#L5-L21)

### Access Logging and Data Lineage Tracking
- Access logs are enabled at the storage layer
- Audit logs capture user actions, resources, and metadata for lineage
- Data lineage can be traced from health records to alerts and AI analysis results

**Section sources**
- [ARCHITECTURE_VISUAL.md:474-529](file://ARCHITECTURE_VISUAL.md#L474-L529)
- [auditLogger.js](file://ml-models/utils/auditLogger.js:3-24)
- [healthController.js:28-37](file://backend/controllers/healthController.js#L28-L37)

### Compliance Reporting Capabilities
- Audit logs provide evidence of access and modifications
- Retention policy aligns with HIPAA requirements
- Role-based access and encryption at rest support regulatory compliance

**Section sources**
- [auditLogger.js](file://ml-models/utils/auditLogger.js:3-24)
- [ARCHITECTURE_VISUAL.md:474-529](file://ARCHITECTURE_VISUAL.md#L474-L529)
- [requirements.md:127-132](file://requirements.md#L127-L132)

### Data Anonymization Techniques for Research
- The repository does not include explicit anonymization utilities
- Recommended techniques for research datasets include removing direct identifiers (name, SSN), quasi-identifiers (geography, birth year), and applying generalization or perturbation methods
- Consent mechanisms and data minimization should be enforced prior to research use

[No sources needed since this section provides general guidance]

## Dependency Analysis
The following diagram shows key dependencies among governance-related components:

```mermaid
graph LR
HC["healthController.js"] --> HRM["HealthRecord.js"]
HC --> AUDU["backend/utils/auditLogger.js"]
AUDU --> AUDLOG["ml-models/models/AuditLog.js"]
AUDML["ml-models/utils/auditLogger.js"] --> AUDLOG
HC --> ALM["Alert.js"]
SRV["server.js"] --> DB["database.js"]
SRV --> AUTH["auth.js"]
AUTH --> USR["User.js"]
```

**Diagram sources**
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [auditLogger.js](file://backend/utils/auditLogger.js:1-48)
- [auditLogger.js](file://ml-models/utils/auditLogger.js:1-25)
- [AuditLog.js](file://ml-models/models/AuditLog.js:1-24)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [database.js:1-24](file://backend/config/database.js#L1-L24)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [User.js:1-71](file://backend/models/User.js#L1-L71)

**Section sources**
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [auditLogger.js](file://backend/utils/auditLogger.js:1-48)
- [auditLogger.js](file://ml-models/utils/auditLogger.js:1-25)
- [AuditLog.js](file://ml-models/models/AuditLog.js:1-24)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [database.js:1-24](file://backend/config/database.js#L1-L24)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [User.js:1-71](file://backend/models/User.js#L1-L71)

## Performance Considerations
- API response targets and ML latency are defined in non-functional requirements
- Database and ML services are designed to be independently scalable
- Indexes are defined to optimize query performance for health records and alerts

**Section sources**
- [requirements.md:95-132](file://requirements.md#L95-L132)
- [design.md:341-360](file://design.md#L341-L360)

## Troubleshooting Guide
- Authentication failures: Verify JWT presence and validity; ensure roles match route requirements
- Database connectivity: Confirm MongoDB Atlas connection and DNS override configuration
- Audit logging errors: Backend utility logs errors without failing main operations; verify environment and persistence configuration
- Unhandled rejections: Server handles and exits in production; development continues for debugging

**Section sources**
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [database.js:8-21](file://backend/config/database.js#L8-L21)
- [auditLogger.js](file://backend/utils/auditLogger.js:43-46)
- [server.js:121-129](file://backend/server.js#L121-L129)

## Conclusion
The Cardio Sentinel system implements a robust foundation for health data governance with JWT-based authentication, role-based authorization, schema-driven validation, and comprehensive audit logging. The architecture aligns with HIPAA retention and security requirements, and includes indices and scalability patterns. To achieve full lifecycle governance, implement secure deletion procedures and data minimization, formalize retention schedules, and introduce anonymization workflows for research. These enhancements will strengthen compliance reporting, data lineage tracking, and disaster recovery readiness.

## Appendices
- HIPAA-aligned retention: 7 years
- Encryption at rest and backup encryption
- CORS, Helmet, rate limiting, and HTTPS/TLS enforcement
- Daily backups and graceful error handling

**Section sources**
- [ARCHITECTURE_VISUAL.md:474-529](file://ARCHITECTURE_VISUAL.md#L474-L529)
- [requirements.md:116-132](file://requirements.md#L116-L132)
- [server.js:50-88](file://backend/server.js#L50-L88)