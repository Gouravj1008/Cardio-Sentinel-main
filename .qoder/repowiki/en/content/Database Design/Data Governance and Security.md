# Data Governance and Security

<cite>
**Referenced Files in This Document**
- [backend/server.js](file://backend/server.js)
- [backend/config/database.js](file://backend/config/database.js)
- [backend/middleware/auth.js](file://backend/middleware/auth.js)
- [backend/controllers/authController.js](file://backend/controllers/authController.js)
- [backend/routes/authRoutes.js](file://backend/routes/authRoutes.js)
- [backend/models/User.js](file://backend/models/User.js)
- [backend/models/HealthRecord.js](file://backend/models/HealthRecord.js)
- [backend/models/Alert.js](file://backend/models/Alert.js)
- [backend/utils/auditLogger.js](file://backend/utils/auditLogger.js)
- [backend/controllers/healthController.js](file://backend/controllers/healthController.js)
- [backend/routes/healthRoutes.js](file://backend/routes/healthRoutes.js)
- [backend/middleware/errorHandler.js](file://backend/middleware/errorHandler.js)
- [docker-compose.yml](file://docker-compose.yml)
- [backend/utils/seed.js](file://backend/utils/seed.js)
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
This document provides comprehensive data governance, security, and compliance guidance for the Cardio Sentinel database and platform. It focuses on encryption at rest, field-level protections, secure transmission, access control, audit logging, data retention and deletion, anonymization for research, backup and disaster recovery, and alignment with HIPAA and GDPR requirements. Where the codebase does not yet implement a specific capability, this document outlines recommended approaches and implementation paths.

## Project Structure
The backend is an Express server with Mongoose for MongoDB, Redis for caching, and a separate ML microservice. Authentication is JWT-based, with role-based access control enforced via middleware. Audit logging is present but currently logs to console; future enhancements include persistent storage. The system is containerized via docker-compose for local development and deployment readiness.

```mermaid
graph TB
subgraph "Backend"
S["Express Server<br/>Security Headers, CORS, Rate Limit"]
R["Routes<br/>Auth, Health, Alerts, Dashboard, Doctor, Wearable"]
M["Middleware<br/>Auth, Error Handler"]
C["Controllers<br/>Auth, Health, Alerts, Dashboard, Doctor, Wearable"]
U["Utils<br/>Audit Logger"]
MS["ML Service<br/>Longitudinal Analysis"]
end
subgraph "Data Layer"
DB["MongoDB"]
RC["Redis"]
end
subgraph "External"
FE["Frontend"]
WS["WebSocket Server"]
end
FE --> S
S --> R
R --> C
C --> M
C --> DB
C --> MS
S --> WS
S --> RC
S --> U
```

**Diagram sources**
- [backend/server.js:17-88](file://backend/server.js#L17-L88)
- [backend/routes/authRoutes.js:1-13](file://backend/routes/authRoutes.js#L1-L13)
- [backend/routes/healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [backend/utils/auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

**Section sources**
- [backend/server.js:17-88](file://backend/server.js#L17-L88)
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

## Core Components
- Authentication and Authorization: JWT-based authentication with role-based authorization (patient, doctor, admin). Passwords are hashed before persistence.
- Access Control: Middleware enforces protected routes and role checks.
- Audit Logging: Structured audit entries capturing user actions, IP, user agent, and metadata; currently logged to console with a placeholder for persistent storage.
- Data Models: User, HealthRecord, and Alert schemas define the core healthcare data structure.
- Transport Security: Helmet sets security headers; CORS is enabled; WebSocket emits telemetry updates.
- Data Persistence: MongoDB connection with offline-mode behavior; Redis used for caching.

**Section sources**
- [backend/controllers/authController.js:1-125](file://backend/controllers/authController.js#L1-L125)
- [backend/middleware/auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [backend/models/User.js:1-71](file://backend/models/User.js#L1-L71)
- [backend/utils/auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [backend/config/database.js:1-24](file://backend/config/database.js#L1-L24)
- [backend/server.js:50-68](file://backend/server.js#L50-L68)

## Architecture Overview
The system integrates a frontend, backend, MongoDB, Redis, and an ML microservice. JWT tokens secure API access, while role-based middleware controls resource access. Audit logs are generated during critical operations. The WebSocket server streams telemetry updates.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Auth as "AuthController"
participant JWT as "JWT Middleware"
participant Route as "Protected Route"
participant Model as "HealthRecord Model"
participant Audit as "Audit Logger"
Client->>Auth : "POST /api/auth/login"
Auth-->>Client : "{token, user}"
Client->>Route : "Authorized Request with Bearer Token"
JWT->>JWT : "Verify token and attach user"
Route->>Model : "Create/Read/Update Health Record"
Route->>Audit : "logAudit(...) with action and metadata"
Audit-->>Route : "Audit entry recorded"
Route-->>Client : "Response"
```

**Diagram sources**
- [backend/controllers/authController.js:57-108](file://backend/controllers/authController.js#L57-L108)
- [backend/middleware/auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [backend/controllers/healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [backend/utils/auditLogger.js:7-42](file://backend/utils/auditLogger.js#L7-L42)

## Detailed Component Analysis

### Authentication and Authorization
- JWT-based login generates a signed token with expiration configured via environment variables.
- The protect middleware validates tokens and attaches the user to the request.
- The authorize higher-order function restricts routes to allowed roles.
- Users are stored with hashed passwords and role enumeration.

```mermaid
flowchart TD
Start(["Login Request"]) --> Validate["Validate Email and Password"]
Validate --> Found{"User Exists?"}
Found --> |No| Err401["Return 401 Unauthorized"]
Found --> |Yes| Compare["Compare Password Hash"]
Compare --> Match{"Match?"}
Match --> |No| Err401
Match --> |Yes| Sign["Sign JWT with Secret and Expiry"]
Sign --> Respond["Return Token and User Info"]
```

**Diagram sources**
- [backend/controllers/authController.js:57-108](file://backend/controllers/authController.js#L57-L108)
- [backend/middleware/auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [backend/models/User.js:56-68](file://backend/models/User.js#L56-L68)

**Section sources**
- [backend/controllers/authController.js:57-108](file://backend/controllers/authController.js#L57-L108)
- [backend/middleware/auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- [backend/models/User.js:56-68](file://backend/models/User.js#L56-L68)

### Access Control and Role-Based Permissions
- Routes enforce protection via the protect middleware.
- Role-based authorization is applied using authorize with allowed roles per endpoint.
- Examples:
  - Health record creation allows both patients and doctors.
  - Health record updates are restricted to doctors.
  - Longitudinal analysis is accessible to both patients and doctors.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Route as "Health Routes"
participant AuthMW as "Auth Middleware"
participant ACL as "Authorize Roles"
Client->>Route : "GET /api/health/records"
Route->>AuthMW : "protect()"
AuthMW-->>Route : "Attach user"
Route->>ACL : "authorize('doctor','patient')"
ACL-->>Route : "Allow if role matches"
Route-->>Client : "Return records"
```

**Diagram sources**
- [backend/routes/healthRoutes.js:14-26](file://backend/routes/healthRoutes.js#L14-L26)
- [backend/middleware/auth.js:31-41](file://backend/middleware/auth.js#L31-L41)

**Section sources**
- [backend/routes/healthRoutes.js:14-26](file://backend/routes/healthRoutes.js#L14-L26)
- [backend/middleware/auth.js:31-41](file://backend/middleware/auth.js#L31-L41)

### Audit Logging and Compliance Tracking
- Audit entries capture timestamp, user ID, action, resource type, resource ID, IP address, user agent, and optional metadata.
- In development, entries are logged to console; production should persist to a dedicated audit collection.
- Audit is invoked during health record creation to track who created what and for which patient.

```mermaid
flowchart TD
Entry(["Health Record Created"]) --> Build["Build Audit Entry<br/>timestamp, userId, action, resource, ip, ua, metadata"]
Build --> Dev{"NODE_ENV == development?"}
Dev --> |Yes| Console["console.log audit entry"]
Dev --> |No| Persist["TODO: Save to Audit Collection"]
Console --> Done(["Operation continues"])
Persist --> Done
```

**Diagram sources**
- [backend/utils/auditLogger.js:7-42](file://backend/utils/auditLogger.js#L7-L42)
- [backend/controllers/healthController.js:39-49](file://backend/controllers/healthController.js#L39-L49)

**Section sources**
- [backend/utils/auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [backend/controllers/healthController.js:39-49](file://backend/controllers/healthController.js#L39-L49)

### Data Encryption at Rest
- MongoDB Atlas is resolved via Google DNS servers in the connection module.
- The codebase does not implement client-side field-level encryption or database-level encryption configuration.
- Recommended approach:
  - Enable Transparent Data Encryption (TDE) at the database level.
  - Use field-level encryption libraries for highly sensitive fields (e.g., SSN, medical IDs).
  - Store encryption keys in a secure key management system (KMS) and rotate regularly.

**Section sources**
- [backend/config/database.js:5-6](file://backend/config/database.js#L5-L6)

### Field-Level Encryption for Sensitive Health Information
- Current models store sensitive attributes (e.g., date of birth, address) as plain text.
- Recommended approach:
  - Encrypt PHI at the application boundary using deterministic or randomized encryption.
  - Use separate encrypted collections or encrypted fields for protected data.
  - Maintain key derivation and rotation policies aligned with compliance.

**Section sources**
- [backend/models/User.js:33-44](file://backend/models/User.js#L33-L44)
- [backend/models/HealthRecord.js:18-84](file://backend/models/HealthRecord.js#L18-L84)

### Secure Data Transmission Protocols
- Helmet is applied to set security headers.
- CORS is enabled broadly; configure origins in production.
- WebSocket emits telemetry updates; secure transport should be ensured in production deployments (TLS).

**Section sources**
- [backend/server.js:57-58](file://backend/server.js#L57-L58)
- [backend/server.js:54-55](file://backend/server.js#L54-L55)
- [backend/server.js:20-33](file://backend/server.js#L20-L33)

### Data Retention Policies and Secure Deletion
- No explicit retention or deletion policies are implemented in the codebase.
- Recommended approach:
  - Define retention periods per data type (e.g., 7 years for adult medical records).
  - Implement soft delete with tombstones and scheduled hard deletes.
  - Ensure deletion removes associated audit logs and analytics snapshots.

**Section sources**
- [backend/models/HealthRecord.js:85-87](file://backend/models/HealthRecord.js#L85-L87)

### Data Anonymization for Research Purposes
- No anonymization pipeline is present.
- Recommended approach:
  - Remove or generalize direct identifiers (name, address, phone, medical IDs).
  - Apply generalization to dates (e.g., year-only) and geolocation.
  - Use statistical disclosure control techniques for aggregation.

**Section sources**
- [backend/models/User.js:6-44](file://backend/models/User.js#L6-L44)
- [backend/models/HealthRecord.js:18-84](file://backend/models/HealthRecord.js#L18-L84)

### Backup Strategies and Disaster Recovery
- MongoDB and Redis volumes are persisted in docker-compose.
- Recommended approach:
  - Schedule regular logical backups (mongodump) and snapshot physical volumes.
  - Test restoration procedures monthly; maintain offsite copies.
  - Implement point-in-time recovery (PITR) where supported.

**Section sources**
- [docker-compose.yml:9-17](file://docker-compose.yml#L9-L17)
- [docker-compose.yml:24-32](file://docker-compose.yml#L24-L32)

### Data Replication Patterns
- MongoDB replica sets and sharding should be configured in production for HA and DR.
- Redis can be clustered or sentinel-enabled for high availability.

**Section sources**
- [docker-compose.yml:2-17](file://docker-compose.yml#L2-L17)
- [docker-compose.yml:19-32](file://docker-compose.yml#L19-L32)

### HIPAA and GDPR Alignment
- HIPAA: Administrative, physical, and technical safeguards; minimum necessary; accounting of disclosures; breach notification; business associate agreements.
- GDPR: Lawfulness, fairness, transparency; data minimization; storage limitation; individual rights (access, rectification, erasure); data portability; privacy by design.
- Implementation recommendations:
  - Conduct a HIPAA Security Rule and GDPR Data Protection Impact Assessment.
  - Implement pseudonymization and encryption.
  - Establish documented policies and training programs.
  - Add consent management and right-to-be-forgotten workflows.

**Section sources**
- [backend/utils/auditLogger.js:7-42](file://backend/utils/auditLogger.js#L7-L42)
- [backend/controllers/healthController.js:39-49](file://backend/controllers/healthController.js#L39-L49)

### Data Lineage, Change Data Capture, and Regulatory Reporting
- Data lineage: Track provenance via audit logs and model metadata.
- Change Data Capture: Implement triggers or change streams on MongoDB; log changes with timestamps and actors.
- Regulatory Reporting: Aggregate audit logs and export reports for audits.

**Section sources**
- [backend/utils/auditLogger.js:7-42](file://backend/utils/auditLogger.js#L7-L42)
- [backend/controllers/healthController.js:39-49](file://backend/controllers/healthController.js#L39-L49)

## Dependency Analysis
The backend depends on Express, Mongoose, Redis, and external services. Routes depend on controllers, which depend on models and utilities. Audit logging is invoked from controllers.

```mermaid
graph LR
AuthRoutes["authRoutes.js"] --> AuthCtrl["authController.js"]
HealthRoutes["healthRoutes.js"] --> HealthCtrl["healthController.js"]
AuthCtrl --> UserModel["User.js"]
HealthCtrl --> HealthModel["HealthRecord.js"]
HealthCtrl --> AlertModel["Alert.js"]
HealthCtrl --> AuditUtil["auditLogger.js"]
AuthCtrl --> UserModel
Server["server.js"] --> AuthRoutes
Server --> HealthRoutes
Server --> ErrorHandler["errorHandler.js"]
Server --> DB["database.js"]
Server --> Redis["redis.js"]
```

**Diagram sources**
- [backend/server.js:70-88](file://backend/server.js#L70-L88)
- [backend/routes/authRoutes.js:1-13](file://backend/routes/authRoutes.js#L1-L13)
- [backend/routes/healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [backend/controllers/authController.js:1-125](file://backend/controllers/authController.js#L1-L125)
- [backend/controllers/healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [backend/models/User.js:1-71](file://backend/models/User.js#L1-L71)
- [backend/models/HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [backend/models/Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [backend/utils/auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [backend/middleware/errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [backend/config/database.js:1-24](file://backend/config/database.js#L1-L24)

**Section sources**
- [backend/server.js:70-88](file://backend/server.js#L70-L88)
- [backend/controllers/healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)

## Performance Considerations
- Rate limiting reduces brute-force attacks and abuse.
- Caching with Redis improves response times; ensure cache invalidation aligns with data changes.
- Indexes on frequently queried fields (e.g., patient ID, recordDate) improve query performance.
- Asynchronous operations (e.g., baseline updates) prevent blocking the main request thread.

**Section sources**
- [backend/server.js:60-65](file://backend/server.js#L60-L65)
- [backend/controllers/healthController.js:51-54](file://backend/controllers/healthController.js#L51-L54)

## Troubleshooting Guide
- Authentication failures: Verify JWT secret, token expiry, and user existence.
- Authorization errors: Confirm user role and route authorization configuration.
- Database connectivity: Check MongoDB URI, DNS resolution, and offline-mode behavior.
- Audit logging issues: Ensure NODE_ENV and that persistent storage is configured.
- Error handling: Centralized error handler normalizes responses and logs stack traces.

**Section sources**
- [backend/middleware/auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [backend/middleware/auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- [backend/config/database.js:8-21](file://backend/config/database.js#L8-L21)
- [backend/utils/auditLogger.js:34-46](file://backend/utils/auditLogger.js#L34-L46)
- [backend/middleware/errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)

## Conclusion
The Cardio Sentinel backend establishes a solid foundation for authentication, authorization, and audit logging. To achieve comprehensive data governance, security, and compliance, implement field-level encryption, secure transmission hardening, formal retention/deletion policies, anonymization workflows, robust backup and DR plans, and align operational procedures with HIPAA and GDPR requirements. These enhancements will strengthen the platform’s ability to protect sensitive health information and support regulatory obligations.

## Appendices

### Data Models Overview
```mermaid
erDiagram
USER {
string id PK
string name
string email UK
string role
string phone
date dateOfBirth
string gender
string bloodGroup
jsonb address
string profileImage
boolean isActive
date createdAt
}
HEALTH_RECORD {
string id PK
ref USER patient FK
ref USER doctor FK
date recordDate
jsonb vitals
jsonb labResults
jsonb wearable
jsonb lifestyle
array symptoms
string diagnosis
array medications
string notes
array attachments
number riskScore
jsonb aiAnalysis
timestamp createdAt
timestamp updatedAt
}
ALERT {
string id PK
ref USER patient FK
ref USER doctor FK
enum type
enum category
string title
string message
boolean isRead
date createdAt
jsonb metadata
}
USER ||--o{ HEALTH_RECORD : "creates"
USER ||--o{ ALERT : "receives"
HEALTH_RECORD ||--o{ ALERT : "generates"
```

**Diagram sources**
- [backend/models/User.js:5-54](file://backend/models/User.js#L5-L54)
- [backend/models/HealthRecord.js:4-87](file://backend/models/HealthRecord.js#L4-L87)
- [backend/models/Alert.js:4-44](file://backend/models/Alert.js#L4-L44)