# Security Implementation

<cite>
**Referenced Files in This Document**
- [server.js](file://backend/server.js)
- [auth.js](file://backend/middleware/auth.js)
- [authController.js](file://backend/controllers/authController.js)
- [User.js](file://backend/models/User.js)
- [auditLogger.js](file://backend/utils/auditLogger.js)
- [errorHandler.js](file://backend/middleware/errorHandler.js)
- [authRoutes.js](file://backend/routes/authRoutes.js)
- [database.js](file://backend/config/database.js)
- [redis.js](file://backend/redis.js)
- [.env](file://backend/.env)
- [package.json](file://backend/package.json)
- [healthController.js](file://backend/controllers/healthController.js)
- [doctorController.js](file://backend/controllers/doctorController.js)
- [wearableController.js](file://backend/controllers/wearableController.js)
- [ARCHITECTURE_VISUAL.md](file://ARCHITECTURE_VISUAL.md)
- [design.md](file://design.md)
- [VERIFICATION_CHECKLIST.md](file://VERIFICATION_CHECKLIST.md)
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
This document details the security implementation across the Cardio-Sentinel platform. It explains the JWT token-based authentication system, password hashing mechanisms, and sessionless token lifecycle. It documents the middleware-based authorization framework, role-based access control (RBAC), and permission enforcement patterns. It also covers input validation, sanitization, and protections against common web vulnerabilities such as XSS, CSRF, and injection attacks. Concrete examples of security middleware implementation, error handling strategies, and security logging are included. CORS configuration, HTTPS enforcement, and secure communication protocols are addressed alongside healthcare data privacy compliance considerations, including HIPAA requirements, data encryption, and audit trail implementation. Finally, the document outlines security best practices for development, deployment, and operations, along with threat modeling, vulnerability assessment procedures, and incident response guidelines.

## Project Structure
The backend follows a layered architecture with clear separation of concerns:
- Entry point initializes Express, applies security middleware, sets up CORS and Helmet, mounts routes, and starts the server.
- Middleware enforces authentication and authorization.
- Controllers implement business logic and integrate with services and models.
- Models define schemas and enforce validation and hashing.
- Utilities provide audit logging and other shared capabilities.
- Environment configuration defines secrets and runtime settings.

```mermaid
graph TB
Client["Client"]
ExpressApp["Express App<br/>server.js"]
Security["Security Middleware<br/>Helmet, CORS, Rate Limit"]
AuthMW["Auth Middleware<br/>auth.js"]
RoutesAuth["Auth Routes<br/>authRoutes.js"]
RoutesHealth["Health Routes"]
RoutesDoctor["Doctor Routes"]
RoutesWearable["Wearable Routes"]
Controllers["Controllers<br/>authController.js, healthController.js, doctorController.js, wearableController.js"]
Models["Models<br/>User.js"]
Services["Services"]
Utils["Utilities<br/>auditLogger.js"]
DB["MongoDB"]
Redis["Redis"]
Client --> ExpressApp
ExpressApp --> Security
ExpressApp --> RoutesAuth
ExpressApp --> RoutesHealth
ExpressApp --> RoutesDoctor
ExpressApp --> RoutesWearable
RoutesAuth --> AuthMW
RoutesHealth --> Controllers
RoutesDoctor --> Controllers
RoutesWearable --> Controllers
Controllers --> Models
Controllers --> Services
Controllers --> Utils
Models --> DB
ExpressApp --> Redis
```

**Diagram sources**
- [server.js:17-88](file://backend/server.js#L17-L88)
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [authRoutes.js:1-12](file://backend/routes/authRoutes.js#L1-L12)
- [authController.js:15-124](file://backend/controllers/authController.js#L15-L124)
- [User.js:5-70](file://backend/models/User.js#L5-L70)
- [auditLogger.js:7-47](file://backend/utils/auditLogger.js#L7-L47)

**Section sources**
- [server.js:17-88](file://backend/server.js#L17-L88)
- [package.json:12-27](file://backend/package.json#L12-L27)

## Core Components
- JWT-based authentication: Tokens are generated upon registration and login and verified on protected routes. The middleware extracts tokens from the Authorization header and attaches the user to the request object.
- Password hashing: Passwords are hashed using bcrypt with 10 salt rounds before being stored in the database.
- Authorization and RBAC: A dedicated authorize middleware checks roles against a whitelist.
- Input validation and sanitization: Mongoose schema validation, email format constraints, enums, and required fields are enforced at the model level. Express body parsers handle JSON and URL-encoded payloads.
- Error handling: Centralized error handling middleware normalizes errors and prevents sensitive information leakage.
- Audit logging: Audit entries capture user actions, resources, timestamps, IP addresses, and user agents.
- Transport security: Helmet sets security headers; CORS is enabled; production-grade HTTPS is recommended.

**Section sources**
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [authController.js:6-104](file://backend/controllers/authController.js#L6-L104)
- [User.js:56-68](file://backend/models/User.js#L56-L68)
- [authRoutes.js:8-10](file://backend/routes/authRoutes.js#L8-L10)
- [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)
- [auditLogger.js:7-47](file://backend/utils/auditLogger.js#L7-L47)
- [server.js:54-58](file://backend/server.js#L54-L58)

## Architecture Overview
The security architecture layers are applied at the application boundary and throughout request processing:
- Transport security: Helmet, CORS, and rate limiting.
- Identity and access: JWT verification and RBAC.
- Data protection: Model-level validation and hashing.
- Operational safety: Centralized error handling and audit logging.

```mermaid
graph TB
subgraph "Transport Security"
Helmet["Helmet"]
CORS["CORS"]
RL["Rate Limit"]
end
subgraph "Identity & Access"
JWT["JWT Verification<br/>auth.js"]
RBAC["Role-Based Access<br/>authorize(...)"]
end
subgraph "Data Protection"
Schema["Mongoose Schema Validation<br/>User.js"]
Hash["bcrypt Hashing<br/>User.js"]
end
subgraph "Operations"
EH["Error Handler<br/>errorHandler.js"]
AUD["Audit Logger<br/>auditLogger.js"]
end
Client["Client"] --> Helmet
Helmet --> CORS
CORS --> RL
RL --> JWT
JWT --> RBAC
RBAC --> Controllers["Controllers"]
Controllers --> Schema
Schema --> Hash
Controllers --> EH
Controllers --> AUD
```

**Diagram sources**
- [server.js:54-65](file://backend/server.js#L54-L65)
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [User.js:5-70](file://backend/models/User.js#L5-L70)
- [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)
- [auditLogger.js:7-47](file://backend/utils/auditLogger.js#L7-L47)

**Section sources**
- [server.js:54-65](file://backend/server.js#L54-L65)
- [ARCHITECTURE_VISUAL.md:474-517](file://ARCHITECTURE_VISUAL.md#L474-L517)
- [design.md:489-553](file://design.md#L489-L553)

## Detailed Component Analysis

### JWT Authentication and Token Lifecycle
- Token generation: A signed JWT is produced during registration and login with an expiration configured via environment variables.
- Token verification: The auth middleware reads the Authorization header, verifies the token against the secret, decodes the payload, and loads the user from the database.
- Protected routes: The protect middleware is applied to routes requiring authentication; the authorize middleware enforces role-based restrictions.

```mermaid
sequenceDiagram
participant C as "Client"
participant R as "Auth Routes<br/>authRoutes.js"
participant Ctrl as "Auth Controller<br/>authController.js"
participant MW as "Auth Middleware<br/>auth.js"
participant U as "User Model<br/>User.js"
C->>R : POST /api/auth/login
R->>Ctrl : login(req,res,next)
Ctrl->>U : findOne(email)+password
U-->>Ctrl : User object
Ctrl->>Ctrl : comparePassword()
Ctrl-->>R : {token,user}
R-->>C : {token,user}
C->>R : GET /api/auth/me (with Bearer token)
R->>MW : protect(next)
MW->>MW : verify(token, secret)
MW->>U : findById(decoded.id)
U-->>MW : user
MW-->>R : attach req.user
R->>Ctrl : getMe(req,res,next)
Ctrl-->>C : {user}
```

**Diagram sources**
- [authRoutes.js:8-10](file://backend/routes/authRoutes.js#L8-L10)
- [authController.js:60-104](file://backend/controllers/authController.js#L60-L104)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [User.js:66-68](file://backend/models/User.js#L66-L68)

**Section sources**
- [authController.js:6-104](file://backend/controllers/authController.js#L6-L104)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [.env:8-10](file://backend/.env#L8-L10)

### Password Hashing Mechanisms
- Pre-save hook: Passwords are hashed using bcrypt with 10 salt rounds before saving to the database.
- Password comparison: The User model exposes a method to compare entered passwords with stored hashes.

```mermaid
flowchart TD
Start(["Save User"]) --> CheckMod["Check if password modified"]
CheckMod --> |No| Skip["Skip hashing"]
CheckMod --> |Yes| Salt["Generate salt (10 rounds)"]
Salt --> Hash["Hash password"]
Hash --> Save["Persist user"]
Skip --> Save
```

**Diagram sources**
- [User.js:56-63](file://backend/models/User.js#L56-L63)

**Section sources**
- [User.js:56-68](file://backend/models/User.js#L56-L68)

### Session Management Strategies
- Stateless JWT: The platform uses stateless JWTs without server-side session storage. Tokens carry user identity and role and are validated on each request.
- Token expiration: Expiration is configured via environment variables and enforced during verification.
- Practical implications: No server-side session store is present; logout is achieved by discarding the token client-side.

**Section sources**
- [authController.js:6-10](file://backend/controllers/authController.js#L6-L10)
- [auth.js:19-28](file://backend/middleware/auth.js#L19-L28)
- [.env:8-10](file://backend/.env#L8-L10)

### Middleware-Based Authorization Framework and RBAC
- Protect middleware: Extracts Bearer token, verifies it, and attaches user to request.
- Authorize middleware: Accepts role arguments and enforces access control by checking the user’s role.
- Route-level application: Routes apply protect for authentication and authorize for role gating.

```mermaid
flowchart TD
Req(["Incoming Request"]) --> HasAuth["Has Authorization header?"]
HasAuth --> |No| Deny401["401 Not Authorized"]
HasAuth --> |Yes| Verify["Verify JWT"]
Verify --> Valid{"Valid?"}
Valid --> |No| Deny401
Valid --> |Yes| LoadUser["Load user from DB"]
LoadUser --> Roles["Check roles"]
Roles --> Allowed{"Allowed?"}
Allowed --> |No| Deny403["403 Forbidden"]
Allowed --> |Yes| Next["Call next()"]
```

**Diagram sources**
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)

**Section sources**
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- [authRoutes.js:8-10](file://backend/routes/authRoutes.js#L8-L10)

### Permission Enforcement Patterns
- Doctor-specific routes: Controllers enforce doctor-only access and doctor-patient assignment verification.
- Wearable data access: Controllers validate that the requesting user is either the patient themselves or a doctor assigned to the patient.
- Health records: Controllers set patient/doctor ownership and trigger alerts and audits.

```mermaid
sequenceDiagram
participant D as "Doctor"
participant WCtrl as "Wearable Controller"
participant DB as "MongoDB"
D->>WCtrl : GET /api/wearable/latest/ : patientId
WCtrl->>WCtrl : Check isPatient OR isDoctor
WCtrl->>DB : findOne({patient, synced, recent})
DB-->>WCtrl : WearableData
WCtrl-->>D : Latest data
```

**Diagram sources**
- [wearableController.js:76-133](file://backend/controllers/wearableController.js#L76-L133)

**Section sources**
- [doctorController.js:4-51](file://backend/controllers/doctorController.js#L4-L51)
- [wearableController.js:76-133](file://backend/controllers/wearableController.js#L76-L133)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)

### Input Validation, Sanitization, and Injection Protections
- Schema validation: Mongoose schemas define required fields, types, enums, and regex patterns for emails.
- Default exclusions: Passwords are excluded from query projections by default.
- Express body parsing: JSON and URL-encoded bodies are parsed; downstream validation occurs via schemas and controller checks.
- Injection prevention: Mongoose ODM usage and controlled query construction reduce risk; ensure external queries are parameterized and validated.

```mermaid
flowchart TD
Body["Request Body"] --> Parse["Express Body Parser"]
Parse --> Schema["Mongoose Schema Validation"]
Schema --> |Pass| Persist["Persist to DB"]
Schema --> |Fail| Err["ValidationError -> 400"]
```

**Diagram sources**
- [server.js:51-52](file://backend/server.js#L51-L52)
- [User.js:5-54](file://backend/models/User.js#L5-L54)

**Section sources**
- [User.js:5-54](file://backend/models/User.js#L5-L54)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)

### Error Handling Strategies and Security Logging
- Centralized error handling: Normalizes CastErrors, duplicate keys, and validation errors; responds with safe messages.
- Audit logging: Captures user actions, resources, IP, user agent, and metadata; logs in development and can persist to DB.

```mermaid
flowchart TD
Try["Controller Operation"] --> CatchErr{"Error?"}
CatchErr --> |No| Ok["2xx Response"]
CatchErr --> |Yes| Normalize["Normalize error"]
Normalize --> Respond["JSON Response"]
Respond --> Audit["Optional: Audit Log"]
```

**Diagram sources**
- [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)
- [auditLogger.js:7-47](file://backend/utils/auditLogger.js#L7-L47)

**Section sources**
- [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)
- [auditLogger.js:7-47](file://backend/utils/auditLogger.js#L7-L47)

### CORS Configuration, HTTPS Enforcement, and Secure Communication
- CORS: Enabled globally; current configuration allows any origin and methods. Production should restrict origins and configure credentials.
- Helmet: Applied to set strict security headers.
- HTTPS: Recommended for production; current server does not enforce TLS termination.

```mermaid
flowchart TD
Start(["Server Startup"]) --> CORS["Enable CORS"]
Start --> Helmet["Apply Helmet"]
Start --> Listen["Listen on PORT"]
CORS --> Open["Requests allowed"]
Helmet --> Secure["Security headers set"]
```

**Diagram sources**
- [server.js:54-58](file://backend/server.js#L54-L58)

**Section sources**
- [server.js:54-58](file://backend/server.js#L54-L58)
- [design.md:526-529](file://design.md#L526-L529)

### Healthcare Data Privacy Compliance and Audit Trails
- Audit logging: Implemented to track access and modifications; can be extended to persist to a dedicated audit collection.
- HIPAA considerations: Data-at-rest encryption, retention policies, access logs, and secure deletion should be implemented. Current audit logger is a placeholder for persistence.

```mermaid
flowchart TD
Action["User Action"] --> Log["logAudit()"]
Log --> Dev{"Development?"}
Dev --> |Yes| Console["Console log"]
Dev --> |No| Persist["Persist to DB (TODO)"]
Persist --> Review["Audit Review"]
```

**Diagram sources**
- [auditLogger.js:7-47](file://backend/utils/auditLogger.js#L7-L47)

**Section sources**
- [auditLogger.js:7-47](file://backend/utils/auditLogger.js#L7-L47)
- [design.md:549-553](file://design.md#L549-L553)
- [ARCHITECTURE_VISUAL.md:510-516](file://ARCHITECTURE_VISUAL.md#L510-L516)

## Dependency Analysis
Key security dependencies and their roles:
- jsonwebtoken: JWT signing and verification.
- bcryptjs: Password hashing and comparison.
- helmet: HTTP security headers.
- cors: Cross-origin policy.
- express-rate-limit: Request throttling.
- mongoose: Schema validation and database abstraction.
- redis: Optional caching with connection health checks.

```mermaid
graph LR
JWT["jsonwebtoken"] --> AuthCtrl["authController.js"]
Bcrypt["bcryptjs"] --> UserModel["User.js"]
Helmet["helmet"] --> Server["server.js"]
Cors["cors"] --> Server
RL["express-rate-limit"] --> Server
Mongoose["mongoose"] --> UserModel
Redis["redis"] --> Server
```

**Diagram sources**
- [package.json:12-27](file://backend/package.json#L12-L27)
- [authController.js](file://backend/controllers/authController.js#L3)
- [User.js](file://backend/models/User.js#L3)
- [server.js:10-12](file://backend/server.js#L10-L12)

**Section sources**
- [package.json:12-27](file://backend/package.json#L12-L27)

## Performance Considerations
- JWT verification overhead: Minimal; ensure secret rotation and token expiration are configured appropriately.
- Rate limiting: Prevents abuse; tune thresholds based on traffic patterns.
- Database connections: Health checks for Redis and MongoDB improve resilience.
- Audit logging: Non-blocking design prevents audit failures from impacting primary operations.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Authentication failures:
  - Missing or malformed Authorization header: Ensure Bearer token is present and correctly formatted.
  - Invalid/expired token: Regenerate token via login endpoint.
- Authorization failures:
  - Role mismatch: Confirm user role and route permissions.
- Validation errors:
  - Cast errors and duplicates: Inspect normalized inputs and unique constraints.
- Audit logging:
  - Missing entries: Verify development mode and environment configuration; implement persistent storage.

**Section sources**
- [auth.js:12-28](file://backend/middleware/auth.js#L12-L28)
- [errorHandler.js:8-24](file://backend/middleware/errorHandler.js#L8-L24)
- [auditLogger.js:34-46](file://backend/utils/auditLogger.js#L34-L46)

## Conclusion
The Cardio-Sentinel platform implements a robust, layered security model centered on JWT authentication, bcrypt-based password hashing, and RBAC enforcement. Transport security is strengthened with Helmet and CORS, while centralized error handling and audit logging provide operational safety and traceability. To meet healthcare data privacy requirements and harden the system for production, the platform should enforce HTTPS, tighten CORS, implement persistent audit storage, and adopt additional controls such as encryption at rest and in transit, secure secret management, and continuous vulnerability assessments.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Security Best Practices for Development, Deployment, and Operations
- Secrets management: Store JWT_SECRET and database credentials in environment variables; rotate regularly.
- Transport security: Enforce HTTPS/TLS in production; configure Helmet policies appropriately.
- CORS hardening: Restrict origins, enable credentials carefully, and handle preflight requests.
- Input validation: Continue leveraging Mongoose schemas; sanitize and validate all external inputs.
- Least privilege: Apply RBAC strictly; avoid broad role allowances.
- Monitoring and logging: Centralize logs, monitor anomalies, and alert on repeated failures.
- Incident response: Define escalation paths, containment procedures, and recovery plans.

[No sources needed since this section provides general guidance]

### Threat Modeling, Vulnerability Assessment, and Incident Response
- Threat modeling: Identify threats (e.g., token theft, role elevation, injection) and mitigate via controls (e.g., JWT, RBAC, schema validation).
- Vulnerability assessment: Conduct periodic SAST/DAST scans, dependency audits, and penetration testing.
- Incident response: Establish detection, triage, remediation, and post-mortem processes aligned with compliance requirements.

[No sources needed since this section provides general guidance]

### Example Security Middleware Usage
- Authentication: Apply protect on routes requiring login.
- Authorization: Apply authorize with role lists on admin/doctor-only endpoints.
- Error handling: Ensure all routes funnel through the centralized error handler.

**Section sources**
- [authRoutes.js:8-10](file://backend/routes/authRoutes.js#L8-L10)
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)

### End-to-End Authentication Flow
```mermaid
sequenceDiagram
participant Client as "Client"
participant AuthRoute as "Auth Routes"
participant AuthCtrl as "Auth Controller"
participant User as "User Model"
participant JWT as "JWT"
Client->>AuthRoute : POST /api/auth/register
AuthRoute->>AuthCtrl : register()
AuthCtrl->>User : create()
User-->>AuthCtrl : User
AuthCtrl->>JWT : sign({id}, secret, expire)
AuthCtrl-->>Client : {token,user}
Client->>AuthRoute : POST /api/auth/login
AuthRoute->>AuthCtrl : login()
AuthCtrl->>User : findOne()+comparePassword()
User-->>AuthCtrl : Match
AuthCtrl->>JWT : sign({id}, secret, expire)
AuthCtrl-->>Client : {token,user}
```

**Diagram sources**
- [authRoutes.js:8-10](file://backend/routes/authRoutes.js#L8-L10)
- [authController.js:15-104](file://backend/controllers/authController.js#L15-L104)
- [User.js:66-68](file://backend/models/User.js#L66-L68)

### Testing Security Controls
- Authentication smoke tests: Use the provided script to validate token issuance and protected route access.
- Wearable ingestion tests: Validate authorization logic for patient and doctor roles.

**Section sources**
- [VERIFICATION_CHECKLIST.md:109-146](file://VERIFICATION_CHECKLIST.md#L109-L146)