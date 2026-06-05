# Health Data Management

<cite>
**Referenced Files in This Document**
- [HealthRecord.js](file://backend/models/HealthRecord.js)
- [Baseline.js](file://backend/models/Baseline.js)
- [User.js](file://backend/models/User.js)
- [WearableData.js](file://backend/models/WearableData.js)
- [Alert.js](file://backend/models/Alert.js)
- [healthController.js](file://backend/controllers/healthController.js)
- [healthRoutes.js](file://backend/routes/healthRoutes.js)
- [baselineService.js](file://backend/services/baselineService.js)
- [mlService.js](file://backend/services/mlService.js)
- [baseline_model.py](file://backend/models/baseline_model.py)
- [deviation_model.py](file://backend/models/deviation_model.py)
- [analyzer.py](file://backend/services/analyzer.py)
- [database.js](file://backend/config/database.js)
- [auditLogger.js](file://backend/utils/auditLogger.js)
- [schemes.py](file://backend/schemes.py)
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
This document provides comprehensive data model documentation for health data management within the Cardio Sentinel system. It details the HealthRecord entity structure, including vital signs tracking, lab results, lifestyle factors, and symptom reporting. It documents the Baseline model for establishing patient-specific health baselines and the deviation detection algorithms. Business constraints, validation rules, and data integrity measures are explained alongside database schema diagrams, indexing strategies, and query optimization patterns. Access patterns, caching strategies, and performance considerations for large health datasets are included. Data lifecycle management, privacy and HIPAA considerations, access control mechanisms, and data migration/versioning strategies are addressed to support secure, compliant, and scalable health data operations.

## Project Structure
The health data management layer is implemented primarily in the backend under the models, controllers, services, routes, and configuration directories. The models define the core entities and their relationships. Controllers orchestrate requests and integrate services. Services encapsulate domain logic such as risk scoring and baseline computation. Routes define access-controlled endpoints. Configuration manages database connectivity. Utility modules provide audit logging and Pydantic data schemes for validation.

```mermaid
graph TB
subgraph "Models"
HR["HealthRecord.js"]
BL["Baseline.js"]
US["User.js"]
WD["WearableData.js"]
AL["Alert.js"]
end
subgraph "Controllers"
HC["healthController.js"]
end
subgraph "Services"
BS["baselineService.js"]
MLS["mlService.js"]
AZ["analyzer.py"]
end
subgraph "Routes"
HRoutes["healthRoutes.js"]
end
subgraph "Config"
DB["database.js"]
end
subgraph "Utils"
AUD["auditLogger.js"]
SCHEMES["schemes.py"]
end
HC --> HR
HC --> BS
HC --> MLS
HC --> AUD
BS --> HR
BS --> BL
HC --> AL
HC --> WD
HC --> US
HRoutes --> HC
DB --> HR
DB --> BL
DB --> US
DB --> WD
DB --> AL
```

**Diagram sources**
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)
- [database.js:1-20](file://backend/config/database.js#L1-L20)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [schemes.py:1-25](file://backend/schemes.py#L1-L25)

**Section sources**
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [database.js:1-20](file://backend/config/database.js#L1-L20)

## Core Components
This section documents the primary data entities and their roles in health data management.

- HealthRecord: Captures patient health snapshots including vitals, labs, wearables, lifestyle, symptoms, diagnosis, medications, notes, attachments, risk metrics, and AI analysis.
- Baseline: Stores patient-specific means and standard deviations for selected vital signs to enable deviation detection.
- User: Defines roles (patient, doctor, admin) and personal demographics used for access control and record association.
- WearableData: Time-series model capturing device-derived measurements for continuous monitoring.
- Alert: Records clinical alerts triggered by elevated risk scores or abnormal trends.

Key validation and constraints:
- ObjectId references enforce referential integrity between HealthRecord and User, and between Alert and Users.
- Enumerations constrain categorical fields (e.g., role, deviceType, alert type/category).
- Pre-save hooks calculate derived fields (e.g., BMI) to maintain data integrity.
- Timestamps track creation/update times for auditability.

**Section sources**
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)

## Architecture Overview
The health data lifecycle integrates ingestion, analysis, storage, and alerting. The controller orchestrates creation, retrieval, updates, and longitudinal analysis. Risk scoring is performed locally and optionally offloaded to a dedicated ML service endpoint. Baseline updates occur asynchronously to avoid blocking user operations. Alerts are generated when risk thresholds are met.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Router as "healthRoutes.js"
participant Controller as "healthController.js"
participant Model as "HealthRecord.js"
participant ML as "mlService.js"
participant BaseSvc as "baselineService.js"
participant BaseModel as "Baseline.js"
participant Alert as "Alert.js"
Client->>Router : "POST /api/health/records"
Router->>Controller : "createHealthRecord()"
Controller->>Model : "create(record)"
Controller->>ML : "analyzeHealthRecord(domains)"
ML-->>Controller : "riskScore, riskLevel, trend, factors, recommendations, confidence"
Controller->>Model : "update aiAnalysis, riskScore"
Controller->>BaseSvc : "updateBaseline(patientId)"
BaseSvc->>Model : "find recent records"
BaseSvc->>BaseModel : "findOneAndUpdate(baseline)"
alt "riskScore >= threshold"
Controller->>Alert : "evaluateAndCreateAlert(...)"
end
Controller-->>Client : "201 Created + HealthRecord"
```

**Diagram sources**
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)

## Detailed Component Analysis

### HealthRecord Entity
Structure and fields:
- Identity: patient and optional doctor references.
- Temporal: recordDate with default timestamp; timestamps enabled.
- Vitals: blood pressure (systolic/diastolic), heart rate, temperature, weight, height, calculated BMI, oxygen saturation.
- Labs: blood sugar, HbA1c, cholesterol (total, LDL, HDL, triglycerides), hemoglobin.
- Wearables: steps, sleep hours, stress score, air quality index, ambient temperature, humidity, altitude.
- Lifestyle: smoking status, diabetes status, family history, activity level.
- Symptoms: array of strings.
- Clinical: diagnosis, medications array (name, dosage, frequency, dates), notes.
- Attachments: array of file metadata.
- Analytics: riskScore range 0–100, AI analysis (risk level, score, trend, risk factors, recommendations, confidence).
- Hooks: BMI computed via pre-save hook using weight and height.

Validation and integrity:
- Enumerations for categorical fields.
- Derived field calculation ensures BMI consistency.
- Populated references for doctor/patient on retrieval.

```mermaid
erDiagram
HEALTHRECORD {
ObjectId _id PK
ObjectId patient FK
ObjectId doctor FK
date recordDate
number riskScore
jsonb aiAnalysis
}
USER {
ObjectId _id PK
string role
}
ALERT {
ObjectId _id PK
ObjectId patient FK
ObjectId doctor FK
}
BASELINE {
ObjectId _id PK
ObjectId patient FK
number sampleCount
date lastUpdated
}
WEARABLEDATA {
ObjectId _id PK
ObjectId patient FK
date timestamp
}
HEALTHRECORD }o--|| USER : "patient"
HEALTHRECORD }o--|| USER : "doctor"
ALERT }o--|| USER : "patient"
ALERT }o--|| USER : "doctor"
BASELINE ||--|| USER : "patient"
WEARABLEDATA }o--|| USER : "patient"
```

**Diagram sources**
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)

**Section sources**
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)

### Baseline Model and Deviation Detection
Purpose:
- Maintain patient-specific baselines for heart rate, systolic, diastolic, and oxygen saturation.
- Enable deviation detection to flag clinically significant changes.

Algorithm overview:
- Baseline computation aggregates recent vitals and computes mean and standard deviation per parameter.
- Deviation classification uses Z-score thresholds to categorize stability vs. moderate/significant deviations.

```mermaid
flowchart TD
Start(["Compute Baseline"]) --> Fetch["Fetch recent HealthRecord vitals<br/>for patient"]
Fetch --> Enough{"Enough samples (≥3)?"}
Enough --> |No| ReturnNone["Return None"]
Enough --> |Yes| Split["Split into arrays:<br/>HR, Sys, Dia, SpO2"]
Split --> Calc["Compute mean and std per parameter"]
Calc --> Store["Store in Baseline document<br/>(sampleCount, lastUpdated)"]
Store --> End(["Done"])
DeviationStart(["Check Deviation"]) --> LoadBL["Load patient baseline"]
LoadBL --> Param{"Parameter present<br/>and baseline exists?"}
Param --> |No| Stable["Mark as stable"]
Param --> |Yes| ZCalc["Compute Z = |current - mean| / std"]
ZCalc --> Classify{"Z-score thresholds"}
Classify --> |<1| Stable
Classify --> |<2| Moderate["Moderate deviation"]
Classify --> |≥2| Significant["Significant deviation"]
```

**Diagram sources**
- [baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)

**Section sources**
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)

### Risk Scoring Engine (mlService)
The risk scoring engine consolidates multiple domains (vitals, labs, lifestyle, wearables) into a single cardiovascular risk assessment. It applies evidence-aligned thresholds to derive a normalized risk score and risk level, while generating actionable recommendations and trend insights. Confidence is derived from available data completeness.

Processing logic highlights:
- Blood pressure thresholds drive highest weight risk contributions.
- Cholesterol and lipids contribute risk with LDL/HDL balance adjustments.
- Heart rate extremes and hypoxemia are weighted heavily.
- BMI categories influence risk with diminishing returns at extreme values.
- Diabetes status and pre-diabetes states are incorporated with appropriate thresholds.
- Smoking and family history add risk modifiers.
- Activity, sleep, stress, AQI, altitude, and ambient temperature introduce environmental and behavioral modifiers.
- Final risk is capped to 0–100 and classified into risk bands.
- Trend detection augments risk interpretation with critical spikes or sustained elevation.

```mermaid
flowchart TD
In(["Health Record Domains"]) --> BP["Blood Pressure"]
In --> Chol["Cholesterol & Lipids"]
In --> HR["Heart Rate"]
In --> SpO2["Oxygen Saturation"]
In --> BMI["BMI"]
In --> Glu["Glucose & HbA1c"]
In --> Smoke["Smoking Status"]
In --> FH["Family History"]
In --> Steps["Activity (Steps)"]
In --> Sleep["Sleep Hours"]
In --> Stress["Stress Score"]
In --> AQI["Air Quality Index"]
In --> Alt["Altitude & Temperature"]
BP --> ScoreBP["Score Contribution"]
Chol --> ScoreChol["Score Contribution"]
HR --> ScoreHR["Score Contribution"]
SpO2 --> ScoreSpO2["Score Contribution"]
BMI --> ScoreBMI["Score Contribution"]
Glu --> ScoreGlu["Score Contribution"]
Smoke --> ScoreSmoke["Score Contribution"]
FH --> ScoreFH["Score Contribution"]
Steps --> ScoreSteps["Score Contribution"]
Sleep --> ScoreSleep["Score Contribution"]
Stress --> ScoreStress["Score Contribution"]
AQI --> ScoreAQI["Score Contribution"]
Alt --> ScoreAlt["Score Contribution"]
ScoreBP --> Sum["Aggregate Score"]
ScoreChol --> Sum
ScoreHR --> Sum
ScoreSpO2 --> Sum
ScoreBMI --> Sum
ScoreGlu --> Sum
ScoreSmoke --> Sum
ScoreFH --> Sum
ScoreSteps --> Sum
ScoreSleep --> Sum
ScoreStress --> Sum
ScoreAQI --> Sum
ScoreAlt --> Sum
Sum --> Cap["Cap to 0..100"]
Cap --> Level["Risk Level Classification"]
Level --> Factors["Risk Factors Detected"]
Level --> Recs["Recommendations"]
Level --> Trend["Trend Detected"]
Level --> Conf["Confidence (data completeness)"]
```

**Diagram sources**
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)

**Section sources**
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)

### Data Access Patterns and Workflows
- Creation: POST /api/health/records assigns patient/doctor context, persists record, runs AI analysis, updates riskScore, logs audit, triggers baseline update, and evaluates alerts if needed.
- Retrieval: GET /api/health/records lists records for the requester’s patient or queried patientId, sorted by recency; GET /api/health/records/:id fetches a single record with populated user references.
- Updates: PUT /api/health/records/:id allows authorized updates and recalculates baseline.
- Longitudinal analysis: GET /api/health/analysis/longitudinal/:patientId queries records within optional date range and forwards to ML service for advanced trend analysis.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Router as "healthRoutes.js"
participant Controller as "healthController.js"
participant Model as "HealthRecord.js"
participant ML as "mlService.js"
Client->>Router : "GET /api/health/records?patientId=..."
Router->>Controller : "getHealthRecords()"
Controller->>Model : "find({ patient })"
Model-->>Controller : "records[]"
Controller-->>Client : "200 OK + records"
Client->>Router : "GET /api/health/analysis/longitudinal/ : patientId?startDate&endDate"
Router->>Controller : "getLongitudinalAnalysis()"
Controller->>Model : "find({ patient, recordDate })"
Controller->>ML : "POST /api/longitudinal-analysis"
ML-->>Controller : "analysis response"
Controller-->>Client : "200 OK + records + analysis"
```

**Diagram sources**
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)

**Section sources**
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)

### Data Validation Rules and Business Constraints
- Enumerations: role, deviceType, alert type/category, lifestyle fields.
- Required fields: patient reference; optional doctor reference; timestamps auto-generated.
- Derived fields: BMI computed from weight and height; riskScore constrained to 0–100 in schema; AI analysis includes bounded confidence.
- Referential integrity: ObjectId references to User for patient/doctor; Alert metadata links to HealthRecord.
- Population on read: controllers populate user references for display and auditability.

**Section sources**
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)

### Database Schema and Indexing Strategies
Entity relationships:
- HealthRecord belongs to User (patient and optional doctor).
- Alert belongs to User (patient and optional doctor) and optionally references HealthRecord.
- Baseline belongs to User and stores aggregated vitals statistics.
- WearableData is time-series optimized with timestamp and patient metadata.

Indexing recommendations:
- Compound index on HealthRecord: { patient: 1, recordDate: -1 } to accelerate chronological queries and pagination.
- Index on Baseline: { patient: 1 } to ensure uniqueness and fast lookup.
- Index on Alert: { patient: 1, createdAt: -1 } for unread alerts and recent-first retrieval.
- Time-series index on WearableData: { timestamp: 1, patient: 1 } granular by minutes for efficient slicing and aggregation.

Query optimization patterns:
- Projection of frequently accessed fields (recordDate, vitals, labResults) for longitudinal views.
- Sorting by recordDate for trend analysis and risk trajectory visualization.
- Aggregation of recent records for baseline recomputation.

**Section sources**
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)

### Data Lifecycle Management
Retention and archival:
- Retain HealthRecord indefinitely with periodic anonymization for research after consent expiration.
- Archive WearableData older than 2 years to cold storage; retain 18 months of high-frequency series for trend analysis.
- Secure deletion: purge HealthRecord and associated Alerts after legal retention period; anonymize personally identifiable attributes before archival.

Audit and compliance:
- Audit logs capture user actions, IP addresses, and user agents; store minimal PII and avoid logging sensitive fields.
- HIPAA-safe identifiers: de-identify data prior to analytics; encrypt at rest and in transit; restrict access via RBAC.

Access control:
- Roles: patient, doctor, admin; endpoints enforce authorization (protect + authorize).
- Patient-only access to own records; doctors can access assigned patients’ records; admins for oversight.

**Section sources**
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [User.js:1-71](file://backend/models/User.js#L1-L71)

### Privacy, Security, and HIPAA Considerations
- Data minimization: collect only necessary fields; remove sensitive fields from non-essential queries.
- Encryption: enforce TLS for transport; encrypt sensitive collections at rest.
- Access logging: maintain audit trails without storing sensitive payloads.
- Consent and transparency: display data usage policies; allow opt-outs for analytics.
- De-identification: remove direct identifiers (names, addresses) and quasi-identifiers (geolocation) before analytics.

**Section sources**
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)

### Data Migration and Version Management
- Schema migrations: use Mongoose schema versioning; add version fields to documents; implement backward-compatible parsing in services.
- Data transformation: during upgrades, recompute derived fields (e.g., BMI) and re-run risk scoring for historical records.
- API versioning: prefix routes (/api/v1/health/...) to decouple client evolution from schema changes.
- Pydantic models: define strict input schemas for ML endpoints to ensure consistent data formats across versions.

**Section sources**
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [schemes.py:1-25](file://backend/schemes.py#L1-L25)

## Dependency Analysis
The following diagram maps module-level dependencies among core components.

```mermaid
graph LR
HC["healthController.js"] --> HR["HealthRecord.js"]
HC --> BS["baselineService.js"]
HC --> MLS["mlService.js"]
HC --> AUD["auditLogger.js"]
BS --> HR
BS --> BL["Baseline.js"]
HC --> AL["Alert.js"]
HC --> WD["WearableData.js"]
HC --> US["User.js"]
HRoutes["healthRoutes.js"] --> HC
DB["database.js"] --> HR
DB --> BL
DB --> US
DB --> WD
DB --> AL
AZ["analyzer.py"] --> BM["baseline_model.py"]
AZ --> DM["deviation_model.py"]
```

**Diagram sources**
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)
- [database.js:1-20](file://backend/config/database.js#L1-L20)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)

**Section sources**
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)

## Performance Considerations
- Asynchronous baseline updates: triggered post-create/update to avoid blocking response times.
- Time-series optimization: WearableData configured for time-series granularity to improve slicing and aggregation.
- Pagination and projections: retrieve only required fields for list views; sort by recordDate for efficient timeline rendering.
- Caching strategies: cache recent risk summaries and frequent queries (e.g., latest record per patient) in Redis; invalidate on write.
- Batch processing: aggregate recent records for baseline recomputation; cap batch size to prevent memory pressure.
- Network timeouts: ML service calls use timeouts to prevent slow queries from impacting UX.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Baseline not updating: verify recent records exist and vitals are numeric; confirm baselineService limit and filtering logic.
- Risk score anomalies: inspect missing domains in input; ensure derived fields (e.g., BMI) are computed before scoring.
- Audit logging failures: audit errors are non-blocking; verify NODE_ENV and console output in development.
- Database connectivity: connection errors exit in production; ensure environment variables are set and retry logic is implemented.

**Section sources**
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [database.js:1-20](file://backend/config/database.js#L1-L20)

## Conclusion
The Cardio Sentinel health data management layer provides a robust, extensible foundation for capturing, analyzing, and governing health information. The HealthRecord schema comprehensively captures clinical and lifestyle data, while the Baseline model and deviation detection algorithms enable personalized monitoring. Risk scoring aligns with established guidelines, and access control, audit logging, and HIPAA-focused design ensure compliance. With proper indexing, caching, and lifecycle management, the system scales to large datasets while maintaining data integrity and privacy.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Endpoint Reference
- POST /api/health/records: Create health record (authorized: patient/doctor)
- GET /api/health/records: List records (authorized: patient/doctor)
- GET /api/health/records/:id: Retrieve record (authorized: patient/doctor)
- PUT /api/health/records/:id: Update record (authorized: doctor)
- GET /api/health/analysis/longitudinal/:patientId: Longitudinal analysis (authorized: patient/doctor)

**Section sources**
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)