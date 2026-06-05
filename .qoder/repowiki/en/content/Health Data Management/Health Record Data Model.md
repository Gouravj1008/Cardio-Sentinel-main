# Health Record Data Model

<cite>
**Referenced Files in This Document**
- [HealthRecord.js](file://backend/models/HealthRecord.js)
- [healthController.js](file://backend/controllers/healthController.js)
- [healthRoutes.js](file://backend/routes/healthRoutes.js)
- [mlService.js](file://backend/services/mlService.js)
- [baselineService.js](file://backend/services/baselineService.js)
- [User.js](file://backend/models/User.js)
- [WearableData.js](file://backend/models/WearableData.js)
- [Baseline.js](file://backend/models/Baseline.js)
- [auth.js](file://backend/middleware/auth.js)
- [errorHandler.js](file://backend/middleware/errorHandler.js)
- [server.js](file://backend/server.js)
- [database.js](file://backend/config/database.js)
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

## Introduction
This document provides comprehensive data model documentation for the HealthRecord entity. It details the complete schema structure, including patient and doctor relationships, vital signs tracking, lab results management, wearable data integration, lifestyle factors, and clinical documentation. It also explains embedded document structures, array handling, automatic calculations (notably BMI), validation rules, enum constraints, and business logic. Diagrams illustrate entity relationships and field-level documentation with data types, constraints, and defaults.

## Project Structure
The HealthRecord model resides in the backend models directory and integrates with controllers, routes, services, and middleware to enforce access control, validation, and AI-driven risk analysis. Supporting models include User, Baseline, and WearableData, while services encapsulate ML risk scoring and baseline updates.

```mermaid
graph TB
subgraph "Models"
HR["HealthRecord.js"]
U["User.js"]
BL["Baseline.js"]
WD["WearableData.js"]
end
subgraph "Controllers"
HC["healthController.js"]
end
subgraph "Services"
MLS["mlService.js"]
BS["baselineService.js"]
end
subgraph "Routing"
HRoutes["healthRoutes.js"]
end
subgraph "Middleware"
Auth["auth.js"]
Err["errorHandler.js"]
end
subgraph "App"
Server["server.js"]
DB["database.js"]
end
HRoutes --> HC
HC --> HR
HC --> MLS
HC --> BS
HR --> U
BL --> U
WD --> U
HC --> Auth
HC --> Err
Server --> HRoutes
Server --> DB
```

**Diagram sources**
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [database.js:1-20](file://backend/config/database.js#L1-L20)

**Section sources**
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [database.js:1-20](file://backend/config/database.js#L1-L20)

## Core Components
- HealthRecord model defines the core schema with embedded documents for vitals, labResults, wearable, and lifestyle, plus arrays for symptoms and medications, and attachments. It includes automatic BMI calculation via a pre-save hook and numeric constraints for riskScore.
- Controllers handle creation, retrieval, updates, and longitudinal analysis, integrating with ML services and baseline updates.
- Services implement the cardiovascular risk scoring engine and baseline statistics computation.
- Middleware enforces authentication and authorization, while error handling standardizes responses.

**Section sources**
- [HealthRecord.js:4-96](file://backend/models/HealthRecord.js#L4-L96)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)

## Architecture Overview
The HealthRecord lifecycle spans request routing, controller orchestration, model persistence, AI analysis, and optional alerting. The model’s pre-save hook computes BMI, and the controller triggers ML analysis and baseline updates upon creation.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Router as "healthRoutes.js"
participant Ctrl as "healthController.js"
participant Model as "HealthRecord.js"
participant ML as "mlService.js"
participant Base as "baselineService.js"
Client->>Router : POST /api/health/records
Router->>Ctrl : createHealthRecord()
Ctrl->>Ctrl : assign patient/doctor
Ctrl->>Model : create(recordData)
Model-->>Ctrl : saved record (with BMI)
Ctrl->>ML : analyzeHealthRecord()
ML-->>Ctrl : aiAnalysis + riskScore
Ctrl->>Model : update aiAnalysis + riskScore
Ctrl->>Base : updateBaseline(patientId)
Ctrl-->>Client : 201 Created + HealthRecord
```

**Diagram sources**
- [healthRoutes.js:14-16](file://backend/routes/healthRoutes.js#L14-L16)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [HealthRecord.js:89-96](file://backend/models/HealthRecord.js#L89-L96)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)

## Detailed Component Analysis

### HealthRecord Schema Fields and Constraints
- Identity and relationships
  - patient: ObjectId referencing User; required.
  - doctor: ObjectId referencing User; optional.
  - recordDate: Date; default current time.
  - timestamps: Automatic createdAt/updatedAt.
- Vitals (embedded document)
  - bloodPressure: systolic (Number), diastolic (Number).
  - heartRate: Number.
  - temperature: Number.
  - weight: Number.
  - height: Number.
  - bmi: Number (computed automatically).
  - oxygenSaturation: Number.
- Lab Results (embedded document)
  - bloodSugar: Number.
  - hba1c: Number.
  - cholesterol: total (Number), ldl (Number), hdl (Number), triglycerides (Number).
  - hemoglobin: Number.
- Wearable (embedded document)
  - steps: Number.
  - sleepHours: Number.
  - stressScore: Number.
  - aqi: Number.
  - ambientTemp: Number.
  - humidity: Number.
  - altitude: Number.
- Lifestyle (embedded document)
  - smokingStatus: Enum ['never', 'former', 'current']; default 'never'.
  - diabetesStatus: Enum ['no', 'pre', 'yes']; default 'no'.
  - familyHistory: Boolean; default false.
  - activityLevel: Enum ['sedentary', 'light', 'moderate', 'very']; default 'light'.
- Clinical documentation
  - symptoms: Array of String.
  - diagnosis: String.
  - medications: Array of embedded documents with name, dosage, frequency, startDate, endDate.
  - notes: String.
  - attachments: Array of embedded documents with filename, fileUrl, fileType, uploadDate.
- Analytics
  - riskScore: Number; min 0, max 100.
  - aiAnalysis: Embedded document with riskLevel (String), riskScore (Number), trendDetected (String), riskFactors (Array<String>), recommendations (Array<String>), confidence (Number).

Automatic BMI computation
- Pre-save hook calculates BMI from weight (kg) and height (cm) using the formula: BMI = weight / (height_in_meters)^2, rounded to two decimals. The BMI field is stored on the vitals document.

Validation and defaults
- Enums restrict lifestyle fields to predefined values with defaults applied when unspecified.
- Numeric constraints limit riskScore between 0 and 100.
- Arrays support multiple entries for medications and attachments; symptoms is a simple string array.

**Section sources**
- [HealthRecord.js:4-96](file://backend/models/HealthRecord.js#L4-L96)
- [HealthRecord.js:89-96](file://backend/models/HealthRecord.js#L89-L96)

### Entity Relationship Diagram
```mermaid
erDiagram
USER {
ObjectId _id PK
string name
string email UK
string role
}
HEALTH_RECORD {
ObjectId _id PK
ObjectId patient FK
ObjectId doctor FK
date recordDate
number riskScore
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
string deviceType
date timestamp
}
USER ||--o{ HEALTH_RECORD : "patient/doctor"
USER ||--o{ BASELINE : "patient"
USER ||--o{ WEARABLE_DATA : "patient"
```

**Diagram sources**
- [User.js:5-54](file://backend/models/User.js#L5-L54)
- [HealthRecord.js:5-13](file://backend/models/HealthRecord.js#L5-L13)
- [Baseline.js:4-36](file://backend/models/Baseline.js#L4-L36)
- [WearableData.js:5-18](file://backend/models/WearableData.js#L5-L18)

### Controller Workflow: Create Health Record
- Role-based assignment: If the creator is a doctor, the doctor field is set to the creator’s ID; otherwise, the patient field is set to the creator’s ID.
- Creation: The HealthRecord is persisted; the pre-save hook computes BMI if both weight and height are present.
- AI analysis: The ML service evaluates vitals, lab results, lifestyle, and wearable data to produce riskScore, riskLevel, trendDetected, riskFactors, recommendations, and confidence.
- Persistence: aiAnalysis and riskScore are attached to the record and saved.
- Baseline update: Non-blocking update of patient baseline statistics is triggered.
- Alerts: If riskScore meets threshold, an alert evaluation is initiated.
- Response: Returns 201 with the created record.

```mermaid
flowchart TD
Start(["POST /api/health/records"]) --> Assign["Assign patient/doctor based on role"]
Assign --> Create["Persist HealthRecord (pre-save BMI)"]
Create --> Analyze["Call ML service for risk analysis"]
Analyze --> Update["Attach aiAnalysis and riskScore"]
Update --> Baseline["Trigger baseline update (non-blocking)"]
Baseline --> Alert{"riskScore >= 60?"}
Alert --> |Yes| Evaluate["Evaluate and create alert"]
Alert --> |No| Skip["Skip alert"]
Evaluate --> Done(["201 Created"])
Skip --> Done
```

**Diagram sources**
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [HealthRecord.js:89-96](file://backend/models/HealthRecord.js#L89-L96)

**Section sources**
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)

### Longitudinal Analysis
- Endpoint: GET /api/health/analysis/longitudinal/:patientId with optional startDate and endDate filters.
- Retrieval: Health records are fetched sorted chronologically and selected fields are returned.
- ML Integration: A request is sent to the ML service for longitudinal analysis with the retrieved records.
- Response: Returns the records and the AI analysis result.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Router as "healthRoutes.js"
participant Ctrl as "healthController.js"
participant ML as "ML Service"
Client->>Router : GET /analysis/longitudinal/ : patientId
Router->>Ctrl : getLongitudinalAnalysis()
Ctrl->>Ctrl : build query (filters)
Ctrl->>Ctrl : fetch records (sorted by date)
Ctrl->>ML : POST /api/longitudinal-analysis
ML-->>Ctrl : analysis response
Ctrl-->>Client : 200 with records + analysis
```

**Diagram sources**
- [healthRoutes.js:22-26](file://backend/routes/healthRoutes.js#L22-L26)
- [healthController.js:112-149](file://backend/controllers/healthController.js#L112-L149)

**Section sources**
- [healthRoutes.js:22-26](file://backend/routes/healthRoutes.js#L22-L26)
- [healthController.js:112-149](file://backend/controllers/healthController.js#L112-L149)

### Risk Scoring Engine (AI Analysis)
The ML service computes a composite risk score across 14 domains, capped between 0 and 100, and assigns a risk level. It also generates risk factors, recommendations, and a confidence score based on available data points.

Key scoring domains:
- Blood pressure: Systolic thresholds drive risk contribution.
- Cholesterol: LDL/HDL thresholds contribute up to 20 points combined.
- Heart rate: Tachy-/bradycardia increases risk.
- Oxygen saturation: Hypoxemia thresholds increase risk.
- BMI: Obesity categories contribute risk.
- Glucose/HbA1c: Diabetes or pre-diabetes categories apply risk.
- Smoking status: Current/former smokers increase risk.
- Family history: Positive history increases risk.
- Steps/activity: Extremely sedentary contributes risk.
- Sleep: Insufficient/excessive sleep increases risk.
- Stress: High stress scores increase risk.
- Air Quality Index (AQI): Poor air quality increases risk.
- Altitude/temperature extremes: Increase risk.

Confidence calculation: Based on the number of measurable data points (up to 98%).

```mermaid
flowchart TD
A["Inputs: vitals, labResults, lifestyle, wearable"] --> BP["Blood Pressure"]
A --> CHOL["Cholesterol"]
A --> HR["Heart Rate"]
A --> O2["Oxygen Saturation"]
A --> BMI["BMI"]
A --> GLU["Glucose/HbA1c"]
A --> SMK["Smoking Status"]
A --> FH["Family History"]
A --> STEP["Steps/Activity"]
A --> SLP["Sleep Hours"]
A --> STR["Stress Score"]
A --> AQI["AQI"]
A --> ALT["Altitude/Temperature"]
BP --> SUM["Sum risk contributions"]
CHOL --> SUM
HR --> SUM
O2 --> SUM
BMI --> SUM
GLU --> SUM
SMK --> SUM
FH --> SUM
STEP --> SUM
SLP --> SUM
STR --> SUM
AQI --> SUM
ALT --> SUM
SUM --> CAP["Cap to 0–100"]
CAP --> LEVEL["Classify risk level"]
LEVEL --> FACTORS["Risk Factors"]
LEVEL --> REC["Recommendations"]
LEVEL --> CONF["Confidence"]
```

**Diagram sources**
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)

**Section sources**
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)

### Baseline Statistics
- Purpose: Maintain recent baseline vitals statistics per patient for anomaly detection and trend analysis.
- Update: The baseline service retrieves up to 20 latest records, filters out missing values, and computes mean and standard deviation for heartRate, systolic, diastolic, and oxygenSaturation.
- Persistence: Upserts a Baseline document keyed by patient.

```mermaid
flowchart TD
Start(["updateBaseline(patientId)"]) --> Fetch["Fetch up to 20 latest HealthRecord"]
Fetch --> Filter["Filter non-null vitals"]
Filter --> Stats["Compute mean/std per metric"]
Stats --> Upsert["Upsert Baseline with stats"]
Upsert --> End(["Done"])
```

**Diagram sources**
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [Baseline.js:10-36](file://backend/models/Baseline.js#L10-L36)

**Section sources**
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [Baseline.js:10-36](file://backend/models/Baseline.js#L10-L36)

### Wearable Data Integration
- The WearableData model captures time-series metrics from devices (smartwatch, fitness-tracker, bp-monitor, glucometer).
- It includes heartRate, steps, caloriesBurned, sleepDuration, activeMinutes, bloodPressure, bloodSugar, and oxygenLevel.
- A time-series optimization configuration is defined for efficient queries.

Note: While wearable metrics are used by the AI analysis, they are stored separately in WearableData. HealthRecord embeds wearable fields for convenience in longitudinal views and AI scoring.

**Section sources**
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [mlService.js:26-31](file://backend/services/mlService.js#L26-L31)

### Access Control and Error Handling
- Authentication: JWT-based protection extracts user info from Authorization header.
- Authorization: Route-level roles enforced (doctor, patient, admin).
- Error Handling: Centralized handler converts CastError, ValidationError, and duplicate key errors into structured responses.

**Section sources**
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [errorHandler.js:2-30](file://backend/middleware/errorHandler.js#L2-L30)

## Dependency Analysis
- HealthRecord depends on User for patient/doctor references and on itself for embedded documents.
- Controllers depend on HealthRecord, ML service, and baseline service.
- Services encapsulate domain logic and are invoked by controllers.
- Middleware provides cross-cutting concerns (auth, error handling).
- Server wires routes and connects to database and Redis.

```mermaid
graph LR
Auth["auth.js"] --> Routes["healthRoutes.js"]
Routes --> Controller["healthController.js"]
Controller --> Model["HealthRecord.js"]
Controller --> ML["mlService.js"]
Controller --> Base["baselineService.js"]
Model --> User["User.js"]
Base --> Model
Server["server.js"] --> Routes
Server --> DB["database.js"]
```

**Diagram sources**
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [database.js:1-20](file://backend/config/database.js#L1-L20)

**Section sources**
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [database.js:1-20](file://backend/config/database.js#L1-L20)

## Performance Considerations
- BMI Computation: Pre-save hook ensures BMI is computed consistently; avoid redundant recalculations by validating inputs before save.
- Risk Score Limits: Enforced min/max on riskScore prevent extreme values and simplify downstream analytics.
- Baseline Sampling: Limiting baseline computation to recent records reduces computational overhead.
- Time-Series Wearables: WearableData includes a time-series configuration for optimized queries; consider similar indexing for HealthRecord if frequent temporal queries are expected.
- Non-blocking Updates: Baseline updates are asynchronous to keep create/update flows responsive.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Validation Errors: Occur when required fields are missing or enums have invalid values. The centralized error handler returns 400 with messages derived from validation errors.
- Cast Errors: Invalid ObjectId values result in 404 “Resource not found” responses.
- Duplicate Field Values: Unique constraint violations return 400 with a duplicate field message.
- Unauthorized Access: Missing or invalid tokens yield 401 responses; role mismatches return 403.
- MongoDB Connectivity: Startup checks ensure database connection; failures halt startup in production.

**Section sources**
- [errorHandler.js:8-24](file://backend/middleware/errorHandler.js#L8-L24)
- [auth.js:12-28](file://backend/middleware/auth.js#L12-L28)
- [server.js:92-119](file://backend/server.js#L92-L119)
- [database.js:4-16](file://backend/config/database.js#L4-L16)

## Conclusion
The HealthRecord data model provides a comprehensive, validated schema for cardiovascular monitoring, integrating vitals, labs, wearables, lifestyle, and clinical documentation. Embedded documents and arrays enable flexible storage, while automatic BMI computation and strict numeric constraints ensure data integrity. The controller orchestrates AI-driven risk analysis and baseline maintenance, supported by robust middleware for security and error handling. The modular design facilitates future enhancements, such as expanded wearable integrations or additional lab panels.