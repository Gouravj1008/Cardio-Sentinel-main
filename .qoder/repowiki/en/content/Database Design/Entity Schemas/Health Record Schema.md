# Health Record Schema

<cite>
**Referenced Files in This Document**
- [HealthRecord.js](file://backend/models/HealthRecord.js)
- [User.js](file://backend/models/User.js)
- [healthController.js](file://backend/controllers/healthController.js)
- [healthRoutes.js](file://backend/routes/healthRoutes.js)
- [mlService.js](file://backend/services/mlService.js)
- [baselineService.js](file://backend/services/baselineService.js)
- [auditLogger.js](file://backend/utils/auditLogger.js)
- [design.md](file://design.md)
- [database.js](file://backend/config/database.js)
- [seed.js](file://backend/utils/seed.js)
- [doctorController.js](file://backend/controllers/doctorController.js)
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
This document provides comprehensive documentation for the HealthRecord schema model used to store patient health information. It covers the complete structure for vital signs, lab results, lifestyle factors, medical history, symptoms, and emergency contacts, along with the relationship to the User model. It also details data types, validation rules, required vs optional fields, indexing strategies for performance, and typical query patterns used by the health controller.

## Project Structure
The HealthRecord model is part of the backend models and integrates with controllers, routes, services, and utilities to support CRUD operations, AI analysis, baseline updates, and audit logging.

```mermaid
graph TB
subgraph "Models"
HR["HealthRecord.js"]
U["User.js"]
end
subgraph "Controllers"
HC["healthController.js"]
end
subgraph "Routes"
HRoutes["healthRoutes.js"]
end
subgraph "Services"
ML["mlService.js"]
BS["baselineService.js"]
end
subgraph "Utilities"
AL["auditLogger.js"]
end
subgraph "Config"
DB["database.js"]
end
HRoutes --> HC
HC --> HR
HC --> ML
HC --> BS
HC --> AL
HR --> U
DB --> HR
DB --> U
```

**Diagram sources**
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [database.js:1-24](file://backend/config/database.js#L1-L24)

**Section sources**
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [database.js:1-24](file://backend/config/database.js#L1-L24)

## Core Components
- HealthRecord Model: Defines the schema for storing comprehensive patient health information, including vitals, labs, wearables, lifestyle, symptoms, diagnosis, medications, notes, attachments, risk scores, and AI analysis.
- User Model: Defines the user schema with roles and personal information used for foreign key references in HealthRecord.
- Health Controller: Implements CRUD operations for HealthRecord, integrates AI analysis, baseline updates, and audit logging.
- Routes: Exposes endpoints for creating, retrieving, updating, and longitudinal analysis of health records.
- Services: Provides AI analysis and baseline calculation services.
- Utilities: Handles audit logging for compliance and monitoring.

Key relationships:
- HealthRecord.patient and HealthRecord.doctor are ObjectId references to the User model.
- The model includes timestamps for createdAt and updatedAt.

Validation and defaults:
- Required fields: patient, recordDate (default now), riskScore range 0–100.
- Enums: smokingStatus, diabetesStatus, activityLevel.
- BMI is automatically calculated from weight and height during save.

**Section sources**
- [HealthRecord.js:4-96](file://backend/models/HealthRecord.js#L4-L96)
- [User.js:5-54](file://backend/models/User.js#L5-L54)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [healthRoutes.js:14-26](file://backend/routes/healthRoutes.js#L14-L26)

## Architecture Overview
The HealthRecord schema participates in a layered architecture:
- Controllers handle HTTP requests and orchestrate business logic.
- Services encapsulate AI analysis and baseline calculations.
- Models define data structures and enforce basic validations.
- Utilities provide cross-cutting concerns like audit logging.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Route as "healthRoutes.js"
participant Ctrl as "healthController.js"
participant Model as "HealthRecord.js"
participant ML as "mlService.js"
participant Base as "baselineService.js"
participant Audit as "auditLogger.js"
Client->>Route : POST /api/health/records
Route->>Ctrl : createHealthRecord()
Ctrl->>Ctrl : assign patient/doctor
Ctrl->>Model : create(recordData)
Model-->>Ctrl : saved record
Ctrl->>ML : analyzeHealthRecord()
ML-->>Ctrl : aiAnalysis
Ctrl->>Model : update riskScore/aiAnalysis
Ctrl->>Audit : logAudit()
Ctrl-->>Client : 201 Created
Ctrl->>Base : updateBaseline(patientId)
```

**Diagram sources**
- [healthRoutes.js:14-16](file://backend/routes/healthRoutes.js#L14-L16)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [HealthRecord.js:24-37](file://backend/models/HealthRecord.js#L24-L37)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [auditLogger.js:7-42](file://backend/utils/auditLogger.js#L7-L42)

## Detailed Component Analysis

### HealthRecord Schema Structure
The HealthRecord schema defines the following top-level fields:

- patient: ObjectId referencing User (required)
- doctor: ObjectId referencing User (optional)
- recordDate: Date (default: now)
- vitals: Nested object containing:
  - bloodPressure: { systolic: Number, diastolic: Number }
  - heartRate: Number
  - temperature: Number
  - weight: Number
  - height: Number
  - bmi: Number (automatically calculated)
  - oxygenSaturation: Number
- labResults: Nested object containing:
  - bloodSugar: Number
  - hba1c: Number
  - cholesterol: { total: Number, ldl: Number, hdl: Number, triglycerides: Number }
  - hemoglobin: Number
- wearable: Nested object containing:
  - steps: Number
  - sleepHours: Number
  - stressScore: Number
  - aqi: Number
  - ambientTemp: Number
  - humidity: Number
  - altitude: Number
- lifestyle: Nested object containing:
  - smokingStatus: Enum ['never', 'former', 'current'] (default: 'never')
  - diabetesStatus: Enum ['no', 'pre', 'yes'] (default: 'no')
  - familyHistory: Boolean (default: false)
  - activityLevel: Enum ['sedentary', 'light', 'moderate', 'very'] (default: 'light')
- symptoms: Array of String
- diagnosis: String
- medications: Array of objects with:
  - name: String
  - dosage: String
  - frequency: String
  - startDate: Date
  - endDate: Date
- notes: String
- attachments: Array of objects with:
  - filename: String
  - fileUrl: String
  - fileType: String
  - uploadDate: Date
- riskScore: Number (min: 0, max: 100)
- aiAnalysis: Nested object containing:
  - riskLevel: String
  - riskScore: Number
  - trendDetected: String
  - riskFactors: Array of String
  - recommendations: Array of String
  - confidence: Number

Additional behaviors:
- BMI calculation hook runs before save to compute vitals.bmi from weight and height.

**Section sources**
- [HealthRecord.js:4-96](file://backend/models/HealthRecord.js#L4-L96)

### Relationship Between HealthRecord and User
- HealthRecord.patient and HealthRecord.doctor are ObjectId references to the User model.
- The User model defines roles (patient, doctor, admin) and personal attributes.
- Controllers populate these references when retrieving records.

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
+address street, city, state, pincode
+string profileImage
+boolean isActive
+date createdAt
}
class HealthRecord {
+ObjectId patient
+ObjectId doctor
+date recordDate
+vitals bloodPressure, heartRate, temperature, weight, height, bmi, oxygenSaturation
+labResults bloodSugar, hba1c, cholesterol, hemoglobin
+wearable steps, sleepHours, stressScore, aqi, ambientTemp, humidity, altitude
+lifestyle smokingStatus, diabetesStatus, familyHistory, activityLevel
+string[] symptoms
+string diagnosis
+medications[] name, dosage, frequency, startDate, endDate
+string notes
+attachments[] filename, fileUrl, fileType, uploadDate
+number riskScore
+aiAnalysis riskLevel, riskScore, trendDetected, riskFactors[], recommendations[], confidence
}
HealthRecord --> User : "patient (ref)"
HealthRecord --> User : "doctor (ref)"
```

**Diagram sources**
- [HealthRecord.js:5-13](file://backend/models/HealthRecord.js#L5-L13)
- [User.js:5-54](file://backend/models/User.js#L5-L54)

**Section sources**
- [HealthRecord.js:5-13](file://backend/models/HealthRecord.js#L5-L13)
- [User.js:5-54](file://backend/models/User.js#L5-L54)

### Data Types, Validation Rules, and Required Fields
- Required fields:
  - patient (ObjectId, required)
  - recordDate (Date, default: now)
  - riskScore (Number, range 0–100)
- Optional fields:
  - doctor (ObjectId)
  - vitals.* numeric fields
  - labResults.* numeric fields
  - wearable.* numeric fields
  - lifestyle.* fields
  - symptoms (array)
  - diagnosis (string)
  - medications (array of objects)
  - notes (string)
  - attachments (array of objects)
  - aiAnalysis.* fields
- Validation rules:
  - Enums for lifestyle fields
  - Min/max for riskScore
  - BMI computed from weight and height
  - Date fields for start/end dates in medications

**Section sources**
- [HealthRecord.js:4-96](file://backend/models/HealthRecord.js#L4-L96)

### AI Analysis and Risk Scoring
The AI analysis service evaluates multiple domains (vitals, labs, lifestyle, wearables) to compute:
- riskScore: 0–100
- riskLevel: categorization derived from riskScore
- trendDetected: assessment of change over time
- riskFactors: list of contributing factors
- recommendations: actionable suggestions
- confidence: derived from available data points

```mermaid
flowchart TD
Start(["Analyze Health Record"]) --> Load["Load vitals, labs, lifestyle, wearable"]
Load --> BP["Evaluate Blood Pressure"]
Load --> Chol["Evaluate Cholesterol"]
Load --> HR["Evaluate Heart Rate"]
Load --> SpO2["Evaluate Oxygen Saturation"]
Load --> BMI["Evaluate BMI"]
Load --> Glu["Evaluate Glucose/HbA1c"]
Load --> Smoke["Evaluate Smoking Status"]
Load --> Family["Evaluate Family History"]
Load --> Steps["Evaluate Steps"]
Load --> Sleep["Evaluate Sleep"]
Load --> Stress["Evaluate Stress"]
Load --> AQI["Evaluate Air Quality"]
Load --> Alt["Evaluate Altitude/Temperature"]
BP --> Combine["Combine Scores"]
Chol --> Combine
HR --> Combine
SpO2 --> Combine
BMI --> Combine
Glu --> Combine
Smoke --> Combine
Family --> Combine
Steps --> Combine
Sleep --> Combine
Stress --> Combine
AQI --> Combine
Alt --> Combine
Combine --> Cap["Cap and Classify Risk"]
Cap --> Output["Return riskScore, riskLevel, trendDetected, riskFactors, recommendations, confidence"]
```

**Diagram sources**
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)

**Section sources**
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)

### Baseline Calculation
BaselineService computes patient-specific baselines from recent HealthRecord entries to detect deviations.

```mermaid
sequenceDiagram
participant Ctrl as "healthController.js"
participant Base as "baselineService.js"
participant Model as "HealthRecord.js"
Ctrl->>Base : updateBaseline(patientId)
Base->>Model : find({ patient }, sort by recordDate asc, limit 20)
Model-->>Base : recent records
Base->>Base : calculate mean/std for vitals
Base->>Base : upsert Baseline document
```

**Diagram sources**
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [healthController.js:51-54](file://backend/controllers/healthController.js#L51-L54)

**Section sources**
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [healthController.js:51-54](file://backend/controllers/healthController.js#L51-L54)

### Audit Logging
Audit logs capture user actions for compliance and monitoring. The controller writes an audit entry upon successful creation of a health record.

```mermaid
sequenceDiagram
participant Ctrl as "healthController.js"
participant Audit as "auditLogger.js"
Ctrl->>Audit : logAudit({ user, action, resourceType, resourceId, req, metadata })
Audit-->>Ctrl : auditEntry
```

**Diagram sources**
- [healthController.js:39-49](file://backend/controllers/healthController.js#L39-L49)
- [auditLogger.js:7-42](file://backend/utils/auditLogger.js#L7-L42)

**Section sources**
- [healthController.js:39-49](file://backend/controllers/healthController.js#L39-L49)
- [auditLogger.js:7-42](file://backend/utils/auditLogger.js#L7-L42)

### Sample Health Record Documents
Below are representative scenarios with field categories and typical values. These illustrate how different clinical contexts populate the schema.

- Routine Checkup
  - vitals: bloodPressure, heartRate, temperature, weight, height, oxygenSaturation
  - labResults: bloodSugar, hba1c, cholesterol, hemoglobin
  - lifestyle: smokingStatus, diabetesStatus, familyHistory, activityLevel
  - symptoms: [] or minimal
  - diagnosis: null or normal
  - medications: []
  - notes: general wellness
  - attachments: []
  - riskScore: low to moderate
  - aiAnalysis: trendDetected stable, recommendations preventive

- Chronic Condition Management
  - vitals: elevated bloodPressure, abnormal heartRate
  - labResults: elevated LDL, borderline HbA1c
  - lifestyle: current smoker, sedentary
  - symptoms: fatigue, shortness of breath
  - diagnosis: hypertension, dyslipidemia, prediabetes
  - medications: prescribed drugs with startDate/endDate
  - notes: medication adherence, dietary changes
  - attachments: lab reports
  - riskScore: moderate to high
  - aiAnalysis: trendDetected elevated risk, recommendations adjustments

- Acute Health Event
  - vitals: critical bloodPressure spikes, abnormal heartRate, low oxygen saturation
  - labResults: elevated glucose, abnormal hemoglobin
  - lifestyle: recent stress, poor sleep
  - symptoms: chest pain, dizziness
  - diagnosis: emergency
  - medications: emergency treatment
  - notes: emergency care
  - attachments: ECG images, reports
  - riskScore: very high
  - aiAnalysis: trendDetected critical, recommendations urgent care

Note: These examples describe typical field usage and values; actual documents are stored in the database and populated by controllers.

**Section sources**
- [HealthRecord.js:18-84](file://backend/models/HealthRecord.js#L18-L84)
- [mlService.js:38-149](file://backend/services/mlService.js#L38-L149)
- [seed.js:42-57](file://backend/utils/seed.js#L42-L57)

## Dependency Analysis
- Controllers depend on models, services, and utilities to implement business logic.
- Routes define endpoint exposure and authorization.
- Services encapsulate domain logic (AI analysis, baseline calculation).
- Models define schema and pre-save hooks.
- Utilities provide cross-cutting concerns (audit logging).

```mermaid
graph LR
HRoutes["healthRoutes.js"] --> HC["healthController.js"]
HC --> HR["HealthRecord.js"]
HC --> ML["mlService.js"]
HC --> BS["baselineService.js"]
HC --> AL["auditLogger.js"]
HR --> U["User.js"]
DB["database.js"] --> HR
DB --> U
```

**Diagram sources**
- [healthRoutes.js:14-26](file://backend/routes/healthRoutes.js#L14-L26)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [HealthRecord.js:4-96](file://backend/models/HealthRecord.js#L4-L96)
- [User.js:5-54](file://backend/models/User.js#L5-L54)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [auditLogger.js:7-42](file://backend/utils/auditLogger.js#L7-L42)
- [database.js:8-21](file://backend/config/database.js#L8-L21)

**Section sources**
- [healthRoutes.js:14-26](file://backend/routes/healthRoutes.js#L14-L26)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [HealthRecord.js:4-96](file://backend/models/HealthRecord.js#L4-L96)
- [User.js:5-54](file://backend/models/User.js#L5-L54)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [auditLogger.js:7-42](file://backend/utils/auditLogger.js#L7-L42)
- [database.js:8-21](file://backend/config/database.js#L8-L21)

## Performance Considerations
Indexing strategies for optimal query performance:
- HealthRecords:
  - patient (ascending): efficient patient-scoped queries
  - recordDate (descending): latest-first retrieval
  - patient + recordDate (compound): combined filtering and sorting
- Alerts:
  - patient, doctor, isRead, createdAt with compound indices for filtering and sorting
- WearableData:
  - patient + timestamp (compound): efficient time-series queries
- Users:
  - email (unique), role for fast authentication and role-based filtering

These indexes align with common query patterns:
- Retrieve all records for a patient ordered by date
- Fetch longitudinal analysis for a date range
- Filter alerts by patient/doctor/read status and creation time

**Section sources**
- [design.md:341-360](file://design.md#L341-L360)
- [healthController.js:92-95](file://backend/controllers/healthController.js#L92-L95)
- [healthController.js:126-128](file://backend/controllers/healthController.js#L126-L128)

## Troubleshooting Guide
Common issues and resolutions:
- Missing patient ID when querying records:
  - Ensure the requester is either a patient (auto-assign) or provide patientId query parameter for doctors.
- Record not found:
  - Verify the record ID and permissions; controllers return 404 when a record is missing.
- High-risk score triggers alerts:
  - The controller evaluates riskScore thresholds and creates alerts accordingly.
- Baseline update failures:
  - Baseline updates are non-blocking; errors are logged and do not prevent record creation/update.
- Audit logging errors:
  - Audit logging is non-invasive; failures are caught and logged without blocking operations.

**Section sources**
- [healthController.js:82-90](file://backend/controllers/healthController.js#L82-L90)
- [healthController.js:163-168](file://backend/controllers/healthController.js#L163-L168)
- [healthController.js:57-64](file://backend/controllers/healthController.js#L57-L64)
- [healthController.js:52-54](file://backend/controllers/healthController.js#L52-L54)
- [auditLogger.js:43-46](file://backend/utils/auditLogger.js#L43-L46)

## Conclusion
The HealthRecord schema provides a comprehensive structure for capturing and analyzing patient health data. Its integration with the User model, AI analysis, baseline services, and audit logging enables robust clinical workflows. Proper indexing and controller-level query patterns ensure efficient retrieval and analysis for routine checkups, chronic condition management, and acute health events.

## Appendices

### Query Patterns Used by the Health Controller
- Get all records for a patient:
  - Query: { patient: patientId }
  - Sort: recordDate descending
  - Populate: doctor and patient references
- Get a single record by ID:
  - Query: { _id: id }
  - Populate: doctor and patient references
- Longitudinal analysis:
  - Query: { patient: patientId } with optional date range
  - Sort: recordDate ascending
  - Select: recordDate, vitals, labResults
  - Send to ML service for analysis

**Section sources**
- [healthController.js:92-95](file://backend/controllers/healthController.js#L92-L95)
- [healthController.js:159-161](file://backend/controllers/healthController.js#L159-L161)
- [healthController.js:117-128](file://backend/controllers/healthController.js#L117-L128)

### Relationship Between HealthRecord and User Through Foreign Keys
- HealthRecord.patient references User._id
- HealthRecord.doctor references User._id
- Controllers populate these references when retrieving records

**Section sources**
- [HealthRecord.js:5-13](file://backend/models/HealthRecord.js#L5-L13)
- [healthController.js:94-95](file://backend/controllers/healthController.js#L94-L95)
- [healthController.js:160-161](file://backend/controllers/healthController.js#L160-L161)