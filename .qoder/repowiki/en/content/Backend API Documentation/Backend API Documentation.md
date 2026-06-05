# Backend API Documentation

<cite>
**Referenced Files in This Document**
- [server.js](file://backend/server.js)
- [authRoutes.js](file://backend/routes/authRoutes.js)
- [alertRoutes.js](file://backend/routes/alertRoutes.js)
- [healthRoutes.js](file://backend/routes/healthRoutes.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [dashboardRoutes.js](file://backend/routes/dashboardRoutes.js)
- [auth.js](file://backend/middleware/auth.js)
- [authController.js](file://backend/controllers/authController.js)
- [alertController.js](file://backend/controllers/alertController.js)
- [healthController.js](file://backend/controllers/healthController.js)
- [wearableController.js](file://backend/controllers/wearableController.js)
- [dashboardController.js](file://backend/controllers/dashboardController.js)
- [doctorController.js](file://backend/controllers/doctorController.js)
- [User.js](file://backend/models/User.js)
- [Alert.js](file://backend/models/Alert.js)
- [HealthRecord.js](file://backend/models/HealthRecord.js)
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
This document provides comprehensive API documentation for the Cardio-Sentinel backend REST API. It covers authentication, wearable data ingestion and retrieval, health records management, alerts, and dashboard functionality. For each endpoint, you will find HTTP methods, URL patterns, request/response schemas, authentication and authorization requirements, error codes, and practical examples. It also explains JWT-based authentication, role-based access control, rate limiting, pagination, and security measures.

## Project Structure
The backend is an Express.js server exposing REST endpoints under the /api/* namespace. Routing is grouped by domain:
- Authentication: /api/auth
- Health records: /api/health
- Alerts: /api/alerts
- Dashboard: /api/dashboard
- Doctor: /api/doctor
- Wearable: /api/wearable

Security middleware enforces JWT-based authentication and role checks. The server includes global rate limiting and Helmet security headers.

```mermaid
graph TB
Client["Client"] --> AuthRoute["/api/auth"]
Client --> HealthRoute["/api/health"]
Client --> AlertRoute["/api/alerts"]
Client --> DashboardRoute["/api/dashboard"]
Client --> DoctorRoute["/api/doctor"]
Client --> WearableRoute["/api/wearable"]
AuthRoute --> AuthCtrl["authController"]
HealthRoute --> HealthCtrl["healthController"]
AlertRoute --> AlertCtrl["alertController"]
DashboardRoute --> DashCtrl["dashboardController"]
DoctorRoute --> DocCtrl["doctorController"]
WearableRoute --> WearCtrl["wearableController"]
AuthCtrl --> UserModel["User model"]
HealthCtrl --> HealthModel["HealthRecord model"]
AlertCtrl --> AlertModel["Alert model"]
DashCtrl --> HealthModel
DashCtrl --> AlertModel
DocCtrl --> HealthModel
DocCtrl --> UserModel
WearCtrl --> WearModel["WearableData model"]
```

**Diagram sources**
- [server.js:71-76](file://backend/server.js#L71-L76)
- [authRoutes.js:1-12](file://backend/routes/authRoutes.js#L1-L12)
- [healthRoutes.js:1-28](file://backend/routes/healthRoutes.js#L1-L28)
- [alertRoutes.js:1-10](file://backend/routes/alertRoutes.js#L1-L10)
- [dashboardRoutes.js:1-14](file://backend/routes/dashboardRoutes.js#L1-L14)
- [doctorController.js:1-305](file://backend/controllers/doctorController.js#L1-L305)
- [wearableRoutes.js:1-25](file://backend/routes/wearableRoutes.js#L1-L25)

**Section sources**
- [server.js:71-76](file://backend/server.js#L71-L76)
- [server.js:50-65](file://backend/server.js#L50-L65)

## Core Components
- Authentication and Authorization Middleware
  - protect: Extracts Bearer token from Authorization header, verifies JWT, attaches user to request.
  - authorize: Role-based gatekeeper enforcing allowed roles per endpoint.
- Controllers
  - authController: Registration, login, fetch current user.
  - healthController: CRUD for health records, longitudinal analysis, single record retrieval/update.
  - alertController: List doctor’s alerts, mark alert as read.
  - dashboardController: Doctor dashboard patient timeline.
  - doctorController: Doctor-specific dashboards, patient timelines, summaries, and registration.
  - wearableController: Ingest wearable data, fetch latest and history, update records.
- Models
  - User: Roles include patient, doctor, admin; hashed passwords and validations.
  - HealthRecord: Comprehensive health record schema with vitals, labs, wearable, lifestyle, AI analysis.
  - Alert: Alert model with severity and categorization.

**Section sources**
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [authController.js:12-124](file://backend/controllers/authController.js#L12-L124)
- [healthController.js:14-214](file://backend/controllers/healthController.js#L14-L214)
- [alertController.js:8-44](file://backend/controllers/alertController.js#L8-L44)
- [dashboardController.js:9-41](file://backend/controllers/dashboardController.js#L9-L41)
- [doctorController.js:7-304](file://backend/controllers/doctorController.js#L7-L304)
- [wearableController.js:9-221](file://backend/controllers/wearableController.js#L9-L221)
- [User.js:5-54](file://backend/models/User.js#L5-L54)
- [HealthRecord.js:4-87](file://backend/models/HealthRecord.js#L4-L87)
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)

## Architecture Overview
The API follows a layered architecture:
- Routes define endpoints and apply middleware.
- Controllers orchestrate business logic, call services, and interact with models.
- Models define schemas and pre-save hooks.
- Middleware handles authentication and authorization.
- Global security and rate limiting are applied at the server level.

```mermaid
sequenceDiagram
participant C as "Client"
participant S as "Express Server"
participant R as "Route"
participant M as "Middleware"
participant CTRL as "Controller"
participant DB as "MongoDB"
C->>S : HTTP Request
S->>R : Route dispatch
R->>M : protect()
M-->>R : Verified user attached
R->>M : authorize(role...)
M-->>R : Authorized or 403
R->>CTRL : Invoke handler
CTRL->>DB : Read/Write
DB-->>CTRL : Result
CTRL-->>C : JSON response
```

**Diagram sources**
- [server.js:71-76](file://backend/server.js#L71-L76)
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [authController.js:12-124](file://backend/controllers/authController.js#L12-L124)

## Detailed Component Analysis

### Authentication Domain
Endpoints
- POST /api/auth/register
  - Access: Public
  - Description: Registers a new user with normalized email and hashed password.
  - Request body: name, email, password, role, phone, dateOfBirth, gender
  - Responses: 201 with token and user; 400 if user exists; 500 on error
  - Example request: [authController.js:17-51](file://backend/controllers/authController.js#L17-L51)
  - Example response: [authController.js:42-51](file://backend/controllers/authController.js#L42-L51)
- POST /api/auth/login
  - Access: Public
  - Description: Logs in existing user; validates credentials and issues JWT.
  - Request body: email, password
  - Responses: 200 with token and user; 400 if missing fields; 401 invalid credentials; 500 on error
  - Example request: [authController.js:62-104](file://backend/controllers/authController.js#L62-L104)
  - Example response: [authController.js:95-104](file://backend/controllers/authController.js#L95-L104)
- GET /api/auth/me
  - Access: Private
  - Description: Returns currently authenticated user.
  - Responses: 200 with user; 401 unauthorized; 500 on error
  - Example response: [authController.js:117-120](file://backend/controllers/authController.js#L117-L120)

Authentication and Authorization
- JWT-based flow: Bearer token in Authorization header; verified using JWT secret; user attached to req.user.
- Role enforcement: authorize('doctor'|'patient'|'admin') restricts access.
- Security: Helmet headers enabled; rate limiting configured; passwords hashed with bcrypt.

**Section sources**
- [authRoutes.js:8-10](file://backend/routes/authRoutes.js#L8-L10)
- [authController.js:12-124](file://backend/controllers/authController.js#L12-L124)
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [User.js:56-68](file://backend/models/User.js#L56-L68)

### Wearable Data Management
Endpoints
- POST /api/wearable/ingest
  - Access: Private (patient)
  - Description: Ingests wearable data from devices; emits real-time update via Socket.IO.
  - Request body: patientId, deviceId, deviceType, data (heartRate, steps, sleepDuration, bloodPressure, oxygenLevel, stressScore, skinTemp, caloriesBurned, activeMinutes, bloodSugar)
  - Responses: 201 on success; 400 if missing required fields; 500 on failure
  - Real-time: Emits wearable_update to connected clients.
  - Example request: [wearableController.js:11-42](file://backend/controllers/wearableController.js#L11-L42)
  - Example response: [wearableController.js:57-61](file://backend/controllers/wearableController.js#L57-L61)
- GET /api/wearable/latest/:patientId
  - Access: Private (patient or doctor)
  - Description: Retrieves the most recent synced wearable data within the last 24 hours.
  - Responses: 200 with selected fields; 403 not authorized; 404 no recent data; 500 on error
  - Example response: [wearableController.js:108-124](file://backend/controllers/wearableController.js#L108-L124)
- GET /api/wearable/history/:patientId
  - Access: Private (patient or doctor)
  - Query params: hours=24, limit=100
  - Description: Returns time-series wearable data for the given window.
  - Responses: 200 with count, hours, and array of records; 403 not authorized; 500 on error
  - Example response: [wearableController.js:163-176](file://backend/controllers/wearableController.js#L163-L176)
- PUT /api/wearable/:wearableId
  - Access: Private (doctor or patient)
  - Description: Updates wearable data for manual corrections.
  - Request body: data (partial fields)
  - Responses: 200 updated record; 404 not found; 500 on error
  - Example response: [wearableController.js:209-212](file://backend/controllers/wearableController.js#L209-L212)

Authorization Notes
- Patient can ingest own data; latest/history require self or doctor; update requires doctor or patient.

**Section sources**
- [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [wearableController.js:9-221](file://backend/controllers/wearableController.js#L9-L221)

### Health Records
Endpoints
- GET /api/health/records
  - Access: Private
  - Query param: patientId (optional; defaults to requester if patient)
  - Description: Lists health records for a patient.
  - Responses: 200 with count and data; 400 if patientId missing; 500 on error
  - Example response: [healthController.js:97-101](file://backend/controllers/healthController.js#L97-L101)
- POST /api/health/records
  - Access: Private (doctor or patient)
  - Description: Creates a health record; triggers AI analysis, audit logging, baseline update, and optional alert creation.
  - Request body: Fields from HealthRecord model; doctor/patient auto-assigned based on role
  - Responses: 201 with created record; 500 on error
  - Example request: [healthController.js:14-72](file://backend/controllers/healthController.js#L14-L72)
  - Example response: [healthController.js:66-72](file://backend/controllers/healthController.js#L66-L72)
- GET /api/health/records/:id
  - Access: Private
  - Description: Retrieves a single health record with populated doctor/patient.
  - Responses: 200 with record; 404 not found; 500 on error
  - Example response: [healthController.js:170-173](file://backend/controllers/healthController.js#L170-L173)
- PUT /api/health/records/:id
  - Access: Private (doctor)
  - Description: Updates a health record; recalculates baseline.
  - Responses: 200 with updated record; 404 not found; 500 on error
  - Example response: [healthController.js:207-210](file://backend/controllers/healthController.js#L207-L210)
- GET /api/health/analysis/longitudinal/:patientId
  - Access: Private (doctor or patient)
  - Query params: startDate, endDate
  - Description: Returns longitudinal vitals and AI analysis from ML service.
  - Responses: 200 with records and analysis; 500 on error
  - Example response: [healthController.js:140-146](file://backend/controllers/healthController.js#L140-L146)

Data Model Highlights
- HealthRecord includes vitals, lab results, wearable metrics, lifestyle, symptoms, diagnosis, medications, notes, attachments, risk score, and AI analysis.

**Section sources**
- [healthRoutes.js:14-26](file://backend/routes/healthRoutes.js#L14-L26)
- [healthController.js:14-214](file://backend/controllers/healthController.js#L14-L214)
- [HealthRecord.js:4-87](file://backend/models/HealthRecord.js#L4-L87)

### Alerts
Endpoints
- GET /api/alerts
  - Access: Private (doctor)
  - Description: Lists alerts for the logged-in doctor, sorted by creation time.
  - Responses: 200 with count and data; 500 on error
  - Example response: [alertController.js:14-18](file://backend/controllers/alertController.js#L14-L18)
- PUT /api/alerts/:id/read
  - Access: Private
  - Description: Marks an alert as read.
  - Responses: 200 with updated alert; 500 on error
  - Example response: [alertController.js:37-40](file://backend/controllers/alertController.js#L37-L40)

Alert Model
- Fields include patient, doctor, type (critical, warning, info), category, title, message, isRead, createdAt, and metadata.

**Section sources**
- [alertRoutes.js:7-8](file://backend/routes/alertRoutes.js#L7-L8)
- [alertController.js:8-44](file://backend/controllers/alertController.js#L8-L44)
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)

### Dashboard Functionality
Endpoints
- GET /api/dashboard/patient/:patientId
  - Access: Private (doctor)
  - Description: Builds a timeline combining vitals, risk scores, and alerts for a patient.
  - Responses: 200 with vitalsTimeline, riskTimeline, and alerts; 500 on error
  - Example response: [dashboardController.js:21-37](file://backend/controllers/dashboardController.js#L21-L37)

Doctor Domain (additional dashboard features)
- GET /api/doctor/patients
  - Access: Private (doctor)
  - Description: Aggregates latest health record per patient and patient details.
  - Responses: 200 with count and data; 500 on error
- GET /api/doctor/patients/:patientId/timeline
  - Access: Private (doctor)
  - Query params: startDate, endDate, limit, skip
  - Description: Paginated timeline for a doctor’s patient.
  - Responses: 200 with pagination metadata and data; 500 on error
- GET /api/doctor/patients/:patientId/summary
  - Access: Private (doctor)
  - Description: Patient summary including latest record, counts, and average vitals.
  - Responses: 200 with data; 404 not found; 500 on error
- POST /api/doctor/patients
  - Access: Private (doctor)
  - Description: Registers a new patient and creates a baseline health record.
  - Responses: 201 with patient and baseline record; 400 if email exists; 500 on error

**Section sources**
- [dashboardRoutes.js:7-12](file://backend/routes/dashboardRoutes.js#L7-L12)
- [dashboardController.js:9-41](file://backend/controllers/dashboardController.js#L9-L41)
- [doctorController.js:7-304](file://backend/controllers/doctorController.js#L7-L304)

## Dependency Analysis
Key dependencies and relationships:
- Routes depend on controllers and middleware.
- Controllers depend on models and external services (ML service for analysis).
- Middleware depends on JWT and User model.
- Real-time updates rely on Socket.IO attached to the Express app.

```mermaid
graph LR
AuthRoute["authRoutes.js"] --> AuthCtrl["authController.js"]
HealthRoute["healthRoutes.js"] --> HealthCtrl["healthController.js"]
AlertRoute["alertRoutes.js"] --> AlertCtrl["alertController.js"]
DashboardRoute["dashboardRoutes.js"] --> DashCtrl["dashboardController.js"]
DoctorRoute["doctorController.js"] --> HealthModel["HealthRecord.js"]
DoctorRoute --> UserModel["User.js"]
WearRoute["wearableRoutes.js"] --> WearCtrl["wearableController.js"]
WearCtrl --> WearModel["WearableData model"]
AuthCtrl --> UserModel
HealthCtrl --> HealthModel
AlertCtrl --> AlertModel["Alert.js"]
DashCtrl --> HealthModel
DashCtrl --> AlertModel
```

**Diagram sources**
- [authRoutes.js:1-12](file://backend/routes/authRoutes.js#L1-L12)
- [healthRoutes.js:1-28](file://backend/routes/healthRoutes.js#L1-L28)
- [alertRoutes.js:1-10](file://backend/routes/alertRoutes.js#L1-L10)
- [dashboardRoutes.js:1-14](file://backend/routes/dashboardRoutes.js#L1-L14)
- [doctorController.js:1-305](file://backend/controllers/doctorController.js#L1-L305)
- [wearableRoutes.js:1-25](file://backend/routes/wearableRoutes.js#L1-L25)

**Section sources**
- [server.js:71-76](file://backend/server.js#L71-L76)
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)

## Performance Considerations
- Pagination
  - GET /api/doctor/patients/:patientId/timeline supports limit and skip for efficient loading.
  - GET /api/wearable/history/:patientId supports hours and limit.
- Population and projections
  - Controllers use populate and selective field selection to reduce payload sizes.
- Background tasks
  - Baseline updates and ML analysis are non-blocking to avoid request timeouts.
- Caching
  - Redis connection is attempted at startup; failures continue without cache.

**Section sources**
- [doctorController.js:85-111](file://backend/controllers/doctorController.js#L85-L111)
- [wearableController.js:142-161](file://backend/controllers/wearableController.js#L142-L161)
- [server.js:98-109](file://backend/server.js#L98-L109)

## Troubleshooting Guide
Common errors and resolutions:
- 401 Unauthorized
  - Cause: Missing or invalid Bearer token.
  - Resolution: Re-authenticate and include a valid JWT in Authorization header.
  - Reference: [auth.js:12-28](file://backend/middleware/auth.js#L12-L28)
- 403 Forbidden
  - Cause: Insufficient role for endpoint.
  - Resolution: Ensure user role matches endpoint requirements.
  - Reference: [auth.js:33-38](file://backend/middleware/auth.js#L33-L38)
- 400 Bad Request
  - Causes: Missing required fields (e.g., register/login, wearable ingest).
  - Resolution: Provide all required fields as per endpoint schemas.
  - References: [authController.js:66-71](file://backend/controllers/authController.js#L66-L71), [wearableController.js:13-18](file://backend/controllers/wearableController.js#L13-L18)
- 404 Not Found
  - Causes: Health record or wearable record not found.
  - Resolution: Verify IDs and permissions.
  - References: [healthController.js:188-192](file://backend/controllers/healthController.js#L188-L192), [wearableController.js:202-206](file://backend/controllers/wearableController.js#L202-L206)
- 5xx Internal Server Error
  - Causes: Database or service failures.
  - Resolution: Retry after checking service logs and DB connectivity.
  - References: [healthController.js:70-72](file://backend/controllers/healthController.js#L70-L72), [wearableController.js:62-68](file://backend/controllers/wearableController.js#L62-L68)

**Section sources**
- [auth.js:12-38](file://backend/middleware/auth.js#L12-L38)
- [authController.js:66-104](file://backend/controllers/authController.js#L66-L104)
- [healthController.js:188-210](file://backend/controllers/healthController.js#L188-L210)
- [wearableController.js:13-68](file://backend/controllers/wearableController.js#L13-L68)

## Conclusion
The Cardio-Sentinel backend provides a robust, role-aware REST API for managing authentication, wearable data, health records, alerts, and dashboard insights. Security is enforced via JWT and middleware, while controllers encapsulate domain logic and integrate with MongoDB and external ML services. Pagination, population, and non-blocking operations support scalability and responsiveness.

## Appendices

### API Versioning Strategy
- Current implementation does not expose a versioned path (e.g., /api/v1/...). All endpoints are mounted directly under /api/.
- Backward compatibility considerations:
  - Introduce /api/v2/ and deprecate v1 endpoints gradually.
  - Maintain schema evolution with optional fields and default values.
  - Preserve existing behavior for v1 during deprecation period.

[No sources needed since this section provides general guidance]

### Security Measures and Input Sanitization
- Helmet security headers are enabled globally.
- Rate limiting: 100 requests per 10 minutes window.
- JWT-based authentication with protected routes and role checks.
- Password hashing with bcrypt; hidden password field in responses.
- Input validation occurs at the controller level (presence checks) and in Mongoose schemas (types, enums, regex).
- Recommendations:
  - Add input sanitization libraries (e.g., express-validator) for stricter validation.
  - Enforce HTTPS in production and secure cookie flags if using session tokens.
  - Implement request size limits and timeout configurations.

**Section sources**
- [server.js:57-65](file://backend/server.js#L57-L65)
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [User.js:56-68](file://backend/models/User.js#L56-L68)

### Client Integration Examples
Note: Replace placeholders with your actual host, port, and credentials.

- JavaScript (fetch)
  - Login
    - Method: POST
    - URL: https://your-host:port/api/auth/login
    - Headers: Content-Type: application/json
    - Body: { "email": "...", "password": "..." }
    - Response: { "success": true, "token": "...", "user": { ... } }
  - Get health records
    - Method: GET
    - URL: https://your-host:port/api/health/records?patientId=...
    - Headers: Authorization: Bearer YOUR_JWT
    - Response: { "success": true, "count": ..., "data": [...] }

- Python (requests)
  - Register
    - Method: POST
    - URL: https://your-host:port/api/auth/register
    - Headers: Content-Type: application/json
    - Body: {"name":"...","email":"...","password":"...","role":"patient","phone":"..."}
    - Response: { "success": true, "token": "...", "user": { ... } }

- cURL
  - Get alerts (doctor)
    - curl -X GET "https://your-host:port/api/alerts" -H "Authorization: Bearer YOUR_JWT"
    - Response: { "success": true, "count": ..., "data": [...] }

[No sources needed since this section provides general guidance]

### Rate Limiting and Search/Filter Capabilities
- Rate Limiting
  - 100 requests per 10 minutes per client IP.
  - Reference: [server.js:61-65](file://backend/server.js#L61-L65)
- Search and Filters
  - GET /api/health/records: requires patientId for non-doctors.
  - GET /api/health/analysis/longitudinal/:patientId: startDate, endDate.
  - GET /api/doctor/patients/:patientId/timeline: startDate, endDate, limit, skip.
  - GET /api/wearable/history/:patientId: hours, limit.
  - GET /api/wearable/latest/:patientId: implicit authorization by ownership/doctor role.

**Section sources**
- [healthController.js:82-90](file://backend/controllers/healthController.js#L82-L90)
- [healthController.js:114-124](file://backend/controllers/healthController.js#L114-L124)
- [doctorController.js:60-89](file://backend/controllers/doctorController.js#L60-L89)
- [wearableController.js:142-161](file://backend/controllers/wearableController.js#L142-L161)