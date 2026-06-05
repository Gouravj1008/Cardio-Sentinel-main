# Data Correction Endpoint

<cite>
**Referenced Files in This Document**
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [wearableController.js](file://backend/controllers/wearableController.js)
- [WearableData.js](file://backend/models/WearableData.js)
- [auth.js](file://backend/middleware/auth.js)
- [auditLogger.js](file://backend/utils/auditLogger.js)
- [User.js](file://backend/models/User.js)
- [server.js](file://backend/server.js)
- [errorHandler.js](file://backend/middleware/errorHandler.js)
- [Alert.js](file://backend/models/Alert.js)
- [requirements.md](file://requirements.md)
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
This document provides comprehensive API documentation for the data correction endpoint that updates wearable sensor readings. It covers the endpoint specification, parameter requirements, authorized users, request/response schemas, validation rules, audit logging, and operational workflows. It also includes practical correction scenarios, revision tracking considerations, notifications, and security/compliance guidance derived from the repository implementation.

## Project Structure
The data correction endpoint is part of the wearable module and integrates with routing, controllers, models, authentication, and audit utilities.

```mermaid
graph TB
Client["Client Application"] --> Router["Route: PUT /api/wearable/:wearableId"]
Router --> Middleware["Auth Middleware<br/>protect + authorize"]
Middleware --> Controller["Controller: updateWearableData"]
Controller --> Model["Model: WearableData"]
Controller --> Audit["Audit Logger"]
Controller --> IO["Socket.IO (real-time)"]
```

**Diagram sources**
- [wearableRoutes.js:22-23](file://backend/routes/wearableRoutes.js#L22-L23)
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [wearableController.js:274-304](file://backend/controllers/wearableController.js#L274-L304)
- [WearableData.js:4-48](file://backend/models/WearableData.js#L4-L48)
- [auditLogger.js:7-47](file://backend/utils/auditLogger.js#L7-L47)
- [server.js:20-36](file://backend/server.js#L20-L36)

**Section sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [server.js:58-64](file://backend/server.js#L58-L64)

## Core Components
- Route: Defines the endpoint and applies authentication/authorization guards.
- Controller: Handles the update operation, validates inputs, and returns responses.
- Model: Defines the wearable data schema and indexed fields.
- Auth Middleware: Enforces JWT-based protection and role-based authorization.
- Audit Logger: Provides structured audit logging for user actions.
- Alert Model: Supports alerting workflows triggered by risk assessments.

**Section sources**
- [wearableRoutes.js:22-23](file://backend/routes/wearableRoutes.js#L22-L23)
- [wearableController.js:274-304](file://backend/controllers/wearableController.js#L274-L304)
- [WearableData.js:4-48](file://backend/models/WearableData.js#L4-L48)
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [auditLogger.js:7-47](file://backend/utils/auditLogger.js#L7-L47)
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)

## Architecture Overview
The data correction flow involves client authentication, authorization checks, controller update logic, and optional real-time notifications.

```mermaid
sequenceDiagram
participant C as "Client"
participant R as "Route : PUT /api/wearable/ : wearableId"
participant A as "Auth Middleware"
participant Ctrl as "Controller : updateWearableData"
participant M as "Model : WearableData"
participant L as "Audit Logger"
C->>R : "PUT /api/wearable/{wearableId}"
R->>A : "protect + authorize('doctor','patient')"
A-->>R : "Authorized user"
R->>Ctrl : "Invoke updateWearableData(params, body)"
Ctrl->>M : "FindByIdAndUpdate(data)"
M-->>Ctrl : "Updated document"
Ctrl->>L : "logAudit(action='UPDATE_WEARABLE_DATA')"
Ctrl-->>C : "200 OK with updated wearable data"
```

**Diagram sources**
- [wearableRoutes.js:22-23](file://backend/routes/wearableRoutes.js#L22-L23)
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [wearableController.js:274-304](file://backend/controllers/wearableController.js#L274-L304)
- [WearableData.js:4-48](file://backend/models/WearableData.js#L4-L48)
- [auditLogger.js:7-47](file://backend/utils/auditLogger.js#L7-L47)

## Detailed Component Analysis

### Endpoint Definition
- Method: PUT
- Path: /api/wearable/:wearableId
- Description: Updates wearable sensor readings for a given record ID.

Authorization:
- Requires JWT bearer token.
- Authorized roles: doctor, patient.

Response:
- On success: 200 OK with the updated wearable record.
- On failure: 404 Not Found if the record does not exist; 500 Internal Server Error for other failures.

**Section sources**
- [wearableRoutes.js:22-23](file://backend/routes/wearableRoutes.js#L22-L23)
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [wearableController.js:274-304](file://backend/controllers/wearableController.js#L274-L304)

### Request Schema
- Path parameter:
  - wearableId: ObjectId (required). Identifies the wearable record to update.
- Request body:
  - data: Object (required). Contains the corrected sensor readings to persist.
    - Fields supported by the underlying schema include:
      - heartRate: Number
      - steps: Number
      - caloriesBurned: Number
      - sleepDuration: Number
      - activeMinutes: Number
      - bloodPressure: Object with systolic and diastolic Numbers
      - bloodSugar: Number
      - oxygenLevel: Number
      - stressScore: Number
      - skinTemp: Number

Notes:
- The controller performs an update operation with validators enabled.
- Only the fields present in the request body will be modified.

**Section sources**
- [wearableController.js:274-295](file://backend/controllers/wearableController.js#L274-L295)
- [WearableData.js:19-33](file://backend/models/WearableData.js#L19-L33)

### Validation Rules
- Authorization:
  - JWT required; missing or invalid token yields 401 Unauthorized.
  - Role must be doctor or patient; otherwise 403 Forbidden.
- Existence:
  - If the wearable record does not exist, returns 404 Not Found.
- Data:
  - Uses Mongoose validators when updating; validation errors return 400 Bad Request.
- Error handling:
  - Centralized error handler converts CastError, ValidationError, and duplicate key errors to appropriate HTTP responses.

**Section sources**
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [wearableController.js:274-304](file://backend/controllers/wearableController.js#L274-L304)
- [errorHandler.js:8-24](file://backend/middleware/errorHandler.js#L8-L24)

### Response Schema
- Success (200 OK):
  - success: Boolean (true)
  - data: The updated WearableData document with the corrected fields.
- Error responses:
  - 401 Unauthorized: Missing or invalid token.
  - 403 Forbidden: Insufficient permissions.
  - 404 Not Found: wearableId not found.
  - 400 Bad Request: Validation errors or malformed request.
  - 500 Internal Server Error: Unexpected server error.

**Section sources**
- [wearableController.js:274-304](file://backend/controllers/wearableController.js#L274-L304)
- [errorHandler.js:8-24](file://backend/middleware/errorHandler.js#L8-L24)

### Audit Trail and Notifications
- Audit logging:
  - The controller does not currently call the audit logger for this endpoint.
  - The audit utility supports logging user actions with metadata and can be integrated.
- Real-time notifications:
  - The wearable ingestion pipeline emits Socket.IO events for live updates.
  - The correction endpoint does not emit these events; real-time updates are not triggered by manual corrections.

Recommendations:
- Integrate audit logging for the correction endpoint to capture who corrected what and when.
- Optionally emit a wearable update event if real-time synchronization is desired.

**Section sources**
- [auditLogger.js:7-47](file://backend/utils/auditLogger.js#L7-L47)
- [wearableController.js:274-304](file://backend/controllers/wearableController.js#L274-L304)
- [server.js:20-36](file://backend/server.js#L20-L36)

### Revision History and Change Tracking
- Current implementation:
  - The WearableData model stores a single data object and a creation/update timestamp.
  - No explicit revision history or change tracking is implemented for this endpoint.
- Recommended enhancements:
  - Maintain a revisions array with timestamps and diffs.
  - Store previous values alongside new values for transparency.
  - Add a changeReason field for auditability.

[No sources needed since this section proposes enhancements not present in the current code]

### Approval Workflows
- Current implementation:
  - No built-in approval workflow exists for corrections.
- Recommended workflow:
  - Require manager/doctor approval for corrections.
  - Store approval status and approver metadata.
  - Notify stakeholders upon approval or rejection.

[No sources needed since this section proposes enhancements not present in the current code]

### Conflict Resolution
- Current behavior:
  - Last-write-wins update semantics via FindByIdAndUpdate.
- Recommendations:
  - Implement optimistic concurrency control (e.g., version field).
  - Support conditional updates with If-Match headers.
  - Return conflict errors when concurrent modifications occur.

[No sources needed since this section proposes enhancements not present in the current code]

### Common Correction Scenarios
- Manual ECG annotations:
  - If ECG-derived metrics are stored in the wearable data, corrections can update heartRate, stressScore, or related fields.
- Device calibration adjustments:
  - Corrected values for heartRate, oxygenLevel, or bloodPressure can be applied.
- Data entry errors:
  - Fix typos in steps, caloriesBurned, or sleepDuration.

[No sources needed since this section provides conceptual guidance]

## Dependency Analysis
The endpoint depends on routing, authentication, controller logic, and the data model.

```mermaid
graph LR
Routes["wearableRoutes.js"] --> Controller["wearableController.js"]
Controller --> Model["WearableData.js"]
Controller --> Auth["auth.js"]
Controller --> Audit["auditLogger.js"]
Server["server.js"] --> Routes
ErrorHandler["errorHandler.js"] --> Server
```

**Diagram sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-305](file://backend/controllers/wearableController.js#L1-L305)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [server.js:1-118](file://backend/server.js#L1-L118)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)

**Section sources**
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:1-305](file://backend/controllers/wearableController.js#L1-L305)
- [WearableData.js:1-49](file://backend/models/WearableData.js#L1-L49)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [server.js:1-118](file://backend/server.js#L1-L118)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)

## Performance Considerations
- The update operation is a direct model update with validators enabled.
- No additional indexing is required for this endpoint beyond the existing model schema.
- Consider adding targeted indexes if querying by patient or timestamps becomes frequent.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- 401 Unauthorized:
  - Verify the Authorization header contains a valid Bearer token.
- 403 Forbidden:
  - Confirm the user role is doctor or patient.
- 404 Not Found:
  - Ensure the wearableId exists and is accessible to the requesting user.
- 400 Bad Request:
  - Check that the request body includes a valid data object with supported fields.
- 500 Internal Server Error:
  - Review server logs for stack traces and underlying causes.

**Section sources**
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [wearableController.js:274-304](file://backend/controllers/wearableController.js#L274-L304)
- [errorHandler.js:8-24](file://backend/middleware/errorHandler.js#L8-L24)

## Conclusion
The data correction endpoint provides a straightforward mechanism to update wearable sensor readings for authorized users. While it currently lacks built-in audit logging, approval workflows, and revision tracking, these can be incrementally added to meet stricter compliance and operational requirements. Integrating audit logging and optional real-time notifications would improve traceability and user experience.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Endpoint Reference
- Method: PUT
- Path: /api/wearable/:wearableId
- Auth: Required (Bearer token)
- Roles: doctor, patient
- Request body:
  - data: Object containing corrected sensor readings
- Responses:
  - 200 OK: Updated wearable record
  - 401 Unauthorized: Missing/invalid token
  - 403 Forbidden: Insufficient permissions
  - 404 Not Found: wearableId not found
  - 400 Bad Request: Validation errors
  - 500 Internal Server Error: Unexpected error

**Section sources**
- [wearableRoutes.js:22-23](file://backend/routes/wearableRoutes.js#L22-L23)
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [wearableController.js:274-304](file://backend/controllers/wearableController.js#L274-L304)
- [WearableData.js:19-33](file://backend/models/WearableData.js#L19-L33)

### Security and Compliance Considerations
- Authentication and Authorization:
  - JWT-based protection and role-based access control are enforced.
- Data Integrity:
  - Consider adding audit logging and change tracking for regulatory compliance.
- Regulatory Alignment:
  - Requirements document outlines compliance expectations for audit logging and data handling.

**Section sources**
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [requirements.md:127-132](file://requirements.md#L127-L132)
- [auditLogger.js:7-47](file://backend/utils/auditLogger.js#L7-L47)