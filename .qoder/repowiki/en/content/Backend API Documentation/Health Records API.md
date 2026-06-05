# Health Records API

<cite>
**Referenced Files in This Document**
- [healthRoutes.js](file://backend/routes/healthRoutes.js)
- [healthController.js](file://backend/controllers/healthController.js)
- [HealthRecord.js](file://backend/models/HealthRecord.js)
- [auth.js](file://backend/middleware/auth.js)
- [errorHandler.js](file://backend/middleware/errorHandler.js)
- [mlService.js](file://backend/services/mlService.js)
- [baselineService.js](file://backend/services/baselineService.js)
- [auditLogger.js](file://backend/utils/auditLogger.js)
- [User.js](file://backend/models/User.js)
- [server.js](file://backend/server.js)
- [alertService.js](file://backend/services/alertService.js)
- [Baseline.js](file://backend/models/Baseline.js)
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
9. [HIPAA Compliance and Security](#hipaa-compliance-and-security)
10. [Conclusion](#conclusion)

## Introduction
This document provides comprehensive API documentation for the health record management endpoints. It covers all endpoints for creating, retrieving, updating, and analyzing health records, including vital signs tracking, lab results management, lifestyle factor documentation, and symptom reporting. It also documents the health record data model, authorization and access controls, search and filtering capabilities, pagination patterns, and integration guidance with Electronic Health Record (EHR) systems. Error handling, conflict resolution, and validation rules are included, along with practical examples for real-world deployment.

## Project Structure
The health records API is implemented in the backend service using Express.js and Mongoose. The primary components are:
- Routes: Define HTTP endpoints for health records and analysis.
- Controllers: Implement business logic and orchestrate services.
- Models: Define the health record schema and related entities.
- Middleware: Enforce authentication and authorization.
- Services: Provide domain-specific logic (ML analysis, baselines, alerts).
- Utilities: Support auditing and logging.

```mermaid
graph TB
subgraph "API Layer"
R["healthRoutes.js"]
end
subgraph "Controllers"
C["healthController.js"]
end
subgraph "Services"
S1["mlService.js"]
S2["baselineService.js"]
S3["alertService.js"]
end
subgraph "Models"
M1["HealthRecord.js"]
M2["User.js"]
M3["Baseline.js"]
end
subgraph "Middleware"
MW1["auth.js"]
MW2["errorHandler.js"]
end
subgraph "Utilities"
U1["auditLogger.js"]
end
subgraph "App"
APP["server.js"]
end
R --> C
C --> S1
C --> S2
C --> S3
C --> M1
C --> M2
C --> M3
C --> U1
R --> MW1
APP --> R
APP --> MW2
```

**Diagram sources**
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [server.js:1-130](file://backend/server.js#L1-L130)

**Section sources**
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [server.js:1-130](file://backend/server.js#L1-L130)

## Core Components
- Health Records Endpoint: Manages CRUD operations for health records with role-based access control.
- Longitudinal Analysis Endpoint: Aggregates historical records and runs AI analysis for trend detection.
- Authorization Middleware: Validates JWT tokens and enforces role-based permissions.
- Validation and Error Handling: Centralized error handling for validation, duplicates, and cast errors.
- AI Risk Engine: Computes risk scores and recommendations from vital signs, labs, lifestyle, and wearable metrics.
- Baseline Service: Maintains patient baselines derived from recent health records.
- Audit Logging: Captures user actions for compliance and traceability.
- Alerts: Creates doctor-facing alerts when risk thresholds are exceeded.

**Section sources**
- [healthRoutes.js:14-26](file://backend/routes/healthRoutes.js#L14-L26)
- [healthController.js:14-214](file://backend/controllers/healthController.js#L14-L214)
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [auditLogger.js:7-46](file://backend/utils/auditLogger.js#L7-L46)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)

## Architecture Overview
The health records API follows a layered architecture:
- HTTP Layer: Routes define endpoints.
- Control Layer: Controllers handle requests, enforce authorization, and orchestrate services.
- Domain Layer: Services encapsulate AI analysis, baseline computation, and alert generation.
- Persistence Layer: Mongoose models define schemas and pre-save hooks.
- Utility Layer: Audit logging and centralized error handling.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Router as "healthRoutes.js"
participant Ctrl as "healthController.js"
participant ML as "mlService.js"
participant Base as "baselineService.js"
participant Alert as "alertService.js"
participant Model as "HealthRecord.js"
participant User as "User.js"
participant Audit as "auditLogger.js"
Client->>Router : "POST /api/health/records"
Router->>Ctrl : "createHealthRecord()"
Ctrl->>Ctrl : "Assign patient/doctor"
Ctrl->>Model : "Create HealthRecord"
Model-->>Ctrl : "Saved record"
Ctrl->>ML : "analyzeHealthRecord()"
ML-->>Ctrl : "riskScore, riskLevel, recommendations"
Ctrl->>Model : "Update aiAnalysis, riskScore"
Ctrl->>Base : "updateBaseline(patient)"
Base-->>Ctrl : "Baseline updated"
Ctrl->>Audit : "logAudit(CREATE_HEALTH_RECORD)"
Audit-->>Ctrl : "Logged"
alt "riskScore >= 60"
Ctrl->>Alert : "evaluateAndCreateAlert()"
Alert-->>Ctrl : "Alert created"
end
Ctrl-->>Client : "201 Created with record"
```

**Diagram sources**
- [healthRoutes.js:14-16](file://backend/routes/healthRoutes.js#L14-L16)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)
- [HealthRecord.js:4-96](file://backend/models/HealthRecord.js#L4-L96)
- [auditLogger.js:7-46](file://backend/utils/auditLogger.js#L7-L46)

## Detailed Component Analysis

### Health Records Endpoints
- Base URL: /api/health
- Authentication: All endpoints protected by JWT via middleware.
- Authorization roles:
  - Patient: Can create and read own records.
  - Doctor: Can create/update/delete and read records; updates trigger baseline recalculations.
  - Admin: Not enforced by current routes; reserved for future use.

Endpoints:
- GET /records
  - Purpose: Retrieve all health records for a patient.
  - Query parameters:
    - patientId (optional): Required when called by non-patient users.
  - Response: Array of records sorted by recordDate descending, with populated doctor and patient references.
  - Access control: Private; patients can only fetch their own records unless provided with explicit patientId.

- POST /records
  - Purpose: Create a new health record.
  - Request body: Health record payload (see schema below).
  - Behavior:
    - Assigns patient from JWT if not provided.
    - Assigns doctor from JWT if creator has doctor role.
    - Triggers AI analysis and updates riskScore and aiAnalysis.
    - Writes audit log.
    - Updates patient baseline asynchronously.
    - Creates alerts when riskScore >= 60.
  - Response: 201 Created with the saved record.

- GET /records/:id
  - Purpose: Retrieve a single health record by ID.
  - Response: Record with populated doctor and patient references.
  - Access control: Private; ensures record exists.

- PUT /records/:id
  - Purpose: Update an existing health record.
  - Request body: Partial update fields.
  - Behavior:
    - Validates existence.
    - Runs validators on update.
    - Recomputes baseline for the patient.
  - Response: 200 OK with updated record.
  - Access control: Private; only doctors can update.

- GET /analysis/longitudinal/:patientId
  - Purpose: Longitudinal analysis over a date range.
  - Query parameters:
    - startDate (optional)
    - endDate (optional)
  - Behavior:
    - Filters records by patientId and optional date range.
    - Sorts chronologically and selects relevant fields.
    - Calls ML service for longitudinal analysis.
  - Response: 200 OK with records and analysis results.

Authorization and Access Control:
- protect middleware validates JWT and attaches user to request.
- authorize middleware restricts routes to allowed roles.

Validation Rules:
- Mongoose validation errors are normalized and returned as 400.
- Duplicate key errors return 400 with a duplicate field message.
- Cast errors (invalid ObjectId) return 404.

Error Responses:
- 400: Validation or duplicate key errors.
- 401: Unauthorized (missing/invalid token).
- 403: Forbidden (role mismatch).
- 404: Resource not found.
- 500: Internal server error.

**Section sources**
- [healthRoutes.js:14-26](file://backend/routes/healthRoutes.js#L14-L26)
- [healthController.js:80-105](file://backend/controllers/healthController.js#L80-L105)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [healthController.js:157-177](file://backend/controllers/healthController.js#L157-L177)
- [healthController.js:184-214](file://backend/controllers/healthController.js#L184-L214)
- [healthController.js:112-149](file://backend/controllers/healthController.js#L112-L149)
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)

### Health Record Data Model
The HealthRecord schema captures comprehensive health data:

Fields:
- patient: ObjectId referencing User (required)
- doctor: ObjectId referencing User (optional)
- recordDate: Date (default: now)
- vitals:
  - bloodPressure: systolic (Number), diastolic (Number)
  - heartRate (Number)
  - temperature (Number)
  - weight (Number)
  - height (Number)
  - bmi (Number, computed automatically)
  - oxygenSaturation (Number)
- labResults:
  - bloodSugar (Number)
  - hba1c (Number)
  - cholesterol: total (Number), ldl (Number), hdl (Number), triglycerides (Number)
  - hemoglobin (Number)
- wearable:
  - steps (Number)
  - sleepHours (Number)
  - stressScore (Number)
  - aqi (Number)
  - ambientTemp (Number)
  - humidity (Number)
  - altitude (Number)
- lifestyle:
  - smokingStatus: enum ['never', 'former', 'current'] (default: 'never')
  - diabetesStatus: enum ['no', 'pre', 'yes'] (default: 'no')
  - familyHistory: Boolean (default: false)
  - activityLevel: enum ['sedentary', 'light', 'moderate', 'very'] (default: 'light')
- symptoms: Array of String
- diagnosis: String
- medications: Array of objects with name, dosage, frequency, startDate, endDate
- notes: String
- attachments: Array of objects with filename, fileUrl, fileType, uploadDate
- riskScore: Number (min: 0, max: 100)
- aiAnalysis: Object with riskLevel, riskScore, trendDetected, riskFactors, recommendations, confidence

Pre-save Hook:
- Calculates BMI from weight and height when both are present.

Populated References:
- doctor: name, email, phone
- patient: name, email

**Section sources**
- [HealthRecord.js:4-96](file://backend/models/HealthRecord.js#L4-L96)

### AI Risk Engine
The ML service computes a composite cardiovascular risk score and generates recommendations aligned with WHO/ACC-AHA/Framingham guidelines. Inputs include:
- vitals: blood pressure, heart rate, oxygen saturation, BMI
- labResults: cholesterol profile, blood sugar, HbA1c, hemoglobin
- lifestyle: smoking status, diabetes status, family history, activity level
- wearable: steps, sleep, stress, air quality, altitude, ambient temperature

Outputs:
- riskScore: Integer 0–100
- riskLevel: categorical classification
- trendDetected: textual trend summary
- riskFactors: list of identified risk factors
- recommendations: actionable suggestions
- confidence: derived from available data points

Behavior:
- Applies domain-specific scoring rules with maximum contribution caps per factor.
- Caps final riskScore at 0–100 and classifies risk level accordingly.
- Generates trendDetected based on critical observations.

**Section sources**
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)

### Baseline Service
Maintains patient baselines for selected vital signs using recent records:
- Inputs: patientId
- Logic:
  - Retrieves up to 20 earliest records ordered by recordDate.
  - Computes mean and standard deviation for heartRate, systolic, diastolic, and oxygenSaturation when sufficient samples exist.
  - Upserts baseline record with sampleCount and lastUpdated timestamp.

**Section sources**
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [Baseline.js:3-36](file://backend/models/Baseline.js#L3-L36)

### Audit Logging
Captures user actions for compliance and traceability:
- Logs include timestamp, userId, action, resourceType, resourceId, IP address, user agent, and metadata.
- In development, logs are printed to console; production storage is configurable.

**Section sources**
- [auditLogger.js:7-46](file://backend/utils/auditLogger.js#L7-L46)

### Alerts
Automatically creates doctor-facing alerts when risk thresholds are met:
- Severity tiers based on riskScore thresholds.
- Metadata includes health record ID, risk score, and action requirement flag.

**Section sources**
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)

### Authorization and Error Handling
- protect middleware:
  - Extracts Bearer token from Authorization header.
  - Verifies JWT and attaches user to request.
  - Returns 401 if missing or invalid.
- authorize middleware:
  - Restricts access to specified roles.
  - Returns 403 if role mismatch.
- errorHandler middleware:
  - Normalizes Mongoose CastError to 404.
  - Normalizes duplicate key errors to 400.
  - Normalizes validation errors to 400 with messages.
  - Defaults to 500 for unhandled errors.

**Section sources**
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)

## Dependency Analysis
Key dependencies and interactions:
- Routes depend on controllers.
- Controllers depend on models, services, and utilities.
- Services depend on models and external ML service for longitudinal analysis.
- Middleware integrates with models for user verification.
- Audit logging is invoked from controllers.

```mermaid
graph LR
Routes["healthRoutes.js"] --> Controller["healthController.js"]
Controller --> Models["HealthRecord.js"]
Controller --> UserM["User.js"]
Controller --> BaselineM["Baseline.js"]
Controller --> ML["mlService.js"]
Controller --> BaseSvc["baselineService.js"]
Controller --> AlertSvc["alertService.js"]
Controller --> Audit["auditLogger.js"]
AuthMW["auth.js"] --> Controller
ErrMW["errorHandler.js"] --> Controller
```

**Diagram sources**
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)

**Section sources**
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)

## Performance Considerations
- Sorting and Population:
  - Retrieving records sorts by recordDate descending and populates references; ensure indexes exist on patient and recordDate for optimal performance.
- Baseline Computation:
  - BaselineService retrieves up to 20 records and computes statistics; keep recent record volume reasonable to avoid heavy computations.
- AI Analysis:
  - Longitudinal analysis calls an external ML service; configure timeouts and retries appropriately.
- Caching:
  - Consider caching frequent queries (e.g., latest records) using Redis for improved latency.
- Pagination:
  - For large datasets, implement limit/skip or cursor-based pagination to reduce payload sizes.
- Concurrency:
  - Asynchronous baseline updates prevent blocking; ensure background workers handle heavy computations.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Unauthorized Access:
  - Symptom: 401 responses when token is missing or invalid.
  - Resolution: Verify Authorization header format and token validity.
- Role-Based Access Denied:
  - Symptom: 403 responses when attempting to update records as a patient.
  - Resolution: Ensure caller has doctor role or use appropriate endpoint.
- Validation Failures:
  - Symptom: 400 responses with validation messages.
  - Resolution: Review request payload against HealthRecord schema; ensure required fields are present.
- Resource Not Found:
  - Symptom: 404 responses for missing records or invalid ObjectId.
  - Resolution: Confirm record IDs and patient ownership.
- Duplicate Field Errors:
  - Symptom: 400 responses indicating duplicate entries.
  - Resolution: Remove or correct conflicting fields.
- Server Errors:
  - Symptom: 500 responses.
  - Resolution: Check server logs and ensure database connectivity.

**Section sources**
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- [errorHandler.js:8-29](file://backend/middleware/errorHandler.js#L8-L29)

## HIPAA Compliance and Security
Recommended practices for maintaining HIPAA compliance:
- Transport Security:
  - Enforce HTTPS/TLS for all endpoints.
  - Use strong TLS configurations and certificate management.
- Access Control:
  - Strictly enforce JWT-based authentication and role-based authorization.
  - Limit data exposure by returning only necessary fields in responses.
- Data Minimization:
  - Avoid storing unnecessary identifiers; mask PHI where feasible.
- Audit Logging:
  - Maintain comprehensive audit logs for all access and modifications (as implemented).
- Data Retention and Deletion:
  - Implement policies for data retention and secure deletion upon request.
- Secure Development:
  - Sanitize inputs, escape outputs, and apply least privilege principles.
- Network Security:
  - Apply firewalls, network segmentation, and rate limiting to mitigate abuse.
- Integrity and Availability:
  - Use backups, redundancy, and disaster recovery plans.

[No sources needed since this section provides general guidance]

## Conclusion
The health records API provides a robust foundation for managing comprehensive health data with built-in AI-driven risk analysis, baseline tracking, and alerting. Its modular design supports secure, scalable operations with clear authorization boundaries and centralized error handling. By following the documented endpoints, schemas, and best practices, developers can integrate the system with EHR platforms while maintaining strict security and compliance standards.