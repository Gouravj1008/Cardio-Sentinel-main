# Troubleshooting and FAQ

<cite>
**Referenced Files in This Document**
- [SETUP.md](file://SETUP.md)
- [VERIFICATION_CHECKLIST.md](file://VERIFICATION_CHECKLIST.md)
- [check-system.ps1](file://check-system.ps1)
- [backend/server.js](file://backend/server.js)
- [backend/config/database.js](file://backend/config/database.js)
- [backend/redis.js](file://backend/redis.js)
- [backend/middleware/auth.js](file://backend/middleware/auth.js)
- [backend/middleware/errorHandler.js](file://backend/middleware/errorHandler.js)
- [backend/controllers/authController.js](file://backend/controllers/authController.js)
- [backend/routes/authRoutes.js](file://backend/routes/authRoutes.js)
- [backend/scripts/authSmokeTest.js](file://backend/scripts/authSmokeTest.js)
- [backend/scripts/testWearableIntegration.js](file://backend/scripts/testWearableIntegration.js)
- [backend/utils/auditLogger.js](file://backend/utils/auditLogger.js)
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
9. [FAQ](#faq)
10. [Conclusion](#conclusion)
11. [Appendices](#appendices)

## Introduction
This document provides comprehensive troubleshooting guidance and FAQs for the Cardio-Sentinel platform. It covers installation and configuration issues, runtime diagnostics, authentication and authorization failures, database and cache connectivity problems, real-time communication issues, performance tuning, and operational best practices. It also includes escalation procedures, support resources, and preventive maintenance strategies.

## Project Structure
The Cardio-Sentinel platform consists of:
- Backend API server with Express, Socket.IO, JWT-based auth, and MongoDB/Redis connectivity
- ML service (FastAPI) for risk analysis
- Frontend (React/Vite) dashboards for patients and doctors
- Supporting scripts for smoke tests and wearable integration verification

```mermaid
graph TB
subgraph "Frontend"
FE["React App<br/>Port 5173"]
end
subgraph "Backend"
API["Express API<br/>Port 5000"]
WS["Socket.IO Server"]
AUTH["Auth Middleware<br/>JWT"]
ERR["Error Handler"]
DB["MongoDB"]
RC["Redis"]
end
subgraph "ML Service"
ML["FastAPI Service<br/>Port 8000"]
end
FE --> API
API --> AUTH
API --> DB
API --> RC
API --> WS
API --> ML
WS --> FE
```

**Diagram sources**
- [backend/server.js:17-88](file://backend/server.js#L17-L88)
- [backend/middleware/auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [backend/config/database.js:4-16](file://backend/config/database.js#L4-L16)
- [backend/redis.js:5-33](file://backend/redis.js#L5-L33)

**Section sources**
- [SETUP.md:18-60](file://SETUP.md#L18-L60)
- [backend/server.js:17-88](file://backend/server.js#L17-L88)

## Core Components
Key components involved in troubleshooting:
- Server bootstrap and health checks
- Database connectivity (MongoDB)
- Redis connectivity and caching
- Authentication middleware and controllers
- Error handling middleware
- Smoke tests and wearable integration tests
- Audit logging utility

**Section sources**
- [backend/server.js:90-119](file://backend/server.js#L90-L119)
- [backend/config/database.js:4-16](file://backend/config/database.js#L4-L16)
- [backend/redis.js:5-33](file://backend/redis.js#L5-L33)
- [backend/middleware/auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [backend/middleware/errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)
- [backend/scripts/authSmokeTest.js:7-55](file://backend/scripts/authSmokeTest.js#L7-L55)
- [backend/scripts/testWearableIntegration.js:260-294](file://backend/scripts/testWearableIntegration.js#L260-L294)
- [backend/utils/auditLogger.js:7-46](file://backend/utils/auditLogger.js#L7-L46)

## Architecture Overview
High-level runtime flow for common operations:
- Health check endpoint
- Authentication flow (register/login)
- Wearable ingestion and real-time updates
- Error propagation and logging

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Express API"
participant AuthMW as "Auth Middleware"
participant DB as "MongoDB"
participant RC as "Redis"
participant WS as "Socket.IO"
Client->>API : GET /health
API-->>Client : {success : true}
Client->>API : POST /api/auth/login
API->>AuthMW : protect()
AuthMW->>DB : find user
DB-->>AuthMW : user
AuthMW-->>API : verified user
API-->>Client : {token,user}
Client->>API : POST /api/wearable/ingest
API->>RC : optional cache ops
API->>DB : save wearable data
DB-->>API : saved
API->>WS : emit wearable_update
WS-->>Client : real-time update
```

**Diagram sources**
- [backend/server.js:78-85](file://backend/server.js#L78-L85)
- [backend/controllers/authController.js:60-107](file://backend/controllers/authController.js#L60-L107)
- [backend/middleware/auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [backend/config/database.js:4-16](file://backend/config/database.js#L4-L16)
- [backend/redis.js:5-33](file://backend/redis.js#L5-L33)
- [backend/scripts/testWearableIntegration.js:36-105](file://backend/scripts/testWearableIntegration.js#L36-L105)

## Detailed Component Analysis

### Authentication Troubleshooting
Common symptoms:
- Login fails with invalid credentials
- Authorization denied (401)
- Missing or expired tokens

Resolution steps:
- Verify JWT secret and expiration settings
- Confirm user exists and password matches
- Ensure Authorization header includes a valid Bearer token
- Check role-based access controls

```mermaid
flowchart TD
Start(["Login Attempt"]) --> Validate["Validate email/password present"]
Validate --> Valid{"Valid?"}
Valid --> |No| Return400["Return 400 Bad Request"]
Valid --> |Yes| FindUser["Find user by normalized email"]
FindUser --> Exists{"User exists?"}
Exists --> |No| Return401a["Return 401 Invalid credentials"]
Exists --> |Yes| ComparePwd["Compare password hash"]
ComparePwd --> Match{"Match?"}
Match --> |No| Return401b["Return 401 Invalid credentials"]
Match --> |Yes| IssueToken["Issue JWT token"]
IssueToken --> Return200["Return 200 OK with token"]
```

**Diagram sources**
- [backend/controllers/authController.js:60-107](file://backend/controllers/authController.js#L60-L107)
- [backend/middleware/auth.js:5-29](file://backend/middleware/auth.js#L5-L29)

**Section sources**
- [backend/controllers/authController.js:60-107](file://backend/controllers/authController.js#L60-L107)
- [backend/middleware/auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [backend/routes/authRoutes.js:8-10](file://backend/routes/authRoutes.js#L8-L10)
- [backend/scripts/authSmokeTest.js:37-54](file://backend/scripts/authSmokeTest.js#L37-L54)

### Database Connectivity Troubleshooting
Symptoms:
- Startup fails with MongoDB connection error
- Operations fail with database errors
- Offline mode behavior in development

Resolution steps:
- Verify MONGODB_URI correctness
- Check container health or local service status
- Review error handler behavior for production vs development
- Use provided Docker commands to inspect logs and health

```mermaid
flowchart TD
Boot(["Server Start"]) --> ConnectDB["connectDB()"]
ConnectDB --> DBOK{"Connected?"}
DBOK --> |No| EnvCheck["Check NODE_ENV and MONGODB_URI"]
EnvCheck --> Prod{"Production?"}
Prod --> |Yes| Exit1["Exit process (1)"]
Prod --> |No| ContinueDev["Continue offline mode"]
DBOK --> |Yes| Proceed["Proceed to Redis init"]
```

**Diagram sources**
- [backend/server.js:92-96](file://backend/server.js#L92-L96)
- [backend/config/database.js:4-16](file://backend/config/database.js#L4-L16)

**Section sources**
- [backend/config/database.js:4-16](file://backend/config/database.js#L4-L16)
- [backend/server.js:92-96](file://backend/server.js#L92-L96)
- [SETUP.md:265-277](file://SETUP.md#L265-L277)

### Redis Connectivity Troubleshooting
Symptoms:
- Redis connection fails
- Cache operations disabled gracefully
- Startup logs show Redis unavailable

Resolution steps:
- Verify REDIS_HOST and REDIS_PORT
- Check container/networking or local Redis availability
- Confirm connection timeout and error handling behavior
- Use provided Docker commands to inspect Redis health

```mermaid
flowchart TD
Start(["Server Start"]) --> TryRedis["connectRedis()"]
TryRedis --> ConnOK{"Connected?"}
ConnOK --> |Yes| Ping["Ping health key"]
Ping --> Pong{"Success?"}
Pong --> |Yes| LogOK["Log success and continue"]
Pong --> |No| LogWarn["Log failure, continue without cache"]
ConnOK --> |No| LogFail["Log failure, continue without cache"]
```

**Diagram sources**
- [backend/server.js:98-109](file://backend/server.js#L98-L109)
- [backend/redis.js:5-33](file://backend/redis.js#L5-L33)

**Section sources**
- [backend/redis.js:5-33](file://backend/redis.js#L5-L33)
- [backend/server.js:98-109](file://backend/server.js#L98-L109)
- [SETUP.md:279-291](file://SETUP.md#L279-L291)

### Real-Time Communication Troubleshooting
Symptoms:
- Socket.IO connection fails
- No wearable_update events received
- Frontend not updating live data

Resolution steps:
- Verify WebSocket server is running and emitting events
- Ensure client connects with proper Authorization header
- Use test script to validate end-to-end real-time flow
- Check browser console for connection/disconnection events

```mermaid
sequenceDiagram
participant Client as "Client App"
participant WS as "Socket.IO Client"
participant Srv as "Socket.IO Server"
Client->>WS : Connect with Bearer token
WS->>Srv : handshake
Srv-->>WS : connected
Srv->>WS : emit wearable_update
WS-->>Client : receive update
WS-->>Srv : disconnect (optional)
```

**Diagram sources**
- [backend/server.js:28-48](file://backend/server.js#L28-L48)
- [backend/scripts/testWearableIntegration.js:216-254](file://backend/scripts/testWearableIntegration.js#L216-L254)

**Section sources**
- [backend/server.js:28-48](file://backend/server.js#L28-L48)
- [backend/scripts/testWearableIntegration.js:216-254](file://backend/scripts/testWearableIntegration.js#L216-L254)
- [VERIFICATION_CHECKLIST.md:354-360](file://VERIFICATION_CHECKLIST.md#L354-L360)

### Error Handling and Logging
Symptoms:
- Unexpected 500 errors
- Validation errors not surfaced clearly
- Cast errors for invalid IDs

Resolution steps:
- Review centralized error handler logic
- Check validation and duplicate key handling
- Inspect audit logger behavior in development vs production

**Section sources**
- [backend/middleware/errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)
- [backend/utils/auditLogger.js:7-46](file://backend/utils/auditLogger.js#L7-L46)

## Dependency Analysis
Component relationships and coupling:
- Server depends on database and Redis initialization
- Auth routes depend on auth middleware and models
- Controllers depend on models and services
- Error handler centralizes response formatting
- Audit logger is decoupled and non-blocking

```mermaid
graph LR
Server["server.js"] --> DB["database.js"]
Server --> Redis["redis.js"]
Server --> ErrorHandler["errorHandler.js"]
AuthRoutes["authRoutes.js"] --> AuthCtrl["authController.js"]
AuthCtrl --> AuthMW["auth.js"]
AuthCtrl --> UserModel["User model"]
AuthMW --> UserModel
Server --> AuthRoutes
Server --> WS["Socket.IO"]
```

**Diagram sources**
- [backend/server.js:13-15](file://backend/server.js#L13-L15)
- [backend/config/database.js:1-19](file://backend/config/database.js#L1-L19)
- [backend/redis.js:1-38](file://backend/redis.js#L1-L38)
- [backend/middleware/errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [backend/routes/authRoutes.js:1-12](file://backend/routes/authRoutes.js#L1-L12)
- [backend/controllers/authController.js:1-125](file://backend/controllers/authController.js#L1-L125)
- [backend/middleware/auth.js:1-42](file://backend/middleware/auth.js#L1-L42)

**Section sources**
- [backend/server.js:13-15](file://backend/server.js#L13-L15)
- [backend/routes/authRoutes.js:1-12](file://backend/routes/authRoutes.js#L1-L12)
- [backend/controllers/authController.js:1-125](file://backend/controllers/authController.js#L1-L125)
- [backend/middleware/auth.js:1-42](file://backend/middleware/auth.js#L1-L42)

## Performance Considerations
Guidance for performance and resource optimization:
- Monitor latency across device ingestion, database writes, and real-time broadcasts
- Use rate limiting to prevent abuse
- Consider Redis caching for frequent reads
- Optimize database queries and indexes for wearable data
- Scale horizontally with load balancers for high concurrency

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

### Installation and Environment Setup
Common issues and resolutions:
- Docker not installed or not running
  - Use system check script to verify Docker, Node.js, Python, and required directories/files
  - Ensure ports are available or free up conflicting ones
- Missing prerequisites
  - Install Docker Desktop, Node.js 18+, Python 3.10+, Git
- Project structure or files missing
  - Confirm presence of required directories and files listed in the system check script

**Section sources**
- [check-system.ps1:7-127](file://check-system.ps1#L7-L127)
- [SETUP.md:5-16](file://SETUP.md#L5-L16)

### Configuration Problems
Common issues and resolutions:
- Backend environment variables incorrect
  - Verify MONGODB_URI, REDIS_HOST, REDIS_PORT, JWT_SECRET, JWT_EXPIRE, ML_SERVICE_URL
  - For Docker, confirm service networking and health checks
- Port conflicts
  - Use netstat or system check script to identify and free ports 5000, 5173, 8000, 27017, 6379

**Section sources**
- [SETUP.md:120-148](file://SETUP.md#L120-L148)
- [check-system.ps1:117-127](file://check-system.ps1#L117-L127)

### Runtime Diagnostics
Diagnostic procedures:
- Health check
  - Call /health endpoint to verify backend is running
- Database connectivity
  - Use provided Docker commands to check MongoDB container health and logs
- Redis connectivity
  - Use provided Docker commands to check Redis container health and ping
- API smoke test
  - Run authentication smoke test script to validate registration and login flows
- Wearable integration test
  - Run wearable integration test script to validate ingestion, retrieval, and real-time updates

**Section sources**
- [backend/server.js:78-85](file://backend/server.js#L78-L85)
- [SETUP.md:251-323](file://SETUP.md#L251-L323)
- [backend/scripts/authSmokeTest.js:7-55](file://backend/scripts/authSmokeTest.js#L7-L55)
- [backend/scripts/testWearableIntegration.js:260-294](file://backend/scripts/testWearableIntegration.js#L260-L294)

### Authentication Failures
Step-by-step resolution:
- Verify JWT_SECRET and expiration settings
- Confirm user exists and password matches
- Ensure Authorization header includes a valid Bearer token
- Check role-based access controls
- Use authentication smoke test to validate flows

**Section sources**
- [backend/controllers/authController.js:60-107](file://backend/controllers/authController.js#L60-L107)
- [backend/middleware/auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [backend/scripts/authSmokeTest.js:37-54](file://backend/scripts/authSmokeTest.js#L37-L54)

### Database Connectivity Issues
Step-by-step resolution:
- Check MONGODB_URI correctness
- Verify MongoDB container health and logs
- Confirm development vs production error handling behavior
- Use provided Docker commands to inspect and troubleshoot

**Section sources**
- [backend/config/database.js:4-16](file://backend/config/database.js#L4-L16)
- [SETUP.md:265-277](file://SETUP.md#L265-L277)

### Real-Time Communication Problems
Step-by-step resolution:
- Verify WebSocket server is running and emitting events
- Ensure client connects with proper Authorization header
- Use wearable integration test script to validate end-to-end flow
- Check browser console for connection/disconnection events

**Section sources**
- [backend/server.js:28-48](file://backend/server.js#L28-L48)
- [backend/scripts/testWearableIntegration.js:216-254](file://backend/scripts/testWearableIntegration.js#L216-L254)

### Error Handling and Logging
Step-by-step resolution:
- Review centralized error handler for validation, cast, and duplicate key errors
- Inspect audit logger behavior in development vs production
- Check logs for detailed error messages

**Section sources**
- [backend/middleware/errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)
- [backend/utils/auditLogger.js:7-46](file://backend/utils/auditLogger.js#L7-L46)

### Performance Troubleshooting
Techniques and strategies:
- Monitor latency across device ingestion, database writes, and real-time broadcasts
- Use rate limiting to prevent abuse
- Consider Redis caching for frequent reads
- Optimize database queries and indexes for wearable data
- Scale horizontally with load balancers for high concurrency

**Section sources**
- [backend/server.js:61-65](file://backend/server.js#L61-L65)
- [backend/redis.js:5-33](file://backend/redis.js#L5-L33)
- [VERIFICATION_CHECKLIST.md:246-256](file://VERIFICATION_CHECKLIST.md#L246-L256)

### Escalation Procedures and Support Resources
Escalation steps:
- Collect logs from all services using Docker commands
- Perform clean restart with volume removal if necessary
- Report issues with detailed environment information and reproduction steps

Support resources:
- Refer to setup and verification documentation
- Use provided scripts and cURL examples for testing
- Engage community channels as indicated in documentation

**Section sources**
- [SETUP.md:384-389](file://SETUP.md#L384-L389)
- [VERIFICATION_CHECKLIST.md:335-372](file://VERIFICATION_CHECKLIST.md#L335-L372)

## FAQ

### Common User Questions
- How do I verify the system is running?
  - Use the health check endpoint and run the system check script.
- How do I test authentication?
  - Use the authentication smoke test script or cURL examples.
- How do I verify wearable integration?
  - Use the wearable integration test script to validate ingestion, retrieval, and real-time updates.
- What ports are used by the system?
  - Backend API: 5000, Frontend: 5173, ML Service: 8000, MongoDB: 27017, Redis: 6379.
- How do I reset the databases?
  - Use Docker commands to stop and remove volumes for a clean state.

**Section sources**
- [backend/server.js:78-85](file://backend/server.js#L78-L85)
- [check-system.ps1:117-127](file://check-system.ps1#L117-L127)
- [backend/scripts/authSmokeTest.js:7-55](file://backend/scripts/authSmokeTest.js#L7-L55)
- [backend/scripts/testWearableIntegration.js:260-294](file://backend/scripts/testWearableIntegration.js#L260-L294)
- [SETUP.md:239-247](file://SETUP.md#L239-L247)

### Limitations and Best Practices
- Limitations:
  - Frontend uses polling by default with socket fallback.
  - Wearable history limited to 24-hour window in latest endpoint.
- Best practices:
  - Change JWT_SECRET in production.
  - Use environment variables for sensitive data.
  - Enable rate limiting and security headers.
  - Implement proper input validation and sanitization.

**Section sources**
- [VERIFICATION_CHECKLIST.md:260-278](file://VERIFICATION_CHECKLIST.md#L260-L278)
- [backend/server.js:54-58](file://backend/server.js#L54-L58)
- [backend/middleware/errorHandler.js:20-24](file://backend/middleware/errorHandler.js#L20-L24)

### Preventive Maintenance and Proactive Detection
- Preventive maintenance:
  - Regularly back up MongoDB and Redis data.
  - Monitor disk space and container health.
  - Keep dependencies updated.
- Proactive detection:
  - Monitor error logs and implement alerting for high error rates.
  - Use health checks and automated smoke tests.
  - Track performance metrics and set thresholds.

**Section sources**
- [SETUP.md:363-371](file://SETUP.md#L363-L371)
- [backend/server.js:121-129](file://backend/server.js#L121-L129)
- [VERIFICATION_CHECKLIST.md:297-311](file://VERIFICATION_CHECKLIST.md#L297-L311)

## Conclusion
This guide consolidates actionable troubleshooting procedures, diagnostic scripts, and best practices for the Cardio-Sentinel platform. By following the structured workflows and leveraging the provided scripts and documentation, teams can quickly identify and resolve installation, configuration, authentication, connectivity, and performance issues while maintaining system reliability and operability.

## Appendices

### Diagnostic Scripts Index
- System requirements check: [check-system.ps1:1-144](file://check-system.ps1#L1-L144)
- Authentication smoke test: [authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)
- Wearable integration test: [testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)

**Section sources**
- [check-system.ps1:1-144](file://check-system.ps1#L1-L144)
- [backend/scripts/authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)
- [backend/scripts/testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)