# Authentication API

<cite>
**Referenced Files in This Document**
- [authController.js](file://backend/controllers/authController.js)
- [authRoutes.js](file://backend/routes/authRoutes.js)
- [auth.js](file://backend/middleware/auth.js)
- [User.js](file://backend/models/User.js)
- [server.js](file://backend/server.js)
- [api.js](file://backend/frontend/src/api/api.js)
- [Login.jsx](file://backend/frontend/src/pages/Login.jsx)
- [CardioSentinelAI.jsx](file://backend/frontend/src/pages/CardioSentinelAI.jsx)
- [authSmokeTest.js](file://backend/scripts/authSmokeTest.js)
- [.env](file://backend/.env)
- [errorHandler.js](file://backend/middleware/errorHandler.js)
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
This document provides comprehensive API documentation for the authentication system endpoints. It covers user registration, login, and profile retrieval, along with the JWT-based authentication flow, token generation, and authorization patterns. It also documents error handling, security considerations, and client-side integration patterns for token storage and protected route handling.

## Project Structure
The authentication system spans the backend server, routes, controllers, middleware, models, and frontend client integration.

```mermaid
graph TB
subgraph "Backend"
S["server.js"]
R["routes/authRoutes.js"]
C["controllers/authController.js"]
M["middleware/auth.js"]
U["models/User.js"]
E["middleware/errorHandler.js"]
end
subgraph "Frontend"
FAPI["frontend/src/api/api.js"]
LOGIN["frontend/src/pages/Login.jsx"]
DASH["frontend/src/pages/CardioSentinelAI.jsx"]
end
S --> R
R --> C
C --> U
R --> M
M --> U
S --> E
LOGIN --> FAPI
DASH --> FAPI
FAPI --> S
```

**Diagram sources**
- [server.js:70-76](file://backend/server.js#L70-L76)
- [authRoutes.js:1-12](file://backend/routes/authRoutes.js#L1-L12)
- [authController.js:12-124](file://backend/controllers/authController.js#L12-L124)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)
- [Login.jsx:13-33](file://backend/frontend/src/pages/Login.jsx#L13-L33)
- [CardioSentinelAI.jsx:417-455](file://backend/frontend/src/pages/CardioSentinelAI.jsx#L417-L455)

**Section sources**
- [server.js:70-76](file://backend/server.js#L70-L76)
- [authRoutes.js:1-12](file://backend/routes/authRoutes.js#L1-L12)
- [authController.js:12-124](file://backend/controllers/authController.js#L12-L124)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)
- [Login.jsx:13-33](file://backend/frontend/src/pages/Login.jsx#L13-L33)
- [CardioSentinelAI.jsx:417-455](file://backend/frontend/src/pages/CardioSentinelAI.jsx#L417-L455)

## Core Components
- Authentication controller: Implements registration, login, and profile retrieval.
- Authentication routes: Exposes endpoints under /api/auth.
- Authentication middleware: Provides JWT-based protection and role-based authorization.
- User model: Defines schema, password hashing, and password comparison.
- Frontend API client: Centralized Axios instance with automatic Authorization header injection.
- Server bootstrap: Registers routes, applies security headers, and sets up rate limiting.

**Section sources**
- [authController.js:12-124](file://backend/controllers/authController.js#L12-L124)
- [authRoutes.js:1-12](file://backend/routes/authRoutes.js#L1-L12)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)
- [server.js:50-68](file://backend/server.js#L50-L68)

## Architecture Overview
The authentication flow follows a standard JWT pattern:
- Clients send credentials to login or submit registration data.
- The server validates inputs, checks user existence and passwords, and issues a signed JWT.
- Subsequent requests include the token in the Authorization header; middleware verifies it and attaches the user to the request.
- Role-based authorization restricts access to specific routes.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Express Server"
participant Routes as "authRoutes.js"
participant Ctrl as "authController.js"
participant MW as "auth.js (protect)"
participant Model as "User.js"
rect rgb(255,255,255)
Note over Client,API : Registration Flow
Client->>API : POST /api/auth/register
API->>Routes : Route handler
Routes->>Ctrl : register(req,res,next)
Ctrl->>Model : Create user
Ctrl-->>Client : 201 JSON {token,user}
end
rect rgb(255,255,255)
Note over Client,API : Login Flow
Client->>API : POST /api/auth/login
API->>Routes : Route handler
Routes->>Ctrl : login(req,res,next)
Ctrl->>Model : Find user + compare password
Ctrl-->>Client : 200 JSON {token,user}
end
rect rgb(255,255,255)
Note over Client,API : Protected Profile Access
Client->>API : GET /api/auth/me (Authorization : Bearer <token>)
API->>Routes : Route handler
Routes->>MW : protect(req,res,next)
MW->>Model : Verify JWT + load user
MW-->>Routes : attach req.user
Routes->>Ctrl : getMe(req,res,next)
Ctrl-->>Client : 200 JSON {data : user}
end
```

**Diagram sources**
- [authController.js:12-124](file://backend/controllers/authController.js#L12-L124)
- [authRoutes.js:1-12](file://backend/routes/authRoutes.js#L1-L12)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [User.js:1-71](file://backend/models/User.js#L1-L71)

## Detailed Component Analysis

### Authentication Endpoints

#### POST /api/auth/register
- Description: Registers a new user.
- Authentication: Not required.
- Request body:
  - name: string, required
  - email: string, required, validated and normalized to lowercase
  - password: string, required, minimum length enforced by model
  - role: enum ["patient","doctor","admin"], defaults to "patient"
  - phone: string, required
  - dateOfBirth: date (optional)
  - gender: enum ["male","female","other"] (optional)
- Response:
  - 201 Created: { success: true, token, user: { id, name, email, role } }
  - 400 Bad Request: { success: false, message: "User already exists" }
  - 500 Internal Server Error: Generic error via middleware

**Section sources**
- [authController.js:12-55](file://backend/controllers/authController.js#L12-L55)
- [User.js:5-54](file://backend/models/User.js#L5-L54)

#### POST /api/auth/login
- Description: Logs in an existing user.
- Authentication: Not required.
- Request body:
  - email: string, required
  - password: string, required
- Response:
  - 200 OK: { success: true, token, user: { id, name, email, role } }
  - 400 Bad Request: { success: false, message: "Please provide an email and password" }
  - 401 Unauthorized: { success: false, message: "Invalid credentials" }
  - 500 Internal Server Error: Generic error via middleware

**Section sources**
- [authController.js:57-108](file://backend/controllers/authController.js#L57-L108)

#### GET /api/auth/me
- Description: Retrieves the currently authenticated user's profile.
- Authentication: Required (Bearer token).
- Request headers:
  - Authorization: Bearer <token>
- Response:
  - 200 OK: { success: true, data: user }
  - 401 Unauthorized: { success: false, message: "Not authorized to access this route" }
  - 403 Forbidden: Role-based restriction (see Authorization section)
  - 500 Internal Server Error: Generic error via middleware

**Section sources**
- [authController.js:110-124](file://backend/controllers/authController.js#L110-L124)
- [authRoutes.js:8-10](file://backend/routes/authRoutes.js#L8-L10)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)

### JWT-Based Authentication Flow
- Token generation:
  - Payload: { id }
  - Secret: JWT_SECRET from environment
  - Expiration: JWT_EXPIRE from environment (default "30d")
- Token verification:
  - Extract "Bearer <token>" from Authorization header
  - Verify signature and expiration
  - Load user by decoded ID and attach to request

```mermaid
flowchart TD
Start(["Request Received"]) --> CheckHeader["Check Authorization Header"]
CheckHeader --> HasToken{"Has Bearer token?"}
HasToken --> |No| Unauthorized["401 Not Authorized"]
HasToken --> |Yes| Verify["Verify JWT Signature"]
Verify --> Valid{"Valid?"}
Valid --> |No| Unauthorized
Valid --> |Yes| LoadUser["Load User by ID"]
LoadUser --> Next["Call next() middleware/controller"]
Unauthorized --> End(["End"])
Next --> End
```

**Diagram sources**
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [.env:8-10](file://backend/.env#L8-L10)

**Section sources**
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [authController.js:6-10](file://backend/controllers/authController.js#L6-L10)
- [.env:8-10](file://backend/.env#L8-L10)

### Role-Based Access Control (RBAC)
- Supported roles: patient, doctor, admin
- Middleware authorize(roles...): Restricts access to routes based on user role
- Typical usage: apply authorize('doctor','admin') on doctor/admin-only routes

```mermaid
flowchart TD
Req(["Incoming Request"]) --> Protect["protect() middleware"]
Protect --> Verified{"JWT verified?"}
Verified --> |No| Deny401["401 Not Authorized"]
Verified --> |Yes| Attach["Attach req.user"]
Attach --> Roles{"authorize(...roles)"}
Roles --> Allowed{"Role included?"}
Allowed --> |No| Deny403["403 Role Not Authorized"]
Allowed --> |Yes| Proceed["Proceed to controller"]
Deny401 --> End(["End"])
Deny403 --> End
Proceed --> End
```

**Diagram sources**
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- [User.js:24-28](file://backend/models/User.js#L24-L28)

**Section sources**
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- [User.js:24-28](file://backend/models/User.js#L24-L28)

### Password Reset and Logout
- Password reset: Not implemented in the current codebase.
- Logout: Not implemented; clients can clear local tokens.

**Section sources**
- [authController.js:12-124](file://backend/controllers/authController.js#L12-L124)

### Client-Side Integration Examples
- Token storage: Store the returned token in localStorage after successful login.
- Automatic header injection: Axios interceptor adds Authorization: Bearer <token> to all outgoing requests.
- Protected route handling: On app boot, fetch /api/auth/me to validate session and hydrate user state.

```mermaid
sequenceDiagram
participant Browser as "Browser"
participant Login as "Login.jsx"
participant API as "api.js (Axios)"
participant Server as "server.js"
participant Routes as "authRoutes.js"
participant Ctrl as "authController.js"
Browser->>Login : Submit credentials
Login->>API : POST /api/auth/login
API->>Server : HTTP request
Server->>Routes : Route handler
Routes->>Ctrl : login()
Ctrl-->>API : {token,user}
API-->>Login : Response
Login->>Browser : localStorage.setItem("token", token)
Login->>Browser : Navigate to dashboard
Browser->>API : GET /api/auth/me (automatic header injection)
API->>Server : HTTP request with Authorization
Server->>Routes : Route handler
Routes->>Ctrl : getMe()
Ctrl-->>API : {data : user}
API-->>Browser : Response
```

**Diagram sources**
- [Login.jsx:13-33](file://backend/frontend/src/pages/Login.jsx#L13-L33)
- [api.js:7-13](file://backend/frontend/src/api/api.js#L7-L13)
- [authRoutes.js:8-10](file://backend/routes/authRoutes.js#L8-L10)
- [authController.js:57-124](file://backend/controllers/authController.js#L57-L124)

**Section sources**
- [Login.jsx:13-33](file://backend/frontend/src/pages/Login.jsx#L13-L33)
- [api.js:7-13](file://backend/frontend/src/api/api.js#L7-L13)
- [CardioSentinelAI.jsx:417-455](file://backend/frontend/src/pages/CardioSentinelAI.jsx#L417-L455)

## Dependency Analysis
- Controllers depend on the User model for persistence and password verification.
- Routes depend on controllers and the protect middleware.
- Middleware depends on jsonwebtoken and the User model.
- Frontend API client depends on axios and localStorage.
- Server registers routes and applies global security middleware.

```mermaid
graph LR
APIJS["frontend/src/api/api.js"] --> AXIOS["axios"]
LOGINJS["frontend/src/pages/Login.jsx"] --> APIJS
DASHJS["frontend/src/pages/CardioSentinelAI.jsx"] --> APIJS
SERVER["server.js"] --> ROUTES["routes/authRoutes.js"]
ROUTES --> CTRL["controllers/authController.js"]
CTRL --> MODEL["models/User.js"]
ROUTES --> MW["middleware/auth.js"]
MW --> MODEL
SERVER --> ERR["middleware/errorHandler.js"]
```

**Diagram sources**
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)
- [Login.jsx:1-11](file://backend/frontend/src/pages/Login.jsx#L1-L11)
- [CardioSentinelAI.jsx:417-455](file://backend/frontend/src/pages/CardioSentinelAI.jsx#L417-L455)
- [server.js:70-76](file://backend/server.js#L70-L76)
- [authRoutes.js:1-12](file://backend/routes/authRoutes.js#L1-L12)
- [authController.js:12-124](file://backend/controllers/authController.js#L12-L124)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)

**Section sources**
- [server.js:70-76](file://backend/server.js#L70-L76)
- [authRoutes.js:1-12](file://backend/routes/authRoutes.js#L1-L12)
- [authController.js:12-124](file://backend/controllers/authController.js#L12-L124)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)
- [Login.jsx:13-33](file://backend/frontend/src/pages/Login.jsx#L13-L33)
- [CardioSentinelAI.jsx:417-455](file://backend/frontend/src/pages/CardioSentinelAI.jsx#L417-L455)

## Performance Considerations
- Token verification is lightweight and occurs per request; keep JWT_SECRET secure and avoid excessive token size.
- Password hashing uses bcrypt with a cost factor suitable for production; ensure adequate CPU resources.
- Rate limiting is enabled globally to mitigate brute-force login attempts.

**Section sources**
- [server.js:60-65](file://backend/server.js#L60-L65)
- [User.js:56-68](file://backend/models/User.js#L56-L68)

## Troubleshooting Guide
- Invalid credentials during login:
  - Ensure email and password are provided.
  - Confirm the user exists and the password matches.
- Missing or invalid Authorization header:
  - Verify the client stores the token and injects Authorization: Bearer <token>.
- 401 Not authorized to access this route:
  - Confirm the token is present, not expired, and signed with the correct secret.
- 403 Role not authorized:
  - Ensure the user role is included in the route’s authorize roles.
- Duplicate user registration:
  - The system prevents registering with an existing email.

**Section sources**
- [authController.js:65-91](file://backend/controllers/authController.js#L65-L91)
- [auth.js:12-28](file://backend/middleware/auth.js#L12-L28)
- [auth.js:33-38](file://backend/middleware/auth.js#L33-L38)
- [errorHandler.js:8-24](file://backend/middleware/errorHandler.js#L8-L24)

## Conclusion
The authentication system provides a solid foundation with JWT-based login, protected profile access, and role-based authorization. It includes client-side integration patterns for token storage and automatic header injection. Enhancements such as password reset, logout, CSRF protection, and dedicated rate limiting around auth endpoints would further strengthen the system.

## Appendices

### Environment Variables
- JWT_SECRET: Secret key for signing JWTs.
- JWT_EXPIRE: Token expiration (e.g., "30d").
- MONGODB_URI: Database connection string.
- REDIS_HOST/REDIS_PORT: Redis configuration for caching (if used).

**Section sources**
- [.env:8-22](file://backend/.env#L8-L22)

### Security Considerations
- Password hashing: bcrypt is used for secure password storage.
- Input validation: Email format and required fields are enforced by the model.
- Rate limiting: Global rate limiter reduces brute-force risks.
- Security headers: Helmet is applied to set common security headers.
- Token storage: Client stores tokens in localStorage; consider HttpOnly cookies for higher security.

**Section sources**
- [User.js:56-68](file://backend/models/User.js#L56-L68)
- [server.js:57-65](file://backend/server.js#L57-L65)
- [api.js:7-13](file://backend/frontend/src/api/api.js#L7-L13)

### API Reference Summary
- POST /api/auth/register
  - Request: { name, email, password, role?, phone, dateOfBirth?, gender? }
  - Response: 201 { token, user }
- POST /api/auth/login
  - Request: { email, password }
  - Response: 200 { token, user }
- GET /api/auth/me
  - Headers: Authorization: Bearer <token>
  - Response: 200 { data: user }

**Section sources**
- [authController.js:12-124](file://backend/controllers/authController.js#L12-L124)
- [authRoutes.js:8-10](file://backend/routes/authRoutes.js#L8-L10)
- [api.js:7-13](file://backend/frontend/src/api/api.js#L7-L13)