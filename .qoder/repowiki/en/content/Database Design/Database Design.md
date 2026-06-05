# Database Design

<cite>
**Referenced Files in This Document**
- [User.js](file://backend/models/User.js)
- [HealthRecord.js](file://backend/models/HealthRecord.js)
- [WearableData.js](file://backend/models/WearableData.js)
- [Alert.js](file://backend/models/Alert.js)
- [Baseline.js](file://backend/models/Baseline.js)
- [database.js](file://backend/config/database.js)
- [server.js](file://backend/server.js)
- [healthController.js](file://backend/controllers/healthController.js)
- [wearableController.js](file://backend/controllers/wearableController.js)
- [alertController.js](file://backend/controllers/alertController.js)
- [baselineService.js](file://backend/services/baselineService.js)
- [alertService.js](file://backend/services/alertService.js)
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
This document provides comprehensive data model documentation for the MongoDB database design supporting cardiovascular health monitoring. It covers entity relationship schemas for User, HealthRecord, WearableData, Alert, and Baseline models, including field definitions, data types, validation rules, and business constraints. It also documents indexing strategies, query optimization patterns, performance considerations for healthcare workloads, data access patterns, aggregation pipelines, analytical queries, data lifecycle management, security measures, and migration procedures.

## Project Structure
The database design is implemented using Mongoose ODM models under the backend/models directory. Controllers orchestrate data access and integrate with services for analytics and alerting. The server initializes the database connection and exposes REST endpoints.

```mermaid
graph TB
subgraph "Backend"
CFG["database.js<br/>MongoDB connection"]
SRV["server.js<br/>Express server + Socket.IO"]
CTRL_H["healthController.js"]
CTRL_W["wearableController.js"]
CTRL_A["alertController.js"]
SVC_B["baselineService.js"]
SVC_AL["alertService.js"]
MODEL_U["User.js"]
MODEL_HR["HealthRecord.js"]
MODEL_WD["WearableData.js"]
MODEL_AL["Alert.js"]
MODEL_BL["Baseline.js"]
end
SRV --> CFG
SRV --> CTRL_H
SRV --> CTRL_W
SRV --> CTRL_A
CTRL_H --> SVC_AL
CTRL_H --> SVC_B
CTRL_H --> MODEL_HR
CTRL_W --> MODEL_WD
CTRL_A --> MODEL_AL
SVC_B --> MODEL_HR
SVC_B --> MODEL_BL
SVC_AL --> MODEL_AL
MODEL_HR --> MODEL_U
MODEL_WD --> MODEL_U
MODEL_AL --> MODEL_U
MODEL_BL --> MODEL_U
```

**Diagram sources**
- [database.js:1-20](file://backend/config/database.js#L1-L20)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [alertController.js:1-45](file://backend/controllers/alertController.js#L1-L45)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)

**Section sources**
- [server.js:92-114](file://backend/server.js#L92-L114)
- [database.js:4-17](file://backend/config/database.js#L4-L17)

## Core Components
This section defines each collection’s schema, fields, types, validation rules, and constraints.

- User
  - Purpose: Stores patient, doctor, and admin profiles.
  - Key fields and constraints:
    - name: String, required.
    - email: String, required, unique, lowercase, validated format.
    - password: String, required, hashed before save, hidden from queries.
    - role: Enum [patient, doctor, admin], default patient.
    - phone: String, required.
    - dateOfBirth: Date.
    - gender: Enum [male, female, other].
    - bloodGroup: String.
    - address: Embedded object with street, city, state, pincode.
    - profileImage: String.
    - isActive: Boolean, default true.
    - createdAt: Date, default now.
  - Validation and behavior:
    - Pre-save hashing of password.
    - Password comparison method exposed.

- HealthRecord
  - Purpose: Captures clinical observations, labs, wearables, lifestyle, symptoms, diagnosis, medications, notes, attachments, and AI analysis.
  - Key fields and constraints:
    - patient: ObjectId referencing User, required.
    - doctor: ObjectId referencing User.
    - recordDate: Date, default now.
    - vitals: Embedded object with systolic, diastolic, heartRate, temperature, weight, height, bmi, oxygenSaturation.
    - labResults: Embedded object with bloodSugar, hba1c, cholesterol (total, ldl, hdl, triglycerides), hemoglobin.
    - wearable: Embedded object with steps, sleepHours, stressScore, aqi, ambientTemp, humidity, altitude.
    - lifestyle: Embedded object with smokingStatus, diabetesStatus, familyHistory, activityLevel.
    - symptoms: Array of strings.
    - diagnosis: String.
    - medications: Array of embedded objects (name, dosage, frequency, startDate, endDate).
    - notes: String.
    - attachments: Array of embedded objects (filename, fileUrl, fileType, uploadDate).
    - riskScore: Number, min 0, max 100.
    - aiAnalysis: Embedded object with riskLevel, riskScore, trendDetected, riskFactors, recommendations, confidence.
  - Business rules:
    - BMI computed pre-save from weight and height.
    - Timestamps enabled.

- WearableData
  - Purpose: Time-series ingestion of biometric readings from devices.
  - Key fields and constraints:
    - patient: ObjectId referencing User, required.
    - deviceId: String.
    - deviceType: Enum [smartwatch, fitness-tracker, bp-monitor, glucometer].
    - timestamp: Date, default now.
    - data: Embedded object with heartRate, steps, caloriesBurned, sleepDuration, activeMinutes, bloodPressure (systolic, diastolic), bloodSugar, oxygenLevel.
    - synced: Boolean, default false.
  - Optimization:
    - Timeseries configuration with timeField timestamp, metaField patient, granularity minutes.

- Alert
  - Purpose: Doctor-facing notifications for critical, warning, or informational health events.
  - Key fields and constraints:
    - patient: ObjectId referencing User, required.
    - doctor: ObjectId referencing User.
    - type: Enum [critical, warning, info], default info.
    - category: Enum [vitals, medication, appointment, risk-detection].
    - title: String, required.
    - message: String, required.
    - isRead: Boolean, default false.
    - createdAt: Date, default now.
    - metadata: Embedded object with healthRecordId, riskScore, actionRequired.

- Baseline
  - Purpose: Stores population-derived or patient-specific baseline vitals statistics.
  - Key fields and constraints:
    - patient: ObjectId referencing User, required, unique.
    - vitals: Embedded object with heartRate (mean, std), systolic (mean, std), diastolic (mean, std), oxygenSaturation (mean, std).
    - sampleCount: Number, default 0.
    - lastUpdated: Date, default now.

**Section sources**
- [User.js:5-70](file://backend/models/User.js#L5-L70)
- [HealthRecord.js:4-98](file://backend/models/HealthRecord.js#L4-L98)
- [WearableData.js:4-46](file://backend/models/WearableData.js#L4-L46)
- [Alert.js:4-46](file://backend/models/Alert.js#L4-L46)
- [Baseline.js:3-38](file://backend/models/Baseline.js#L3-L38)

## Architecture Overview
The system integrates controllers, services, and models to support real-time and historical health monitoring. Controllers handle requests, services encapsulate analytics and alerting logic, and models define schemas and validations. The server initializes the database connection and exposes REST endpoints.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Server as "server.js"
participant HC as "healthController.js"
participant HR as "HealthRecord.js"
participant BL as "Baseline.js"
participant AL as "Alert.js"
Client->>Server : "POST /api/health/records"
Server->>HC : "createHealthRecord()"
HC->>HR : "create(record)"
HR-->>HC : "saved record"
HC->>HC : "analyzeHealthRecord()"
HC->>HR : "update aiAnalysis + riskScore"
HC->>BL : "updateBaseline(patient)"
alt "riskScore >= 60"
HC->>AL : "evaluateAndCreateAlert()"
end
HC-->>Client : "201 Created"
```

**Diagram sources**
- [server.js:70-77](file://backend/server.js#L70-L77)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [HealthRecord.js:89-96](file://backend/models/HealthRecord.js#L89-L96)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)

## Detailed Component Analysis

### Entity Relationship Schema and Normalization
The schema uses embedded and referenced designs:
- Embedded: vitals, labResults, wearable, lifestyle, aiAnalysis within HealthRecord.
- Referenced: patient, doctor fields as ObjectId references to User.
- Dedicated collections for Alerts and Baseline with references to User.

```mermaid
erDiagram
USER {
ObjectId _id PK
string name
string email UK
string role
boolean isActive
}
HEALTH_RECORD {
ObjectId _id PK
ObjectId patient FK
ObjectId doctor FK
date recordDate
number riskScore
}
ALERT {
ObjectId _id PK
ObjectId patient FK
ObjectId doctor FK
enum type
enum category
boolean isRead
date createdAt
}
BASELINE {
ObjectId _id PK
ObjectId patient FK UK
number sampleCount
date lastUpdated
}
WEARABLE_DATA {
ObjectId _id PK
ObjectId patient FK
date timestamp
}
USER ||--o{ HEALTH_RECORD : "references"
USER ||--o{ ALERT : "references"
USER ||--o{ BASELINE : "references"
USER ||--o{ WEARABLE_DATA : "references"
```

**Diagram sources**
- [User.js:5-54](file://backend/models/User.js#L5-L54)
- [HealthRecord.js:5-87](file://backend/models/HealthRecord.js#L5-L87)
- [Alert.js:5-44](file://backend/models/Alert.js#L5-L44)
- [Baseline.js:4-36](file://backend/models/Baseline.js#L4-L36)
- [WearableData.js:5-44](file://backend/models/WearableData.js#L5-L44)

### Indexing Strategies and Query Optimization
Recommended indexes derived from usage patterns and design documentation:
- Users: unique email, role.
- HealthRecords: patient ascending, recordDate descending, compound patient+recordDate.
- Alerts: patient ascending, doctor ascending, isRead ascending, createdAt descending, compound doctor+isRead+createdAt.
- WearableData: compound patient+timestamp.

These indexes optimize:
- Listing a patient’s records ordered by date.
- Fetching unread alerts for a doctor.
- Real-time wearable queries by patient and time range.
- Baseline calculations by patient ordering.

**Section sources**
- [design.md:341-360](file://design.md#L341-L360)

### Data Access Patterns and Analytical Queries
Common operations:
- Create HealthRecord and compute BMI, then trigger AI analysis and optional alert creation.
- Retrieve all records for a patient ordered by recordDate descending with doctor/patient population.
- Longitudinal analysis over a date range with downstream ML service.
- Ingest wearable data with real-time broadcast to connected clients.
- Fetch latest wearable data within the last 24 hours and history with configurable hours and limits.
- Compute baselines from recent HealthRecord samples per patient.
- Evaluate risk thresholds and create Alerts accordingly.

```mermaid
flowchart TD
Start(["Create HealthRecord"]) --> SaveHR["Save HealthRecord"]
SaveHR --> BMI["Compute BMI (pre-save)"]
BMI --> Analyze["Call ML Analyzer"]
Analyze --> UpdateFields["Set aiAnalysis + riskScore"]
UpdateFields --> MaybeAlert{"riskScore >= 60?"}
MaybeAlert --> |Yes| CreateAlert["Create Alert"]
MaybeAlert --> |No| SkipAlert["Skip Alert"]
CreateAlert --> Done(["Done"])
SkipAlert --> Done
```

**Diagram sources**
- [HealthRecord.js:89-96](file://backend/models/HealthRecord.js#L89-L96)
- [healthController.js:24-64](file://backend/controllers/healthController.js#L24-L64)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)

**Section sources**
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [healthController.js:112-150](file://backend/controllers/healthController.js#L112-L150)
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [wearableController.js:139-185](file://backend/controllers/wearableController.js#L139-L185)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)

### Wearable Data Model Details
- Timeseries optimization configured with granularity minutes.
- Ingestion supports deviceType enumeration and selective data fields.
- Real-time updates emitted via Socket.IO to doctor rooms.

```mermaid
sequenceDiagram
participant Client as "Device"
participant WC as "wearableController.js"
participant WD as "WearableData.js"
participant IO as "Socket.IO"
Client->>WC : "POST /api/wearable/ingest"
WC->>WD : "create(wearable)"
WD-->>WC : "saved wearable"
WC->>IO : "emit wearable_update"
WC-->>Client : "201 Created"
```

**Diagram sources**
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [WearableData.js:36-44](file://backend/models/WearableData.js#L36-L44)
- [server.js:20-48](file://backend/server.js#L20-L48)

**Section sources**
- [WearableData.js:36-44](file://backend/models/WearableData.js#L36-L44)
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [server.js:20-48](file://backend/server.js#L20-L48)

## Dependency Analysis
Controllers depend on models and services. Services encapsulate domain logic (analytics and alerting). Models define schemas and validations. The server initializes the database connection and routes.

```mermaid
graph LR
HC["healthController.js"] --> HR["HealthRecord.js"]
HC --> SVC_AL["alertService.js"]
HC --> SVC_B["baselineService.js"]
WC["wearableController.js"] --> WD["WearableData.js"]
AC["alertController.js"] --> AL["Alert.js"]
SVC_B --> HR
SVC_B --> BL["Baseline.js"]
SVC_AL --> AL
HR --> U["User.js"]
WD --> U
AL --> U
BL --> U
```

**Diagram sources**
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [alertController.js:1-45](file://backend/controllers/alertController.js#L1-L45)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [User.js:1-71](file://backend/models/User.js#L1-L71)

**Section sources**
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [alertController.js:8-22](file://backend/controllers/alertController.js#L8-L22)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)

## Performance Considerations
- Indexing:
  - Ensure recommended indexes exist to support frequent queries on patient, recordDate, isRead, createdAt, and compound keys.
- Time-series:
  - WearableData uses timeseries configuration optimized for minute-granularity ingestion and queries.
- Query patterns:
  - Prefer projections (select) to limit returned fields for longitudinal analysis.
  - Use pagination and time-window filters for wearable history retrieval.
- Caching:
  - Redis client initialization exists; consider caching frequently accessed baselines or alerts metadata where appropriate.
- Security:
  - Passwords are hashed; keep sensitive fields private via schema selection flags.
- Scalability:
  - Offload heavy analytics to external ML service and avoid large in-document arrays where possible.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Connection failures:
  - The server attempts to connect to MongoDB and logs errors; in production, failure halts startup; offline mode continues in development.
- Baseline computation:
  - Requires minimum sample size; ensure recent HealthRecord entries exist for accurate baselines.
- Alert creation:
  - Risk score threshold determines alert severity; verify aiAnalysis presence and numeric riskScore.
- Wearable ingestion:
  - Validate presence of patientId and data payload; ensure deviceType is supported.

**Section sources**
- [server.js:92-114](file://backend/server.js#L92-L114)
- [baselineService.js:5-9](file://backend/services/baselineService.js#L5-L9)
- [alertService.js:12-18](file://backend/services/alertService.js#L12-L18)
- [wearableController.js:13-18](file://backend/controllers/wearableController.js#L13-L18)

## Conclusion
The MongoDB schema supports a robust cardiovascular health monitoring platform with embedded clinical data, referenced user relationships, dedicated alerting and baseline collections, and time-series wearable ingestion. Recommended indexes, careful query patterns, and separation of concerns through services and controllers enable scalable and maintainable operations. Security measures include password hashing and selective field exposure, while lifecycle and migration strategies should focus on controlled schema evolution and data validation.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Field Definitions and Constraints Reference
- User: name, email (unique), password (hashed), role, phone, dateOfBirth, gender, bloodGroup, address, profileImage, isActive, createdAt.
- HealthRecord: patient (required), doctor, recordDate, vitals, labResults, wearable, lifestyle, symptoms, diagnosis, medications, notes, attachments, riskScore (0–100), aiAnalysis.
- WearableData: patient (required), deviceId, deviceType, timestamp, data, synced; timeseries optimized.
- Alert: patient (required), doctor, type, category, title, message, isRead, createdAt, metadata.
- Baseline: patient (required, unique), vitals (means/stds), sampleCount, lastUpdated.

**Section sources**
- [User.js:5-54](file://backend/models/User.js#L5-L54)
- [HealthRecord.js:4-98](file://backend/models/HealthRecord.js#L4-L98)
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)
- [Baseline.js:3-36](file://backend/models/Baseline.js#L3-L36)

### Data Lifecycle Management
- Retention:
  - Define policy for HealthRecord and WearableData retention (e.g., N years) with scheduled cleanup jobs.
- Archival:
  - Move older records to cold storage or separate collection with reduced indexing.
- Secure Deletion:
  - Implement soft delete with isActive flag on User; archive sensitive HealthRecord data with masking; purge WearableData older than policy.
- Compliance:
  - Enforce audit logging for all modifications; ensure GDPR/privacy controls for data minimization and subject rights.

[No sources needed since this section provides general guidance]

### Security Measures
- Encryption at Rest:
  - Enable MongoDB encryption at rest in deployment environments.
- Access Control:
  - Role-based access in User model; restrict wearable history and alerts to owners or doctors.
- Transport and Secrets:
  - Use TLS for connections; manage MONGODB_URI via environment variables.

[No sources needed since this section provides general guidance]

### Migration Procedures and Validation
- Schema Evolution:
  - Use Mongoose schema versioning or application-level migrations to add/remove fields.
  - Backfill defaults for new fields in existing documents.
- Validation:
  - Run targeted queries to detect missing required fields or invalid enums.
  - Verify indexes exist and are used by explain plans.
- Consistency:
  - Periodic reconciliation of aiAnalysis fields against ML service outputs.
  - Monitor baseline sampleCount and recalculation triggers.

[No sources needed since this section provides general guidance]