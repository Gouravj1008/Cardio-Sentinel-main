# Unit Testing

<cite>
**Referenced Files in This Document**
- [backend/package.json](file://backend/package.json)
- [backend/scripts/authSmokeTest.js](file://backend/scripts/authSmokeTest.js)
- [backend/controllers/authController.js](file://backend/controllers/authController.js)
- [backend/services/alertService.js](file://backend/services/alertService.js)
- [backend/middleware/auth.js](file://backend/middleware/auth.js)
- [backend/utils/auditLogger.js](file://backend/utils/auditLogger.js)
- [backend/models/User.js](file://backend/models/User.js)
- [backend/frontend/src/App.jsx](file://backend/frontend/src/App.jsx)
- [backend/frontend/src/main.jsx](file://backend/frontend/src/main.jsx)
- [backend/frontend/package.json](file://backend/frontend/package.json)
- [frontend/package.json](file://frontend/package.json)
- [ml-models/package.json](file://ml-models/package.json)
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
This document defines a unit testing methodology for the Cardio-Sentinel platform. It focuses on backend and frontend testing practices, clarifies the absence of formal unit test runners in the current repository, and provides actionable guidance for writing effective unit tests for controllers, services, and utility functions. It also covers mocking strategies for external dependencies (MongoDB via Mongoose ODM, Redis, and machine learning services), testing asynchronous operations, error handling, edge cases, test organization, naming conventions, and continuous integration setup for automated unit testing.

## Project Structure
The repository is a multi-module project with:
- Backend service written in Node.js with Express
- Frontend built with Vite (React) and Next.js
- Machine learning models module
- Shared utilities and scripts

Key testing-relevant observations:
- Backend package.json does not define unit test scripts; only smoke tests are present.
- Frontend packages define build/lint scripts but no unit test scripts.
- The machine learning module package.json currently has a placeholder test script.

```mermaid
graph TB
subgraph "Backend"
BE_PKG["backend/package.json"]
AUTH_CTRL["controllers/authController.js"]
ALERT_SVC["services/alertService.js"]
AUTH_MW["middleware/auth.js"]
AUDIT_UTIL["utils/auditLogger.js"]
USER_MODEL["models/User.js"]
AUTH_SMOKE["scripts/authSmokeTest.js"]
end
subgraph "Frontend (Vite)"
FE_PKG["backend/frontend/package.json"]
APP_VITE["frontend/src/App.jsx"]
MAIN_VITE["frontend/src/main.jsx"]
end
subgraph "Frontend (Next.js)"
FE_NEXT_PKG["frontend/package.json"]
end
subgraph "ML Models"
ML_PKG["ml-models/package.json"]
end
BE_PKG --> AUTH_CTRL
BE_PKG --> ALERT_SVC
BE_PKG --> AUTH_MW
BE_PKG --> AUDIT_UTIL
BE_PKG --> USER_MODEL
BE_PKG --> AUTH_SMOKE
FE_PKG --> APP_VITE
FE_PKG --> MAIN_VITE
FE_NEXT_PKG --> APP_VITE
ML_PKG --> AUTH_SMOKE
```

**Diagram sources**
- [backend/package.json:1-29](file://backend/package.json#L1-L29)
- [backend/controllers/authController.js:1-125](file://backend/controllers/authController.js#L1-L125)
- [backend/services/alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [backend/middleware/auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [backend/utils/auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [backend/models/User.js:1-71](file://backend/models/User.js#L1-L71)
- [backend/scripts/authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)
- [backend/frontend/package.json:1-38](file://backend/frontend/package.json#L1-L38)
- [backend/frontend/src/App.jsx:1-46](file://backend/frontend/src/App.jsx#L1-L46)
- [backend/frontend/src/main.jsx:1-11](file://backend/frontend/src/main.jsx#L1-L11)
- [frontend/package.json:1-34](file://frontend/package.json#L1-L34)
- [ml-models/package.json:1-13](file://ml-models/package.json#L1-L13)

**Section sources**
- [backend/package.json:1-29](file://backend/package.json#L1-L29)
- [backend/frontend/package.json:1-38](file://backend/frontend/package.json#L1-L38)
- [frontend/package.json:1-34](file://frontend/package.json#L1-L34)
- [ml-models/package.json:1-13](file://ml-models/package.json#L1-L13)

## Core Components
This section outlines the core backend components most relevant to unit testing and their responsibilities.

- Authentication controller
  - Handles registration, login, and retrieval of the current user.
  - Implements token generation and response shaping.
  - Reference: [authController.js:1-125](file://backend/controllers/authController.js#L1-L125)

- Authorization middleware
  - Validates JWT tokens and enforces role-based access control.
  - Reference: [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)

- Alert service
  - Evaluates AI analysis risk scores and creates alerts with severity levels.
  - Reference: [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)

- Audit logger utility
  - Produces audit logs and handles errors without propagating them.
  - Reference: [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)

- User model
  - Defines schema, validation rules, hashing, and password comparison.
  - Reference: [User.js:1-71](file://backend/models/User.js#L1-L71)

- Frontend routing and protected routes
  - Demonstrates client-side route protection using local storage tokens.
  - References: [App.jsx:1-46](file://backend/frontend/src/App.jsx#L1-L46), [main.jsx:1-11](file://backend/frontend/src/main.jsx#L1-L11)

**Section sources**
- [backend/controllers/authController.js:1-125](file://backend/controllers/authController.js#L1-L125)
- [backend/middleware/auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [backend/services/alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [backend/utils/auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [backend/models/User.js:1-71](file://backend/models/User.js#L1-L71)
- [backend/frontend/src/App.jsx:1-46](file://backend/frontend/src/App.jsx#L1-L46)
- [backend/frontend/src/main.jsx:1-11](file://backend/frontend/src/main.jsx#L1-L11)

## Architecture Overview
The testing architecture centers on isolating units under test and replacing external dependencies with controlled mocks. The backend’s modular design supports straightforward unit testing by injecting mocks for:
- Database operations (Mongoose models)
- Caching (Redis)
- Machine learning inference services

```mermaid
graph TB
subgraph "Unit Under Test"
CTRL["authController.js"]
SVC["alertService.js"]
MW["auth.js"]
UTIL["auditLogger.js"]
end
subgraph "Mocks"
MOCK_DB["Mocked Mongoose Models"]
MOCK_REDIS["Mocked Redis Client"]
MOCK_ML["Mocked ML Service"]
end
CTRL --> MOCK_DB
SVC --> MOCK_DB
SVC --> MOCK_ML
MW --> MOCK_DB
UTIL --> MOCK_DB
```

**Diagram sources**
- [backend/controllers/authController.js:1-125](file://backend/controllers/authController.js#L1-L125)
- [backend/services/alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [backend/middleware/auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [backend/utils/auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)

## Detailed Component Analysis

### Authentication Controller Tests
Recommended coverage:
- Registration
  - Valid input produces a successful response with token and user payload.
  - Duplicate email triggers a conflict response.
  - Missing fields produce appropriate validation errors.
- Login
  - Successful login returns token and user info.
  - Missing credentials return a bad request response.
  - Nonexistent user or invalid password return unauthorized responses.
- Current user
  - Protected route returns user data when a valid token is provided.

Testing approach:
- Mock the User model to simulate existence checks, creation, and password verification.
- Stub JWT signing to return deterministic tokens for assertions.
- Use an in-memory test database or a test-specific connection string to avoid polluting production data.

```mermaid
sequenceDiagram
participant T as "Test Harness"
participant C as "authController"
participant U as "User Model (Mock)"
participant J as "JWT"
T->>C : "register(payload)"
C->>U : "findOne({ email })"
U-->>C : "null"
C->>U : "create(userDoc)"
U-->>C : "savedUser"
C->>J : "sign({ id })"
J-->>C : "token"
C-->>T : "201 JSON { success, token, user }"
```

**Diagram sources**
- [backend/controllers/authController.js:15-55](file://backend/controllers/authController.js#L15-L55)
- [backend/models/User.js:1-71](file://backend/models/User.js#L1-L71)

**Section sources**
- [backend/controllers/authController.js:1-125](file://backend/controllers/authController.js#L1-L125)
- [backend/models/User.js:1-71](file://backend/models/User.js#L1-L71)

### Authorization Middleware Tests
Recommended coverage:
- Token presence and format
  - Missing bearer token returns unauthorized.
  - Malformed token returns unauthorized.
- Token verification
  - Valid token resolves to a user and attaches user context.
  - Invalid token returns unauthorized.
- Role-based authorization
  - Authorized roles proceed; unauthorized roles return forbidden.

Testing approach:
- Mock JWT verification to return decoded payloads or throw errors.
- Mock the User lookup to return a user or null.
- Assert response status and body for each scenario.

```mermaid
flowchart TD
Start(["Incoming Request"]) --> CheckHeader["Check Authorization Header"]
CheckHeader --> HasToken{"Has Bearer Token?"}
HasToken --> |No| Unauthorized["401 Not Authorized"]
HasToken --> |Yes| Verify["Verify JWT"]
Verify --> Verified{"Verified OK?"}
Verified --> |No| Unauthorized
Verified --> |Yes| LoadUser["Load User by ID"]
LoadUser --> Found{"User Found?"}
Found --> |No| Unauthorized
Found --> |Yes| Attach["Attach User to Request"]
Attach --> Roles{"Role Check Needed?"}
Roles --> |No| Next["Call Next()"]
Roles --> |Yes| Authorized{"Is Role Allowed?"}
Authorized --> |No| Forbidden["403 Forbidden"]
Authorized --> |Yes| Next
```

**Diagram sources**
- [backend/middleware/auth.js:5-29](file://backend/middleware/auth.js#L5-L29)

**Section sources**
- [backend/middleware/auth.js:1-42](file://backend/middleware/auth.js#L1-L42)

### Alert Service Tests
Recommended coverage:
- Risk thresholds
  - Critical, warning, info, and mild deviation scenarios.
- Metadata inclusion
  - Ensure risk score, action requirement, and related record ID are persisted.
- Guard conditions
  - Missing risk score short-circuits without creating an alert.

Testing approach:
- Mock the Alert model to capture the created document.
- Provide AI analysis objects with varying risk scores.
- Assert severity, title, message, and metadata fields.

```mermaid
flowchart TD
Start(["evaluateAndCreateAlert(aiAnalysis)"]) --> CheckRisk["Check aiAnalysis.riskScore"]
CheckRisk --> HasRisk{"riskScore present?"}
HasRisk --> |No| Exit["Return early"]
HasRisk --> |Yes| Decide["Determine Severity"]
Decide --> Critical{">= 80?"}
Critical --> |Yes| CreateCritical["Create Alert: critical"]
Critical --> |No| Warning{">= 60?"}
Warning --> |Yes| CreateWarning["Create Alert: warning"]
Warning --> |No| Mild{">= 40?"}
Mild --> |Yes| CreateMild["Create Alert: info (no action)"]
Mild --> |No| CreateInfo["Create Alert: info"]
CreateCritical --> Done(["Done"])
CreateWarning --> Done
CreateMild --> Done
CreateInfo --> Done
Exit --> Done
```

**Diagram sources**
- [backend/services/alertService.js:6-53](file://backend/services/alertService.js#L6-L53)

**Section sources**
- [backend/services/alertService.js:1-54](file://backend/services/alertService.js#L1-L54)

### Audit Logger Tests
Recommended coverage:
- Request metadata extraction
  - IP address and user agent captured from request object.
- Development logging
  - Console logging enabled in development mode.
- Error resilience
  - Exceptions during logging do not propagate to main flow.

Testing approach:
- Provide a mock request object with ip, connection.remoteAddress, and get('user-agent').
- Spy on console.log to verify development-mode logging.
- Wrap the logger with a spy on the logging function to assert behavior.

```mermaid
flowchart TD
Start(["logAudit(auditData)"]) --> Extract["Extract IP & UA from req"]
Extract --> Build["Build auditEntry"]
Build --> Env{"NODE_ENV === development?"}
Env --> |Yes| ConsoleLog["console.log auditEntry"]
Env --> |No| Skip["Skip console log"]
ConsoleLog --> TryDB["TODO: Save to DB"]
Skip --> TryDB
TryDB --> Catch{"Error thrown?"}
Catch --> |Yes| Suppress["Log error and suppress"]
Catch --> |No| Return["Return auditEntry"]
Suppress --> Return
```

**Diagram sources**
- [backend/utils/auditLogger.js:7-47](file://backend/utils/auditLogger.js#L7-L47)

**Section sources**
- [backend/utils/auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)

### Frontend Routing and Protected Routes
Recommended coverage:
- ProtectedRoute logic
  - Renders child components when token exists.
  - Redirects to login when token is missing.
- App bootstrapping
  - Ensures initial loader completes before rendering routes.

Testing approach:
- Render App with a MemoryRouter and mock localStorage.
- Assert navigation behavior and conditional rendering based on token presence.

```mermaid
sequenceDiagram
participant T as "Test Renderer"
participant A as "App.jsx"
participant PR as "ProtectedRoute"
participant LS as "localStorage"
T->>LS : "getItem('token')"
LS-->>T : "'abc' | null"
T->>PR : "render(children)"
alt "token present"
PR-->>T : "Render Dashboard"
else "token absent"
PR-->>T : "Navigate('/login')"
end
```

**Diagram sources**
- [backend/frontend/src/App.jsx:25-28](file://backend/frontend/src/App.jsx#L25-L28)

**Section sources**
- [backend/frontend/src/App.jsx:1-46](file://backend/frontend/src/App.jsx#L1-L46)
- [backend/frontend/src/main.jsx:1-11](file://backend/frontend/src/main.jsx#L1-L11)

## Dependency Analysis
Current testing dependencies and gaps:
- Backend
  - Dependencies include Express, Mongoose, Redis, Socket.IO, JWT, bcrypt, helmet, cors, rate limiting, and dotenv.
  - No unit test framework is declared in devDependencies.
  - Smoke tests rely on axios against live endpoints.
- Frontend (Vite)
  - No unit test framework declared in devDependencies.
- Frontend (Next.js)
  - No unit test framework declared in devDependencies.
- ML Models
  - Placeholder test script; no actual tests.

Recommendations:
- Add unit test frameworks to each package:
  - Jest for backend and React Testing Library for frontend.
  - Vitest for Vite-based frontend.
  - Jest for Next.js frontend as well.

```mermaid
graph LR
BE_PKG["backend/package.json"] --> |Add| BE_JEST["jest"]
FE_PKG["backend/frontend/package.json"] --> |Add| FE_RTL["@testing-library/react"]
FE_NEXT_PKG["frontend/package.json"] --> |Add| NEXT_JEST["jest"]
ML_PKG["ml-models/package.json"] --> |Add| ML_JEST["jest"]
```

**Diagram sources**
- [backend/package.json:25-27](file://backend/package.json#L25-L27)
- [backend/frontend/package.json:23-35](file://backend/frontend/package.json#L23-L35)
- [frontend/package.json:23-31](file://frontend/package.json#L23-L31)
- [ml-models/package.json:6-7](file://ml-models/package.json#L6-L7)

**Section sources**
- [backend/package.json:1-29](file://backend/package.json#L1-L29)
- [backend/frontend/package.json:1-38](file://backend/frontend/package.json#L1-L38)
- [frontend/package.json:1-34](file://frontend/package.json#L1-L34)
- [ml-models/package.json:1-13](file://ml-models/package.json#L1-L13)

## Performance Considerations
- Prefer in-memory databases or lightweight test databases for unit tests to avoid network latency.
- Use fast hashers and minimal work in mocks to reduce test execution time.
- Limit real network calls; mock Redis and ML services to deterministic responses.
- Keep test fixtures small and reuse common setups to improve throughput.

## Troubleshooting Guide
Common issues and resolutions:
- Missing test scripts
  - Add jest or vitest scripts to package.json and configure appropriately.
  - Reference: [backend/package.json:7-11](file://backend/package.json#L7-L11), [backend/frontend/package.json:6-11](file://backend/frontend/package.json#L6-L11), [frontend/package.json:5-10](file://frontend/package.json#L5-L10), [ml-models/package.json:6-7](file://ml-models/package.json#L6-L7)
- Authentication smoke tests failing
  - Ensure backend is running and environment variables are set for base URL and test credentials.
  - Reference: [authSmokeTest.js:3-5](file://backend/scripts/authSmokeTest.js#L3-L5)
- Asynchronous tests timing out
  - Use async/await and proper done callbacks or Promise returns in Jest.
- Mocking Mongoose models
  - Replace model methods (findOne, create, save) with sinon or Jest spies to isolate behavior.

**Section sources**
- [backend/scripts/authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)
- [backend/package.json:7-11](file://backend/package.json#L7-L11)
- [backend/frontend/package.json:6-11](file://backend/frontend/package.json#L6-L11)
- [frontend/package.json:5-10](file://frontend/package.json#L5-L10)
- [ml-models/package.json:6-7](file://ml-models/package.json#L6-L7)

## Conclusion
The Cardio-Sentinel platform currently lacks formal unit testing frameworks in its packages. By integrating Jest (backend), React Testing Library/Vitest (frontend), and configuring CI pipelines, teams can systematically test controllers, services, and utilities. Mocking external dependencies (MongoDB, Redis, ML services) and focusing on asynchronous flows, error handling, and edge cases will yield robust and maintainable tests.

## Appendices

### Mocking Strategies for External Dependencies
- MongoDB (Mongoose)
  - Replace model methods with Jest mocks/spies to simulate reads/writes.
  - Use a separate test database or in-memory adapter if available.
- Redis
  - Mock the Redis client to return stubbed values and capture commands.
- Machine Learning Services
  - Mock HTTP clients or Python subprocesses to return deterministic predictions.
  - For Python-based ML, consider mocking the inference endpoint or subprocess invocation.

### Testing Asynchronous Operations, Error Handling, and Edge Cases
- Asynchronous operations
  - Use async/await and assert promise resolution/rejection.
- Error handling
  - Assert error responses and middleware error propagation.
- Edge cases
  - Empty inputs, malformed tokens, missing roles, and boundary risk thresholds.

### Test Organization and Naming Conventions
- Group tests by feature/unit (e.g., authController.test.js, alertService.test.js).
- Name test files with .test.js/.spec.js suffixes.
- Use descriptive describe/it blocks and arrange-act-assert structure.

### Continuous Integration Setup
- Configure CI to install dependencies, run linters, and execute unit tests.
- Integrate coverage reporting and enforce minimum coverage thresholds.
- Run smoke tests against ephemeral environments for integration checks.