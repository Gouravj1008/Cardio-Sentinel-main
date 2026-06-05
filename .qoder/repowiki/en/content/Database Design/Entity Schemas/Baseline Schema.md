# Baseline Schema

<cite>
**Referenced Files in This Document**
- [Baseline.js](file://backend/models/Baseline.js)
- [HealthRecord.js](file://backend/models/HealthRecord.js)
- [User.js](file://backend/models/User.js)
- [baselineService.js](file://backend/services/baselineService.js)
- [healthController.js](file://backend/controllers/healthController.js)
- [healthRoutes.js](file://backend/routes/healthRoutes.js)
- [mlService.js](file://backend/services/mlService.js)
- [baseline_model.py](file://backend/models/baseline_model.py)
- [deviation_model.py](file://backend/models/deviation_model.py)
- [analyzer.py](file://backend/services/analyzer.py)
- [auditLogger.js](file://backend/utils/auditLogger.js)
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
This document describes the Baseline schema model and its ecosystem within the CardioSentinel system. It explains how patient-specific health baselines are established from recent health records, how they are integrated with risk scoring and deviation detection, and how updates are triggered by new data. It also outlines the relationships with HealthRecord and User models, and highlights the current scope of baseline statistics (mean and standard deviation), while noting where extended statistics (percentiles, confidence intervals, validity periods) are defined in the system design but not yet implemented in the current codebase.

## Project Structure
The baseline functionality spans backend models, services, controllers, and Python-based ML models. The primary files involved are:
- Models: Baseline, HealthRecord, User
- Services: baselineService, mlService, analyzer
- Controllers and Routes: healthController, healthRoutes
- ML models: baseline_model.py, deviation_model.py
- Utilities: auditLogger

```mermaid
graph TB
subgraph "Backend"
U["User Model"]
HR["HealthRecord Model"]
BL["Baseline Model"]
BS["baselineService.js"]
HC["healthController.js"]
HRoutes["healthRoutes.js"]
MLS["mlService.js"]
AUD["auditLogger.js"]
end
subgraph "ML Service"
BM["baseline_model.py"]
DM["deviation_model.py"]
AN["analyzer.py"]
end
HC --> BS
BS --> BL
BS --> HR
HC --> MLS
HC --> AUD
HC --> HR
HR --> HR
HR --> U
BL --> U
AN --> BM
AN --> DM
```

**Diagram sources**
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [HealthRecord.js:4-98](file://backend/models/HealthRecord.js#L4-L98)
- [Baseline.js:3-36](file://backend/models/Baseline.js#L3-L36)
- [User.js:5-70](file://backend/models/User.js#L5-L70)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baseline_model.py:3-26](file://backend/models/baseline_model.py#L3-L26)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)

**Section sources**
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [HealthRecord.js:4-98](file://backend/models/HealthRecord.js#L4-L98)
- [Baseline.js:3-36](file://backend/models/Baseline.js#L3-L36)
- [User.js:5-70](file://backend/models/User.js#L5-L70)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baseline_model.py:3-26](file://backend/models/baseline_model.py#L3-L26)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)

## Core Components
- Baseline model: Stores patient-specific means and standard deviations for selected vitals, plus sample count and last updated timestamp. It references a User as the patient.
- HealthRecord model: Captures patient health measurements and lab/lifestyle/wearable data. It references a User as the patient and optionally as the doctor.
- baselineService: Computes baseline statistics from recent HealthRecord entries and persists them to the Baseline collection.
- healthController: Creates HealthRecord entries, triggers ML risk analysis, writes audit logs, and initiates baseline updates.
- ML service: Provides risk scoring and trend analysis from health record data.
- Python ML models: Baseline computation and deviation detection used by the analyzer orchestration.

Key baseline statistics currently implemented:
- Mean and Standard Deviation per vital (heart rate, systolic, diastolic, oxygen saturation)
- Sample count reflecting the number of recent records used
- Last updated timestamp

Planned or documented baseline fields (not yet implemented in code):
- Period boundaries (calculatedFrom, calculatedTo)
- Validity period markers
- Percentile ranges and confidence intervals

**Section sources**
- [Baseline.js:3-36](file://backend/models/Baseline.js#L3-L36)
- [HealthRecord.js:4-98](file://backend/models/HealthRecord.js#L4-L98)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baseline_model.py:3-26](file://backend/models/baseline_model.py#L3-L26)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [design.md:323-339](file://design.md#L323-L339)

## Architecture Overview
The baseline lifecycle integrates health data ingestion, risk scoring, and baseline maintenance:

```mermaid
sequenceDiagram
participant Client as "Client"
participant Routes as "healthRoutes.js"
participant Controller as "healthController.js"
participant Record as "HealthRecord Model"
participant ML as "mlService.js"
participant Audit as "auditLogger.js"
participant BasSvc as "baselineService.js"
participant Base as "Baseline Model"
Client->>Routes : POST /api/health/records
Routes->>Controller : createHealthRecord()
Controller->>Record : create(recordData)
Controller->>ML : analyzeHealthRecord(...)
ML-->>Controller : {riskScore, riskLevel, ...}
Controller->>Record : save(aiAnalysis, riskScore)
Controller->>Audit : logAudit(...)
Controller->>BasSvc : updateBaseline(patientId) [non-blocking]
BasSvc->>Record : find({patient}) sorted by recordDate, limit 20
BasSvc->>Base : findOneAndUpdate({patient}, {vitals, sampleCount, lastUpdated})
Controller-->>Client : {success : true, data : healthRecord}
```

**Diagram sources**
- [healthRoutes.js:14-16](file://backend/routes/healthRoutes.js#L14-L16)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [HealthRecord.js:4-98](file://backend/models/HealthRecord.js#L4-L98)
- [Baseline.js:3-36](file://backend/models/Baseline.js#L3-L36)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [auditLogger.js:7-47](file://backend/utils/auditLogger.js#L7-L47)

## Detailed Component Analysis

### Baseline Model
The Baseline schema defines:
- patient: ObjectId referencing User, unique per patient
- vitals: nested fields for heartRate, systolic, diastolic, oxygenSaturation, each with mean and std
- sampleCount: number of records used to compute the baseline
- lastUpdated: timestamp of last baseline update

```mermaid
classDiagram
class Baseline {
+ObjectId patient
+object vitals
+number sampleCount
+date lastUpdated
}
class User {
+string name
+string email
+string role
}
Baseline --> User : "references"
```

**Diagram sources**
- [Baseline.js:3-36](file://backend/models/Baseline.js#L3-L36)
- [User.js:5-70](file://backend/models/User.js#L5-L70)

**Section sources**
- [Baseline.js:3-36](file://backend/models/Baseline.js#L3-L36)

### HealthRecord Model
HealthRecord captures:
- Patient and optional doctor references
- recordDate and timestamps
- vitals: blood pressure, heart rate, temperature, weight, height, BMI, oxygen saturation
- labResults: blood sugar, HbA1c, cholesterol, hemoglobin
- wearable: steps, sleep hours, stress score, air quality, ambient conditions
- lifestyle: smoking status, diabetes status, family history, activity level
- symptoms, diagnosis, medications, notes, attachments
- riskScore and aiAnalysis fields

BMI is computed via a pre-save hook using weight and height.

**Section sources**
- [HealthRecord.js:4-98](file://backend/models/HealthRecord.js#L4-L98)

### baselineService
Responsibilities:
- Fetch recent HealthRecord entries for a patient (sorted by recordDate ascending, limited to a small window)
- Extract vitals of interest
- Compute mean and standard deviation per vital
- Upsert Baseline document with vitals, sampleCount, and lastUpdated

```mermaid
flowchart TD
Start(["updateBaseline(patientId)"]) --> Fetch["Fetch recent HealthRecord entries<br/>sorted by recordDate asc, limit N"]
Fetch --> Enough{"Enough records (≥3)?"}
Enough --> |No| EndNoop["Return (no update)"]
Enough --> |Yes| Extract["Extract vitals:<br/>heartRate, systolic, diastolic, oxygenSaturation"]
Extract --> Calc["Compute mean and std per vital"]
Calc --> Persist["findOneAndUpdate Baseline<br/>{vitals, sampleCount, lastUpdated}"]
Persist --> EndOk["Done"]
```

**Diagram sources**
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)

**Section sources**
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)

### healthController Integration
- On creating a HealthRecord, the controller:
  - Assigns patient and doctor
  - Calls ML service for risk analysis
  - Saves aiAnalysis and riskScore
  - Logs audit
  - Triggers baseline update (non-blocking)
  - Evaluates and creates alerts if risk threshold is met

- On updating a HealthRecord, it re-runs baseline update.

**Section sources**
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [healthController.js:184-214](file://backend/controllers/healthController.js#L184-L214)

### ML Risk Scoring and Trend Analysis
The ML service computes a cardiovascular risk score from vitals, labs, lifestyle, and wearable data, and returns risk level, trend, risk factors, recommendations, and confidence. This complements baseline-derived deviation detection.

**Section sources**
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)

### Python ML Models and Analyzer
- baseline_model.py: Computes mean and std per vital for a list of records
- deviation_model.py: Compares current value against baseline to classify deviation
- analyzer.py: Builds baseline from recent records and checks deviations for current record

These enable deeper deviation detection and can be integrated with the backend for richer analysis.

**Section sources**
- [baseline_model.py:3-26](file://backend/models/baseline_model.py#L3-L26)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)

### Relationship with User and HealthRecord
- Baseline.patient references User
- HealthRecord.patient and HealthRecord.doctor reference User
- baselineService reads HealthRecord to compute Baseline
- healthController orchestrates the end-to-end flow

```mermaid
erDiagram
USER {
ObjectId _id PK
string name
string email
string role
}
HEALTHRECORD {
ObjectId _id PK
ObjectId patient FK
ObjectId doctor FK
date recordDate
json vitals
json labResults
json wearable
json lifestyle
}
BASELINE {
ObjectId _id PK
ObjectId patient FK UK
json vitals
number sampleCount
date lastUpdated
}
USER ||--o{ HEALTHRECORD : "references as patient/doctor"
USER ||--o{ BASELINE : "references as patient"
```

**Diagram sources**
- [User.js:5-70](file://backend/models/User.js#L5-L70)
- [HealthRecord.js:4-98](file://backend/models/HealthRecord.js#L4-L98)
- [Baseline.js:3-36](file://backend/models/Baseline.js#L3-L36)

## Dependency Analysis
- healthController depends on HealthRecord model, mlService, auditLogger, and baselineService
- baselineService depends on HealthRecord and Baseline models
- analyzer depends on baseline_model and deviation_model
- Models define relationships via ObjectId references

```mermaid
graph LR
HC["healthController.js"] --> HR["HealthRecord.js"]
HC --> MLS["mlService.js"]
HC --> AUD["auditLogger.js"]
HC --> BS["baselineService.js"]
BS --> HR
BS --> BL["Baseline.js"]
AN["analyzer.py"] --> BM["baseline_model.py"]
AN --> DM["deviation_model.py"]
```

**Diagram sources**
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [HealthRecord.js:4-98](file://backend/models/HealthRecord.js#L4-L98)
- [Baseline.js:3-36](file://backend/models/Baseline.js#L3-L36)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)
- [baseline_model.py:3-26](file://backend/models/baseline_model.py#L3-L26)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)

**Section sources**
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)

## Performance Considerations
- Baseline computation fetches a small, recent window of HealthRecord entries and performs simple arithmetic; complexity is linear in the number of recent records.
- The baselineService limits fetched records to a small number, reducing computational overhead.
- Risk scoring in mlService is deterministic and lightweight.
- Consider adding database indexes on HealthRecord.patient and recordDate for efficient baseline queries.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and remedies:
- Baseline not updating:
  - Ensure sufficient recent records exist (threshold requires at least a minimum number)
  - Verify baselineService is invoked after creating/updating HealthRecord
  - Confirm patientId is correctly passed and matches HealthRecord.patient
- Missing vitals in baseline:
  - Only vitals with numeric values are included; missing values are filtered out
- Audit logging failures:
  - Audit logging is non-blocking; failures are logged and do not interrupt main flows
- Deviation detection:
  - If std is zero, deviation classification defaults to stable; ensure adequate variability in recent data

**Section sources**
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [auditLogger.js:7-47](file://backend/utils/auditLogger.js#L7-L47)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)

## Conclusion
The current baseline implementation establishes patient-specific means and standard deviations for key vitals using recent HealthRecord data. It integrates tightly with health record creation and updates, triggers ML risk analysis, and supports non-blocking baseline recomputation. While the system design documents include richer baseline features (period boundaries, percentiles, confidence intervals, validity periods), the current codebase focuses on mean and std with sample count and last updated timestamp. Extending the schema and service to include the planned fields would enhance clinical interpretability and longitudinal tracking.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Baseline Update Mechanisms
- Triggered automatically upon creating a new HealthRecord (non-blocking)
- Triggered upon updating an existing HealthRecord
- Uses a recent fixed-size window of records to compute statistics

**Section sources**
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [healthController.js:184-214](file://backend/controllers/healthController.js#L184-L214)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)

### Integration with Machine Learning Models
- Risk scoring pipeline: HealthRecord creation → ML analysis → riskScore and aiAnalysis → optional alert generation
- Deviation detection pipeline: Analyzer builds baseline from recent records → compares current vitals → classifies deviation

**Section sources**
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)

### Planned Baseline Fields (System Design)
- Period boundaries: calculatedFrom, calculatedTo
- Validity period markers
- Percentile ranges and confidence intervals

These are documented in the system design but not yet reflected in the current codebase.

**Section sources**
- [design.md:323-339](file://design.md#L323-L339)

### Sample Baseline Documents
Below are conceptual examples of baseline documents reflecting the implemented and planned fields. Replace placeholders with actual values.

- Minimal baseline (implemented fields)
  - patient: ObjectId
  - vitals: { heartRate: { mean: ..., std: ... }, systolic: { mean: ..., std: ... }, diastolic: { mean: ..., std: ... }, oxygenSaturation: { mean: ..., std: ... } }
  - sampleCount: number
  - lastUpdated: date

- Extended baseline (planned fields)
  - calculatedFrom: date
  - calculatedTo: date
  - vitals: { heartRate: { mean: ..., std: ..., p5: ..., p95: ..., ci95Lo: ..., ci95Hi: ... }, ... }
  - validityPeriod: { start: date, end: date }

[No sources needed since this section provides conceptual examples]

### Data Retention and Archiving Strategies
- Historical HealthRecord retention and archival are not explicitly defined in the referenced files. Consider implementing:
  - Time-based retention policies (e.g., retain records for N years)
  - Archival of older records to cold storage
  - Periodic pruning of extremely old baseline entries if needed
  - Compliance with healthcare data retention requirements

[No sources needed since this section provides general guidance]