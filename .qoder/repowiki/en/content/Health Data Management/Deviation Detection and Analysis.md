# Deviation Detection and Analysis

<cite>
**Referenced Files in This Document**
- [deviation_model.py](file://backend/models/deviation_model.py)
- [analyzer.py](file://backend/services/analyzer.py)
- [baselineService.js](file://backend/services/baselineService.js)
- [Baseline.js](file://backend/models/Baseline.js)
- [healthController.js](file://backend/controllers/healthController.js)
- [healthRoutes.js](file://backend/routes/healthRoutes.js)
- [mlService.js](file://backend/services/mlService.js)
- [HealthRecord.js](file://backend/models/HealthRecord.js)
- [alertService.js](file://backend/services/alertService.js)
- [Alert.js](file://backend/models/Alert.js)
- [alertController.js](file://backend/controllers/alertController.js)
- [auditLogger.js](file://backend/utils/auditLogger.js)
- [main.py](file://ml-models/main.py)
- [risk_model.py](file://ml-models/models/risk_model.py)
- [trend_model.py](file://ml-models/models/trend_model.py)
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
This document explains the deviation detection and health analysis algorithms powering the Cardio Sentinel platform. It covers how current health metrics are compared against patient-specific baselines to identify abnormal patterns, how statistical methods and thresholds are applied, and how the system integrates the health controller with analysis services. It also documents alert triggering mechanisms, examples of deviation scenarios, and the relationship with machine learning models and automated risk assessment systems.

## Project Structure
The deviation and analysis pipeline spans backend services and models, alongside dedicated ML services and models. Key areas:
- Backend analysis and deviation detection: analyzer, deviation model, baseline service, and health controller
- Data models: HealthRecord, Baseline, Alert
- ML services and models: risk and trend detection
- Routes and controllers for health and alerts
- Audit logging for compliance

```mermaid
graph TB
subgraph "Backend"
HC["healthController.js"]
HR["HealthRecord.js"]
BS["baselineService.js"]
BM["Baseline.js"]
DM["deviation_model.py"]
AN["analyzer.py"]
MS["mlService.js"]
AS["alertService.js"]
AL["Alert.js"]
AC["alertController.js"]
AU["auditLogger.js"]
end
subgraph "ML Services"
MLPY["main.py"]
RISK["risk_model.py"]
TREND["trend_model.py"]
end
HC --> MS
HC --> BS
HC --> AS
BS --> BM
AN --> DM
HC --> HR
AS --> AL
AC --> AL
HC --> AU
MS --> HR
MLPY --> RISK
MLPY --> TREND
```

**Diagram sources**
- [healthController.js](file://backend/controllers/healthController.js)
- [HealthRecord.js](file://backend/models/HealthRecord.js)
- [baselineService.js](file://backend/services/baselineService.js)
- [Baseline.js](file://backend/models/Baseline.js)
- [deviation_model.py](file://backend/models/deviation_model.py)
- [analyzer.py](file://backend/services/analyzer.py)
- [mlService.js](file://backend/services/mlService.js)
- [alertService.js](file://backend/services/alertService.js)
- [Alert.js](file://backend/models/Alert.js)
- [alertController.js](file://backend/controllers/alertController.js)
- [auditLogger.js](file://backend/utils/auditLogger.js)
- [main.py](file://ml-models/main.py)
- [risk_model.py](file://ml-models/models/risk_model.py)
- [trend_model.py](file://ml-models/models/trend_model.py)

**Section sources**
- [healthRoutes.js](file://backend/routes/healthRoutes.js)
- [healthController.js](file://backend/controllers/healthController.js)
- [HealthRecord.js](file://backend/models/HealthRecord.js)
- [baselineService.js](file://backend/services/baselineService.js)
- [Baseline.js](file://backend/models/Baseline.js)
- [deviation_model.py](file://backend/models/deviation_model.py)
- [analyzer.py](file://backend/services/analyzer.py)
- [mlService.js](file://backend/services/mlService.js)
- [alertService.js](file://backend/services/alertService.js)
- [Alert.js](file://backend/models/Alert.js)
- [alertController.js](file://backend/controllers/alertController.js)
- [auditLogger.js](file://backend/utils/auditLogger.js)
- [main.py](file://ml-models/main.py)
- [risk_model.py](file://ml-models/models/risk_model.py)
- [trend_model.py](file://ml-models/models/trend_model.py)

## Core Components
- Deviation detection model: computes z-scores against baseline mean and standard deviation to classify stability or deviation severity.
- Analyzer service: builds patient-specific baselines and compares current vitals against them to produce deviation statuses.
- Baseline service: maintains per-patient baselines using recent health records.
- Health controller: orchestrates creation of health records, triggers ML risk analysis, updates baselines, and evaluates alerts.
- ML service: performs domain-aligned risk scoring across 14+ domains (WHO/AHA-aligned).
- Alerts and audit: automatic alert generation and audit logging for compliance.

**Section sources**
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)

## Architecture Overview
The system integrates real-time health record ingestion with two complementary analyses:
- Statistical deviation detection against patient-specific baselines
- Automated risk assessment via a domain-rich ML scoring engine

```mermaid
sequenceDiagram
participant Client as "Client"
participant HC as "healthController.js"
participant ML as "mlService.js"
participant BS as "baselineService.js"
participant DB as "MongoDB"
participant AS as "alertService.js"
Client->>HC : "POST /api/health/records"
HC->>DB : "Create HealthRecord"
HC->>ML : "analyzeHealthRecord(record)"
ML-->>HC : "riskScore, riskLevel, trendDetected"
HC->>DB : "Update HealthRecord.aiAnalysis, riskScore"
HC->>BS : "updateBaseline(patientId)"
BS->>DB : "Upsert Baseline"
HC->>AS : "evaluateAndCreateAlert(...)"
AS->>DB : "Create Alert"
HC-->>Client : "201 Created"
```

**Diagram sources**
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [HealthRecord.js:72-84](file://backend/models/HealthRecord.js#L72-L84)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)

## Detailed Component Analysis

### Deviation Detection Model
- Purpose: Compare a single metric against a baseline distribution to flag stability or deviation.
- Inputs: current value, baseline dictionary containing mean and std.
- Outputs: classification ("stable", "moderate deviation", "significant deviation") or None if baseline missing.
- Methodology: z-score computed as absolute difference from mean divided by standard deviation; thresholds at 1 and 2 standard deviations.

```mermaid
flowchart TD
Start(["check_deviation(current, baseline)"]) --> CheckBase{"Baseline exists?"}
CheckBase --> |No| ReturnNone["Return None"]
CheckBase --> |Yes| MeanStd["Load mean and std"]
MeanStd --> StdZero{"std == 0?"}
StdZero --> |Yes| Stable["Return 'stable'"]
StdZero --> |No| ZCalc["z = |current - mean| / std"]
ZCalc --> Thresh1{"z < 1?"}
Thresh1 --> |Yes| Stable2["Return 'stable'"]
Thresh1 --> |No| Thresh2{"z < 2?"}
Thresh2 --> |Yes| Mod["Return 'moderate deviation'"]
Thresh2 --> |No| Sig["Return 'significant deviation'"]
```

**Diagram sources**
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)

**Section sources**
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)

### Analyzer Service
- Purpose: Build a patient-specific baseline from recent records and compute deviations for key vitals.
- Inputs: array of historical records, current record.
- Vitals considered: heart rate, systolic, diastolic, oxygen saturation.
- Output: structured baselineStatus map and a clinical note.

```mermaid
flowchart TD
AStart(["analyze_with_baseline(records, current)"]) --> Build["Build baseline from records"]
Build --> Iterate["Iterate vitals keys"]
Iterate --> HasKey{"Key present in current vitals AND baseline?"}
HasKey --> |No| NextKey["Skip"]
HasKey --> |Yes| Deviation["check_deviation(current[key], baseline[key])"]
Deviation --> Store["Store result in deviations map"]
Store --> NextKey
NextKey --> Done["Return {baselineStatus, clinicalNote}"]
```

**Diagram sources**
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)

**Section sources**
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)

### Baseline Service and Model
- Purpose: Maintain a patient’s baseline vitals with mean and standard deviation derived from recent health records.
- Data model: stores per-patient means/stds, sample count, and last updated timestamp.
- Update policy: uses up to 20 latest records; requires at least 3 samples to compute statistics.

```mermaid
classDiagram
class Baseline {
+ObjectId patient
+map~string, map~string, number~~ vitals
+number sampleCount
+date lastUpdated
}
class BaselineService {
+updateBaseline(patientId) void
}
BaselineService --> Baseline : "find/insert/update"
```

**Diagram sources**
- [Baseline.js:3-36](file://backend/models/Baseline.js#L3-L36)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)

**Section sources**
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)

### Health Controller Integration
- On creation of a health record:
  - Invokes ML risk analysis and attaches results to the record.
  - Updates the patient baseline asynchronously.
  - Triggers alert evaluation when risk exceeds thresholds.
  - Logs audit events for compliance.

```mermaid
sequenceDiagram
participant C as "Client"
participant HC as "healthController.js"
participant ML as "mlService.js"
participant BS as "baselineService.js"
participant DB as "MongoDB"
participant AS as "alertService.js"
participant AU as "auditLogger.js"
C->>HC : "POST /api/health/records"
HC->>DB : "Create HealthRecord"
HC->>ML : "analyzeHealthRecord(...)"
ML-->>HC : "{riskScore, riskLevel, ...}"
HC->>DB : "Save aiAnalysis and riskScore"
HC->>BS : "updateBaseline(patientId)"
HC->>AU : "logAudit(...)"
HC->>AS : "evaluateAndCreateAlert(...)"
AS->>DB : "Create Alert"
HC-->>C : "201 Created"
```

**Diagram sources**
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)
- [auditLogger.js:7-42](file://backend/utils/auditLogger.js#L7-L42)

**Section sources**
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [HealthRecord.js:72-84](file://backend/models/HealthRecord.js#L72-L84)

### Machine Learning Risk Assessment
- Purpose: Compute a comprehensive cardiovascular risk score aligned with WHO and ACC-AHA guidelines.
- Domains covered: blood pressure, cholesterol, heart rate, oxygen saturation, BMI, glucose/diabetes, smoking, family history, activity/sleep/stress, air quality, altitude/temperature.
- Scoring: bounded to 0–100 with risk level categorization; includes trend detection and confidence estimation.

```mermaid
flowchart TD
MStart(["analyzeHealthRecord(recordData)"]) --> Extract["Extract vitals, labs, lifestyle, wearable"]
Extract --> BP["Blood pressure scoring (max ~25)"]
Extract --> Chol["Cholesterol scoring (max ~20)"]
Extract --> HR["Heart rate scoring (max ~20)"]
Extract --> SpO2["Oxygen saturation scoring (max ~20)"]
Extract --> BMI["BMI scoring (max ~15)"]
Extract --> Glu["Glucose/diabetes scoring (max ~20)"]
Extract --> Smoke["Smoking scoring (max ~20)"]
Extract --> FH["Family history scoring (max ~15)"]
Extract --> Act["Activity scoring (max ~15)"]
Extract --> Sleep["Sleep scoring (max ~8)"]
Extract --> Stress["Stress scoring (max ~10)"]
Extract --> AQI["Air quality scoring (max ~10)"]
Extract --> Env["Altitude/temperature scoring (max ~5)"]
BP --> Sum["Sum all contributions"]
Chol --> Sum
HR --> Sum
SpO2 --> Sum
BMI --> Sum
Glu --> Sum
Smoke --> Sum
FH --> Sum
Act --> Sum
Sleep --> Sum
Stress --> Sum
AQI --> Sum
Env --> Sum
Sum --> Cap["Cap to 0..100 and round"]
Cap --> Level["Map to risk level"]
Level --> Trend["Derive trendDetected"]
Trend --> Confidence["Compute confidence"]
Confidence --> Return["Return {riskScore, riskLevel, trendDetected, riskFactors, recommendations, confidence}"]
```

**Diagram sources**
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)

**Section sources**
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)

### Alert Triggering and Management
- Purpose: Automatically generate alerts when risk scores exceed thresholds and allow doctors to manage them.
- Thresholds: critical (≥80), warning (≥60), info (≥40).
- Alert categories: risk-detection; includes metadata for traceability.

```mermaid
flowchart TD
AStart(["evaluateAndCreateAlert(params)"]) --> Check{"Has aiAnalysis and riskScore?"}
Check --> |No| Exit["Return"]
Check --> |Yes| Decide{"riskScore thresholds"}
Decide --> |>=80| Crit["severity=critical<br/>title/caption/actionRequired=true"]
Decide --> |>=60| Warn["severity=warning<br/>title/caption/actionRequired=true"]
Decide --> |>=40| Info["severity=info<br/>title/caption/actionRequired=false"]
Decide --> |<40| Low["severity=info<br/>title='Mild deviation'<br/>actionRequired=false"]
Crit --> Create["Create Alert with metadata"]
Warn --> Create
Info --> Create
Low --> Create
Create --> Done["Done"]
```

**Diagram sources**
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)

**Section sources**
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [alertController.js:8-44](file://backend/controllers/alertController.js#L8-L44)

### Longitudinal Analysis Integration
- The health controller supports longitudinal analysis by forwarding records to an ML service endpoint and returning combined results.
- This enables trend detection across time series of vitals.

```mermaid
sequenceDiagram
participant Client as "Client"
participant HC as "healthController.js"
participant ML as "ML Service (external)"
Client->>HC : "GET /api/health/analysis/longitudinal/ : patientId"
HC->>ML : "POST /api/longitudinal-analysis {patientId, records}"
ML-->>HC : "analysis response"
HC-->>Client : "{records, analysis}"
```

**Diagram sources**
- [healthController.js:112-149](file://backend/controllers/healthController.js#L112-L149)

**Section sources**
- [healthController.js:112-149](file://backend/controllers/healthController.js#L112-L149)

### ML Models and Services
- Standalone ML service entry point and models:
  - Risk model: rule-based calculation of cardio risk from vitals.
  - Trend model: detects increasing trends in heart rate and systolic blood pressure using linear fit.
- These complement the primary risk scoring in the backend ML service.

**Section sources**
- [main.py:1-8](file://ml-models/main.py#L1-L8)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)

## Dependency Analysis
- Controllers depend on services and models to orchestrate health record lifecycle, risk analysis, and alerting.
- Analyzer depends on deviation model and baseline service to compute deviations.
- ML service encapsulates domain logic and is invoked by the health controller.
- Alerts and audit logs are side effects triggered by controller actions.

```mermaid
graph LR
HC["healthController.js"] --> ML["mlService.js"]
HC --> BS["baselineService.js"]
HC --> AS["alertService.js"]
AN["analyzer.py"] --> DM["deviation_model.py"]
BS --> BM["Baseline.js"]
HC --> HR["HealthRecord.js"]
AS --> AL["Alert.js"]
HC --> AU["auditLogger.js"]
```

**Diagram sources**
- [healthController.js:1-73](file://backend/controllers/healthController.js#L1-L73)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)
- [analyzer.py:1-2](file://backend/services/analyzer.py#L1-L2)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [Baseline.js:3-36](file://backend/models/Baseline.js#L3-L36)
- [HealthRecord.js:72-84](file://backend/models/HealthRecord.js#L72-L84)
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)
- [auditLogger.js:7-42](file://backend/utils/auditLogger.js#L7-L42)

**Section sources**
- [healthController.js:1-73](file://backend/controllers/healthController.js#L1-L73)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)

## Performance Considerations
- Baseline computation: Uses a capped window of recent records and simple mean/std calculations; suitable for small-to-medium datasets.
- Deviation checks: Constant-time per vital; negligible overhead.
- ML scoring: Linear-time over domains; bounded constants; efficient for typical health record sizes.
- Asynchronous baseline updates: Prevent blocking of health record creation.
- Network latency: Longitudinal analysis calls external ML service; timeouts are configured to avoid blocking.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Baseline not updated:
  - Ensure sufficient recent records exist; baseline requires at least three samples.
  - Verify baseline update is invoked after record creation or updates.
- Deviation returns None:
  - Indicates missing baseline; confirm baseline exists for the patient and the specific vital.
- Alerts not generated:
  - Confirm risk score thresholds and that evaluateAndCreateAlert receives aiAnalysis with riskScore.
- Audit logs not persisted:
  - Audit logging writes to console in development; production persistence is configurable.

**Section sources**
- [baselineService.js:9-26](file://backend/services/baselineService.js#L9-L26)
- [deviation_model.py:2-3](file://backend/models/deviation_model.py#L2-L3)
- [alertService.js:12-18](file://backend/services/alertService.js#L12-L18)
- [auditLogger.js:35-42](file://backend/utils/auditLogger.js#L35-L42)

## Conclusion
The platform combines statistical deviation detection against patient-specific baselines with a comprehensive ML-driven risk assessment to enable early identification of concerning trends. The health controller coordinates ingestion, analysis, baseline maintenance, and alerting, while the ML models support rule-based and trend-based insights. Together, these components provide a robust foundation for real-time health monitoring and automated risk evaluation.