# User Management System

<cite>
**Referenced Files in This Document**
- [User.js](file://backend/models/User.js)
- [authController.js](file://backend/controllers/authController.js)
- [auth.js](file://backend/middleware/auth.js)
- [authRoutes.js](file://backend/routes/authRoutes.js)
- [server.js](file://backend/server.js)
- [database.js](file://backend/config/database.js)
- [redis.js](file://backend/redis.js)
- [errorHandler.js](file://backend/middleware/errorHandler.js)
- [auditLogger.js](file://backend/utils/auditLogger.js)
- [Login.jsx](file://backend/frontend/src/pages/Login.jsx)
- [Signup.jsx](file://backend/frontend/src/pages/Signup.jsx)
- [authSmokeTest.js](file://backend/scripts/authSmokeTest.js)
- [ARCHITECTURE_VISUAL.md](file://ARCHITECTURE_VISUAL.md)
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
This document provides a comprehensive guide to the user management and authentication system in the Cardio Sentinel backend. It explains JWT-based authentication, user registration and login workflows, password hashing and security measures, role-based access control (RBAC) with roles for patient, doctor, and admin, the user model schema, middleware pipeline for authentication and authorization, concrete authentication flows, and integration guidelines for custom applications. It also outlines missing features such as password reset, email verification, and token refresh, along with recommended prevention strategies for common security issues.

## Project Structure
The user management system spans several layers:
- Model: Defines the User schema and password hashing lifecycle hook.
- Controller: Implements registration, login, and “who am I” endpoints.
- Middleware: Provides authentication protection and role-based authorization.
- Routes: Exposes public and protected endpoints.
- Server: Initializes security headers, rate limiting, and error handling.
- Frontend pages: Demonstrate client-side login and registration flows.
- Scripts and utilities: Smoke tests and audit logging utilities.

```mermaid
graph TB
subgraph "Backend"
A["server.js"]
B["routes/authRoutes.js"]
C["controllers/authController.js"]
D["middleware/auth.js"]
E["models/User.js"]
F["config/database.js"]
G["middleware/errorHandler.js"]
H["redis.js"]
I["utils/auditLogger.js"]
end
subgraph "Frontend"
J["frontend/src/pages/Login.jsx"]
K["frontend/src/pages/Signup.jsx"]
end
A --> B
B --> C
C --> E
A --> D
D --> E
A --> F
A --> G
A --> H
A --> I
J --> A
K --> A
```

**Diagram sources**
- [server.js:1-130](file://backend/server.js#L1-L130)
- [authRoutes.js:1-13](file://backend/routes/authRoutes.js#L1-L13)
- [authController.js:1-125](file://backend/controllers/authController.js#L1-L125)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [database.js:1-20](file://backend/config/database.js#L1-L20)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [Login.jsx:1-156](file://backend/frontend/src/pages/Login.jsx#L1-L156)
- [Signup.jsx:1-208](file://backend/frontend/frontend/src/pages/Signup.jsx#L1-L208)

**Section sources**
- [server.js:1-130](file://backend/server.js#L1-L130)
- [authRoutes.js:1-13](file://backend/routes/authRoutes.js#L1-L13)
- [authController.js:1-125](file://backend/controllers/authController.js#L1-L125)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [database.js:1-20](file://backend/config/database.js#L1-L20)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [Login.jsx:1-156](file://backend/frontend/src/pages/Login.jsx#L1-L156)
- [Signup.jsx:1-208](file://backend/frontend/src/pages/Signup.jsx#L1-L208)

## Core Components
- User model: Declares fields, validation, password hashing pre-save hook, and password comparison method.
- Auth controller: Implements registration, login, and profile retrieval endpoints.
- Auth middleware: Protects routes via JWT verification and attaches user to request; authorize helper enforces RBAC.
- Auth routes: Public endpoints for register/login and private endpoint for profile.
- Server bootstrap: Applies Helmet security headers, rate limiting, CORS, error handling, and connects to MongoDB and Redis.
- Frontend pages: Demonstrate client-side token storage and navigation after login/registration.

Key implementation highlights:
- JWT signing and expiration are configured via environment variables.
- Password hashing uses bcrypt with a salt round of 10.
- Role field supports three values: patient, doctor, admin.
- Authorization middleware checks roles against a whitelist.

**Section sources**
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [authController.js:1-125](file://backend/controllers/authController.js#L1-L125)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [authRoutes.js:1-13](file://backend/routes/authRoutes.js#L1-L13)
- [server.js:1-130](file://backend/server.js#L1-L130)

## Architecture Overview
The authentication and authorization pipeline is layered:
- Incoming requests pass through Helmet, rate limiting, and CORS.
- Protected routes are guarded by the protect middleware, which validates JWT and loads the user.
- The authorize middleware enforces role-based access.
- Errors are normalized by the error handler.
- Redis is initialized for caching and optional offline mode.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Server as "Express Server"
participant Routes as "Auth Routes"
participant Ctrl as "Auth Controller"
participant MW as "Auth Middleware"
participant DB as "MongoDB"
Client->>Server : "POST /api/auth/login"
Server->>Routes : "Dispatch to login()"
Routes->>Ctrl : "login()"
Ctrl->>DB : "Find user by email"
DB-->>Ctrl : "User document (+password)"
Ctrl->>Ctrl : "Compare password (bcrypt)"
Ctrl->>Ctrl : "Generate JWT token"
Ctrl-->>Routes : "{token, user}"
Routes-->>Client : "200 OK"
Client->>Server : "GET /api/auth/me (Authorization : Bearer)"
Server->>MW : "protect()"
MW->>MW : "Verify JWT"
MW->>DB : "Load user by decoded ID"
DB-->>MW : "User"
MW-->>Server : "Attach user to req"
Server->>Ctrl : "getMe()"
Ctrl-->>Client : "200 OK {data : user}"
```

**Diagram sources**
- [server.js:50-88](file://backend/server.js#L50-L88)
- [authRoutes.js:8-10](file://backend/routes/authRoutes.js#L8-L10)
- [authController.js:60-108](file://backend/controllers/authController.js#L60-L108)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [User.js:65-68](file://backend/models/User.js#L65-L68)

**Section sources**
- [server.js:50-88](file://backend/server.js#L50-L88)
- [authRoutes.js:8-10](file://backend/routes/authRoutes.js#L8-L10)
- [authController.js:60-108](file://backend/controllers/authController.js#L60-L108)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [User.js:65-68](file://backend/models/User.js#L65-L68)

## Detailed Component Analysis

### User Model Schema and Security
The User schema defines profile fields, role assignments, and security settings:
- Fields: name, email (unique, lowercase, validated), password (hashed, excluded from default queries), role (enum: patient, doctor, admin), phone, dateOfBirth, gender, bloodGroup, address, profileImage, isActive, createdAt.
- Password hashing: Pre-save hook generates salt and hashes password using bcrypt.
- Password comparison: Instance method compares plaintext against stored hash.

```mermaid
classDiagram
class User {
+string name
+string email
+string password
+string role
+string phone
+date dateOfBirth
+string gender
+string bloodGroup
+object address
+string profileImage
+boolean isActive
+date createdAt
+pre("save") void
+matchPassword(enteredPassword) Promise~boolean~
}
```

**Diagram sources**
- [User.js:5-68](file://backend/models/User.js#L5-L68)

**Section sources**
- [User.js:5-68](file://backend/models/User.js#L5-L68)

### JWT-Based Authentication Implementation
- Token generation: Controller signs a JWT with user ID and configured expiration.
- Token consumption: Middleware extracts Bearer token from Authorization header, verifies signature, decodes payload, and loads user from DB.
- Token lifecycle: No refresh mechanism is implemented; tokens expire according to JWT_EXPIRE.

```mermaid
flowchart TD
Start(["Login Request"]) --> Validate["Validate email and password"]
Validate --> Found{"User exists and password matches?"}
Found --> |No| Unauthorized["Return 401 Unauthorized"]
Found --> |Yes| IssueToken["Generate JWT with user ID and expiry"]
IssueToken --> Respond["Return token and user info"]
Respond --> End(["End"])
```

**Diagram sources**
- [authController.js:60-108](file://backend/controllers/authController.js#L60-L108)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)

**Section sources**
- [authController.js:6-10](file://backend/controllers/authController.js#L6-L10)
- [authController.js:60-108](file://backend/controllers/authController.js#L60-L108)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)

### Role-Based Access Control (RBAC)
- Roles: patient, doctor, admin.
- Authorization middleware: Accepts a list of allowed roles; rejects if requester’s role is not included.
- Usage: Apply authorize(...) as middleware on protected routes.

```mermaid
flowchart TD
Req(["Incoming Request"]) --> HasToken{"Has valid JWT?"}
HasToken --> |No| Deny401["401 Not Authorized"]
HasToken --> |Yes| LoadUser["Load user from DB"]
LoadUser --> CheckRole{"Is role in allowed roles?"}
CheckRole --> |No| Deny403["403 Forbidden"]
CheckRole --> |Yes| Allow["Proceed to route handler"]
```

**Diagram sources**
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)

**Section sources**
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- [User.js:24-28](file://backend/models/User.js#L24-L28)

### User Registration Workflow
- Endpoint: POST /api/auth/register
- Steps:
  - Normalize and validate incoming data.
  - Check for existing user by email.
  - Create user document (password hashed automatically).
  - Generate and return JWT token and user profile.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Routes as "Auth Routes"
participant Ctrl as "Auth Controller"
participant DB as "MongoDB"
Client->>Routes : "POST /api/auth/register"
Routes->>Ctrl : "register()"
Ctrl->>DB : "findOne({email})"
DB-->>Ctrl : "null or user"
alt "User does not exist"
Ctrl->>DB : "create(userDoc)"
DB-->>Ctrl : "saved user"
Ctrl->>Ctrl : "generateToken(userId)"
Ctrl-->>Routes : "{token, user}"
Routes-->>Client : "201 Created"
else "User exists"
Ctrl-->>Routes : "{success : false, message}"
Routes-->>Client : "400 Bad Request"
end
```

**Diagram sources**
- [authRoutes.js:8](file://backend/routes/authRoutes.js#L8)
- [authController.js:15-55](file://backend/controllers/authController.js#L15-L55)
- [User.js:57-63](file://backend/models/User.js#L57-L63)

**Section sources**
- [authRoutes.js:8](file://backend/routes/authRoutes.js#L8)
- [authController.js:15-55](file://backend/controllers/authController.js#L15-L55)
- [User.js:57-63](file://backend/models/User.js#L57-L63)

### User Login Workflow
- Endpoint: POST /api/auth/login
- Steps:
  - Validate presence of email and password.
  - Find user by email and compare password.
  - On success, issue JWT and return user info.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Routes as "Auth Routes"
participant Ctrl as "Auth Controller"
participant DB as "MongoDB"
Client->>Routes : "POST /api/auth/login"
Routes->>Ctrl : "login()"
Ctrl->>DB : "findOne({email}).select('+password')"
DB-->>Ctrl : "user"
Ctrl->>Ctrl : "matchPassword()"
alt "Credentials invalid"
Ctrl-->>Routes : "{success : false, message}"
Routes-->>Client : "401 Unauthorized"
else "Credentials valid"
Ctrl->>Ctrl : "generateToken(userId)"
Ctrl-->>Routes : "{token, user}"
Routes-->>Client : "200 OK"
end
```

**Diagram sources**
- [authRoutes.js:9](file://backend/routes/authRoutes.js#L9)
- [authController.js:60-108](file://backend/controllers/authController.js#L60-L108)
- [User.js:65-68](file://backend/models/User.js#L65-L68)

**Section sources**
- [authRoutes.js:9](file://backend/routes/authRoutes.js#L9)
- [authController.js:60-108](file://backend/controllers/authController.js#L60-L108)
- [User.js:65-68](file://backend/models/User.js#L65-L68)

### Protected Profile Retrieval
- Endpoint: GET /api/auth/me
- Guard: protect middleware ensures a valid JWT and attaches user to request.
- Response: Returns current user data.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Routes as "Auth Routes"
participant MW as "Auth Middleware"
participant Ctrl as "Auth Controller"
participant DB as "MongoDB"
Client->>Routes : "GET /api/auth/me"
Routes->>MW : "protect()"
MW->>MW : "verify JWT"
MW->>DB : "findById(decoded.id)"
DB-->>MW : "user"
MW-->>Routes : "next()"
Routes->>Ctrl : "getMe()"
Ctrl->>DB : "findById(req.user.id)"
DB-->>Ctrl : "user"
Ctrl-->>Client : "200 OK {data : user}"
```

**Diagram sources**
- [authRoutes.js:10](file://backend/routes/authRoutes.js#L10)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [authController.js:113-124](file://backend/controllers/authController.js#L113-L124)

**Section sources**
- [authRoutes.js:10](file://backend/routes/authRoutes.js#L10)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [authController.js:113-124](file://backend/controllers/authController.js#L113-L124)

### Middleware Pipeline for Authentication and Authorization
- protect: Extracts Bearer token, verifies JWT, loads user, and attaches to request.
- authorize: Enforces role-based access by checking user role against allowed roles.

```mermaid
flowchart TD
A["Incoming Request"] --> B["Helmet (security headers)"]
B --> C["Rate Limit"]
C --> D["CORS"]
D --> E["Routes"]
E --> F{"Requires auth?"}
F --> |Yes| G["protect()"]
G --> H{"JWT valid?"}
H --> |No| I["401 Unauthorized"]
H --> |Yes| J["Load user from DB"]
J --> K{"Authorize?"}
K --> |No| L["403 Forbidden"]
K --> |Yes| M["Route Handler"]
F --> |No| M
```

**Diagram sources**
- [server.js:54-68](file://backend/server.js#L54-L68)
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)

**Section sources**
- [server.js:54-68](file://backend/server.js#L54-L68)
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)

### Password Reset, Email Verification, and Account Activation
- Current implementation: No dedicated endpoints for password reset, email verification, or account activation are present in the backend.
- Recommended approach:
  - Add password reset endpoint with token/email flow.
  - Add email verification during registration with a verification token stored in DB.
  - Add account activation toggle controlled by admin or self-service.
- These features are out-of-scope for the current codebase.

**Section sources**
- [authController.js:15-124](file://backend/controllers/authController.js#L15-L124)
- [authRoutes.js:8-10](file://backend/routes/authRoutes.js#L8-L10)

### Session Management and Token Refresh
- Current implementation: Uses JWT tokens with expiration; no refresh token mechanism is implemented.
- Guidance:
  - Issue a short-lived access token and a long-lived refresh token upon login.
  - Store refresh token securely (HttpOnly cookie) and validate on refresh endpoint.
  - Rotate tokens on each refresh and invalidate on logout.

**Section sources**
- [authController.js:6-10](file://backend/controllers/authController.js#L6-L10)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)

### Integration Guidelines for Custom Applications
- Backend integration:
  - Use protect middleware on routes requiring authentication.
  - Use authorize(...) to enforce role-based restrictions.
  - Configure JWT_SECRET and JWT_EXPIRE environment variables.
  - Ensure MongoDB connectivity and Redis availability for caching.
- Frontend integration:
  - Store JWT in secure storage (e.g., HttpOnly cookie for SPA backends) or local/session storage depending on deployment.
  - Send Authorization: Bearer header on protected requests.
  - Redirect to dashboard after successful login/registration.
- Testing:
  - Use the provided smoke test script to validate registration and login flows.

**Section sources**
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [Login.jsx:13-33](file://backend/frontend/src/pages/Login.jsx#L13-L33)
- [Signup.jsx:24-45](file://backend/frontend/src/pages/Signup.jsx#L24-L45)
- [authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)

## Dependency Analysis
- External libraries:
  - jsonwebtoken: JWT signing and verification.
  - bcryptjs: Password hashing and comparison.
  - helmet: HTTP security headers.
  - express-rate-limit: Request throttling.
  - cors: Cross-origin allowance.
  - mongoose: ODM for MongoDB.
  - redis: Optional caching layer.
- Internal dependencies:
  - authController depends on User model and jwt.
  - auth middleware depends on jwt and User model.
  - server applies middleware stack and routes.

```mermaid
graph LR
jwt["jsonwebtoken"] --> AC["authController.js"]
bcrypt["bcryptjs"] --> UM["User.js"]
helmet["helmet"] --> SV["server.js"]
limiter["express-rate-limit"] --> SV
cors_mod["cors"] --> SV
mongoose["mongoose"] --> UM
redis_lib["redis"] --> SV
AC --> UM
AMW["auth.js"] --> UM
SV --> AR["authRoutes.js"]
SV --> EH["errorHandler.js"]
```

**Diagram sources**
- [authController.js:1-10](file://backend/controllers/authController.js#L1-L10)
- [User.js:1-3](file://backend/models/User.js#L1-L3)
- [server.js:10-15](file://backend/server.js#L10-L15)
- [auth.js:1-3](file://backend/middleware/auth.js#L1-L3)
- [authRoutes.js:1-4](file://backend/routes/authRoutes.js#L1-L4)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)

**Section sources**
- [authController.js:1-10](file://backend/controllers/authController.js#L1-L10)
- [User.js:1-3](file://backend/models/User.js#L1-L3)
- [server.js:10-15](file://backend/server.js#L10-L15)
- [auth.js:1-3](file://backend/middleware/auth.js#L1-L3)
- [authRoutes.js:1-4](file://backend/routes/authRoutes.js#L1-L4)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)

## Performance Considerations
- Password hashing cost: bcrypt salt rounds are set to 10, balancing security and performance.
- Token verification: Minimal overhead; ensure JWT_SECRET is strong and JWT_EXPIRE is appropriate.
- Rate limiting: 100 requests per 10 minutes mitigates brute-force login attempts.
- Caching: Redis initialization is attempted at startup; failures continue without cache.

**Section sources**
- [User.js:61-62](file://backend/models/User.js#L61-L62)
- [server.js:61-65](file://backend/server.js#L61-L65)
- [redis.js:5-34](file://backend/redis.js#L5-L34)

## Troubleshooting Guide
- 401 Unauthorized on protected routes:
  - Ensure Authorization header includes a valid Bearer token.
  - Confirm JWT_SECRET matches server configuration.
- 403 Forbidden:
  - Verify requester’s role is included in authorize(...) list.
- Duplicate email on registration:
  - The error handler normalizes duplicate key errors to a 400 response.
- MongoDB connectivity issues:
  - Startup logs indicate connection failure; backend exits in production.
- Redis unavailable:
  - Startup continues without cache; no fatal error.

**Section sources**
- [auth.js:12-28](file://backend/middleware/auth.js#L12-L28)
- [auth.js:33-38](file://backend/middleware/auth.js#L33-L38)
- [errorHandler.js:14-18](file://backend/middleware/errorHandler.js#L14-L18)
- [server.js:92-114](file://backend/server.js#L92-L114)
- [redis.js:21-32](file://backend/redis.js#L21-L32)

## Conclusion
The Cardio Sentinel backend implements a robust JWT-based authentication system with bcrypt password hashing and a clear RBAC model supporting patient, doctor, and admin roles. The middleware pipeline enforces authentication and authorization, while Helmet and rate limiting provide network-level protections. While registration and login are fully functional, password reset, email verification, and token refresh are not implemented and should be added to meet enterprise-grade security requirements.

## Appendices

### Security Boundaries and Controls
- Authentication: JWT with Authorization header; token expires as configured.
- Authorization: Role-based checks via middleware.
- Data validation: Mongoose schema validation and enum constraints.
- Network security: Helmet headers, CORS, rate limiting.
- Data protection: Bcrypt hashing, token encryption, audit logging utility.

**Section sources**
- [ARCHITECTURE_VISUAL.md:474-517](file://ARCHITECTURE_VISUAL.md#L474-L517)
- [design.md:489-553](file://design.md#L489-L553)

### Audit Logging Utility
- Logs user actions with request metadata (IP, user agent) and timestamps.
- In development, logs to console; can be extended to persist to a database.

**Section sources**
- [auditLogger.js:7-47](file://backend/utils/auditLogger.js#L7-L47)