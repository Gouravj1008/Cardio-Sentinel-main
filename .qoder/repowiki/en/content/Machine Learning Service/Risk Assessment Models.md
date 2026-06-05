# Risk Assessment Models

<cite>
**Referenced Files in This Document**
- [ml-models/models/risk_model.py](file://ml-models/models/risk_model.py)
- [ml-models/models/trend_model.py](file://ml-models/models/trend_model.py)
- [ml-models/services/analyzer.py](file://ml-models/services/analyzer.py)
- [ml-models/app/routes.py](file://ml-models/app/routes.py)
- [backend/services/mlService.js](file://backend/services/mlService.js)
- [backend/services/baselineService.js](file://backend/services/baselineService.js)
- [backend/services/analyzer.py](file://backend/services/analyzer.py)
- [backend/controllers/healthController.js](file://backend/controllers/healthController.js)
- [backend/routes/healthRoutes.js](file://backend/routes/healthRoutes.js)
- [backend/models/HealthRecord.js](file://backend/models/HealthRecord.js)
- [backend/models/Baseline.js](file://backend/models/Baseline.js)
- [backend/models/baseline_model.py](file://backend/models/baseline_model.py)
- [backend/models/deviation_model.py](file://backend/models/deviation_model.py)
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
This document describes the cardiovascular risk assessment models and algorithms implemented in the Cardio Sentinel system. It covers three primary model families:
- Baseline establishment model: builds individualized health baselines from historical data and computes summary statistics.
- Deviation detection model: compares current measurements against patient-specific baselines using standardized scores.
- Trend analysis model: detects long-term changes in key vital signs over time.

It also documents the broader ML pipeline that integrates these models with the backend, including data requirements, feature engineering, confidence estimation, and operational workflows. Guidance is included for interpretability, validation, tuning, and A/B testing.

## Project Structure
The risk modeling spans two primary areas:
- Backend service layer orchestrating ingestion, baseline computation, and alerting.
- ML microservice exposing endpoints for risk scoring and trend analysis.

```mermaid
graph TB
subgraph "Backend"
HC["healthController.js"]
HR["HealthRecord.js"]
BS["baselineService.js"]
ML["mlService.js"]
BR["Baseline.js"]
end
subgraph "ML Microservice"
MR["routes.py"]
MA["analyzer.py"]
RM["risk_model.py"]
TM["trend_model.py"]
end
HC --> ML
HC --> BS
BS --> BR
HC --> HR
HC --> MR
MR --> MA
MA --> RM
MA --> TM
```

**Diagram sources**
- [backend/controllers/healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [backend/services/mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [backend/services/baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [backend/models/HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [backend/models/Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [ml-models/app/routes.py:1-14](file://ml-models/app/routes.py#L1-L14)
- [ml-models/services/analyzer.py:1-27](file://ml-models/services/analyzer.py#L1-L27)
- [ml-models/models/risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [ml-models/models/trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)

**Section sources**
- [backend/controllers/healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [backend/routes/healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [ml-models/app/routes.py:1-14](file://ml-models/app/routes.py#L1-L14)

## Core Components
- Risk scoring engine (backend): Implements a composite, domain-weighted risk score aligned with WHO and ACC-AHA guidelines. It aggregates contributions from vital signs, labs, lifestyle, and wearables, caps the score, and produces a risk level and confidence estimate.
- Baseline builder (backend): Computes per-patient means and standard deviations for selected vitals over recent records.
- Deviation checker (backend): Applies a Z-score against the baseline to classify stability or deviation severity.
- Risk scoring engine (ML microservice): Lightweight rule-based risk scoring aligned with WHO guidelines.
- Trend detector (ML microservice): Linear trend detection on heart rate and systolic blood pressure sequences.

Key outputs include risk score, risk level, trend note, contributing factors, recommendations, and confidence.

**Section sources**
- [backend/services/mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [backend/services/baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [backend/models/baseline_model.py:3-26](file://backend/models/baseline_model.py#L3-L26)
- [backend/models/deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [ml-models/models/risk_model.py:3-40](file://ml-models/models/risk_model.py#L3-L40)
- [ml-models/models/trend_model.py:3-28](file://ml-models/models/trend_model.py#L3-L28)

## Architecture Overview
End-to-end flow:
- Health records are created and stored, with automatic BMI calculation.
- The backend triggers ML analysis and updates patient baselines asynchronously.
- The ML microservice exposes endpoints for single-record analysis and longitudinal trend detection.
- Results are returned to the client and alerts are triggered when risk thresholds are met.

```mermaid
sequenceDiagram
participant Client as "Client"
participant HC as "healthController.js"
participant ML as "mlService.js"
participant BS as "baselineService.js"
participant DB as "MongoDB"
Client->>HC : "POST /api/health/records"
HC->>HC : "Create HealthRecord"
HC->>ML : "analyzeHealthRecord(recordData)"
ML-->>HC : "{riskScore, riskLevel, trendDetected, riskFactors, recommendations, confidence}"
HC->>HC : "Persist aiAnalysis and riskScore"
HC->>BS : "updateBaseline(patientId)"
BS->>DB : "Upsert Baseline"
HC-->>Client : "201 Created with record"
```

**Diagram sources**
- [backend/controllers/healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [backend/services/mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [backend/services/baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [backend/models/HealthRecord.js:89-96](file://backend/models/HealthRecord.js#L89-L96)

## Detailed Component Analysis

### Baseline Establishment Model
Purpose:
- Build patient-specific baselines for heart rate, systolic/diastolic BP, and oxygen saturation using recent historical records.

Inputs:
- List of health records for a patient, sorted chronologically.

Processing:
- Extract numeric vitals from recent records.
- Compute mean and standard deviation per vital if sufficient samples exist.

Outputs:
- Baseline dictionary with mean and std for each vital.

```mermaid
flowchart TD
Start(["Start"]) --> Load["Load recent records"]
Load --> Extract["Extract vitals lists"]
Extract --> Enough{"Enough values (≥3)?"}
Enough --> |No| ReturnNone["Return None"]
Enough --> |Yes| MeanStd["Compute mean and std"]
MeanStd --> Return["Return baseline dict"]
```

**Diagram sources**
- [backend/models/baseline_model.py:3-26](file://backend/models/baseline_model.py#L3-L26)
- [backend/services/baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)

**Section sources**
- [backend/models/baseline_model.py:3-26](file://backend/models/baseline_model.py#L3-L26)
- [backend/services/baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [backend/models/Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)

### Deviation Detection Model
Purpose:
- Compare a single measurement against a patient’s baseline to assess stability or deviation severity.

Inputs:
- Current value and baseline (mean, std).

Processing:
- Compute absolute Z-score.
- Classify into categories based on thresholds.

Outputs:
- Stability classification string.

```mermaid
flowchart TD
Start(["Start"]) --> CheckBase{"Baseline exists?"}
CheckBase --> |No| ReturnNone["Return None"]
CheckBase --> |Yes| Z["Z = |current - mean| / std"]
Z --> StdZero{"std == 0?"}
StdZero --> |Yes| Stable["Return 'stable'"]
StdZero --> |No| Classify["Compare Z to thresholds"]
Classify --> Low["Z < 1 → 'stable'"]
Classify --> Medium["Z < 2 → 'moderate deviation'"]
Classify --> High["else → 'significant deviation'"]
```

**Diagram sources**
- [backend/models/deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [backend/services/analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)

**Section sources**
- [backend/models/deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [backend/services/analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)

### Trend Analysis Model
Purpose:
- Detect worsening or improving patterns in heart rate and systolic blood pressure over time.

Inputs:
- Chronological sequence of records containing vitals.

Processing:
- Fit linear trend on indices vs. values for qualifying vitals.
- Flag increasing trends if slopes exceed thresholds.

Outputs:
- List of trend descriptors.

```mermaid
flowchart TD
Start(["Start"]) --> Collect["Collect heartRate and systolic series"]
Collect --> Enough{"Series ≥ 3 points?"}
Enough --> |No| ReturnEmpty["Return []"]
Enough --> |Yes| FitHR["Fit polyfit on heartRate"]
FitHR --> CheckHR{"Slope > threshold?"}
CheckHR --> |Yes| AddHR["Add 'increasing HR trend'"]
CheckHR --> |No| SkipHR["Skip"]
AddHR --> FitBP["Fit polyfit on systolic"]
SkipHR --> FitBP
FitBP --> CheckBP{"Slope > threshold?"}
CheckBP --> |Yes| AddBP["Add 'worsening BP trend'"]
CheckBP --> |No| SkipBP["Skip"]
AddBP --> Return["Return trend list"]
SkipBP --> Return
```

**Diagram sources**
- [ml-models/models/trend_model.py:3-28](file://ml-models/models/trend_model.py#L3-L28)
- [ml-models/services/analyzer.py:20-26](file://ml-models/services/analyzer.py#L20-L26)

**Section sources**
- [ml-models/models/trend_model.py:3-28](file://ml-models/models/trend_model.py#L3-L28)
- [ml-models/services/analyzer.py:20-26](file://ml-models/services/analyzer.py#L20-L26)

### Risk Scoring Engine (Backend)
Purpose:
- Composite risk scoring aligned with WHO and ACC-AHA guidelines, incorporating multiple domains (vitals, labs, lifestyle, wearables).

Inputs:
- Vitals, lab results, lifestyle, and wearable data.

Processing:
- Domain-specific scoring rules with capped contributions.
- Aggregation with rounding and cap to 0–100.
- Risk level classification and confidence derived from data availability.

Outputs:
- riskScore, riskLevel, trendDetected, riskFactors, recommendations, confidence.

```mermaid
flowchart TD
Start(["Start"]) --> Parse["Parse vitals/labs/lifestyle/wearables"]
Parse --> Domains["Apply domain rules<br/>sum contributions"]
Domains --> Cap["Cap to 0..100 and round"]
Cap --> Level["Classify risk level"]
Level --> Trends["Derive trend note"]
Trends --> DataPoints["Count available data points"]
DataPoints --> Conf["Compute confidence"]
Conf --> Return["Return full analysis"]
```

**Diagram sources**
- [backend/services/mlService.js:5-149](file://backend/services/mlService.js#L5-L149)

**Section sources**
- [backend/services/mlService.js:5-149](file://backend/services/mlService.js#L5-L149)

### Risk Scoring Engine (ML Microservice)
Purpose:
- Lightweight rule-based risk scoring aligned with WHO guidelines for quick analysis.

Inputs:
- Vitals dictionary.

Processing:
- Apply thresholds for heart rate, oxygen saturation, BMI, and other simple measures.
- Aggregate score and return factors.

Outputs:
- riskScore, riskFactors, recommendations, confidence.

```mermaid
flowchart TD
Start(["Start"]) --> Read["Read vitals"]
Read --> Rules["Apply rule-based scoring"]
Rules --> Sum["Sum and cap"]
Sum --> Return["Return risk output"]
```

**Diagram sources**
- [ml-models/models/risk_model.py:3-40](file://ml-models/models/risk_model.py#L3-L40)
- [ml-models/services/analyzer.py:4-18](file://ml-models/services/analyzer.py#L4-L18)

**Section sources**
- [ml-models/models/risk_model.py:3-40](file://ml-models/models/risk_model.py#L3-L40)
- [ml-models/services/analyzer.py:4-18](file://ml-models/services/analyzer.py#L4-L18)

## Dependency Analysis
- Backend health controller depends on:
  - ML service for risk scoring.
  - Baseline service for updating patient-specific baselines.
  - MongoDB models for persistence.
- ML microservice routes depend on analyzer, which in turn depends on risk and trend models.
- Baseline model and deviation model are used by the backend analyzer service.

```mermaid
graph LR
HC["healthController.js"] --> ML["mlService.js"]
HC --> BS["baselineService.js"]
HC --> HR["HealthRecord.js"]
HC --> MR["routes.py"]
MR --> MA["analyzer.py"]
MA --> RM["risk_model.py"]
MA --> TM["trend_model.py"]
BS --> BR["Baseline.js"]
BA["backend services/analyzer.py"] --> BM["backend models/baseline_model.py"]
BA --> DM["backend models/deviation_model.py"]
```

**Diagram sources**
- [backend/controllers/healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [backend/services/mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [backend/services/baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [backend/models/HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [backend/models/Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [ml-models/app/routes.py:1-14](file://ml-models/app/routes.py#L1-L14)
- [ml-models/services/analyzer.py:1-27](file://ml-models/services/analyzer.py#L1-L27)
- [ml-models/models/risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [ml-models/models/trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)
- [backend/services/analyzer.py:1-19](file://backend/services/analyzer.py#L1-L19)
- [backend/models/baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [backend/models/deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)

**Section sources**
- [backend/routes/healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [backend/controllers/healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)

## Performance Considerations
- Data volume and freshness:
  - Baseline computation requires a minimum number of recent samples to be meaningful.
  - Trend detection benefits from at least three consecutive observations per series.
- Numerical stability:
  - Avoid division by zero when computing Z-scores; handle std=0 by treating as stable.
- Scalability:
  - Asynchronous baseline updates prevent blocking the main request path.
  - Longitudinal analysis is delegated to the ML microservice via HTTP.
- Confidence estimation:
  - Confidence increases with the number of available data points, providing uncertainty awareness.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Baseline not computed:
  - Ensure at least three valid vitals are present in recent records.
  - Verify baseline service runs and persists to the Baseline collection.
- Deviation returns None:
  - Indicates missing baseline; confirm baseline exists for the patient and the specific vital.
  - Confirm std is non-zero; otherwise, the series is considered stable.
- Trend list empty:
  - Requires at least three data points per series; ensure records are ordered and contain heart rate and/or systolic BP.
- Risk score unexpectedly low/high:
  - Review input data completeness and domain thresholds.
  - Confirm BMI is calculated and included when weight/height are provided.

**Section sources**
- [backend/services/baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [backend/models/Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [backend/models/deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [ml-models/models/trend_model.py:3-28](file://ml-models/models/trend_model.py#L3-L28)
- [backend/models/HealthRecord.js:89-96](file://backend/models/HealthRecord.js#L89-L96)

## Conclusion
The Cardio Sentinel system combines robust clinical-aligned risk scoring with practical baseline and trend detection mechanisms. The backend orchestrates ingestion, scoring, and baseline maintenance, while the ML microservice provides lightweight analysis for longitudinal insights. Together, these components enable actionable, individualized cardiovascular risk assessments with built-in confidence and interpretability signals.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Model Training Data Requirements
- Baseline establishment:
  - Minimum sample size per vital: 3–5 recent records.
  - Data types: numeric vitals (heart rate, BP, SpO2).
- Deviation detection:
  - Requires prior baseline statistics (mean, std) per vital.
- Trend analysis:
  - Minimum time series length: 3–5 observations.
  - Features: heart rate and/or systolic BP over time.

[No sources needed since this section provides general guidance]

### Feature Engineering Processes
- Derived features:
  - BMI computed from weight and height during save.
- Normalization:
  - Baseline Z-scores normalize current values against patient-specific means and standard deviations.
- Feature selection:
  - Risk scoring focuses on clinically relevant vitals, labs, lifestyle, and wearables.

**Section sources**
- [backend/models/HealthRecord.js:89-96](file://backend/models/HealthRecord.js#L89-L96)
- [backend/models/baseline_model.py:3-26](file://backend/models/baseline_model.py#L3-L26)
- [backend/models/deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)

### Cross-Validation and Evaluation
- Cross-validation:
  - Not implemented in current models; consider stratified temporal splits for trend detection and domain-wise partitions for risk scoring.
- Metrics:
  - Risk scoring: accuracy of risk level classification, calibration plots, confusion matrices.
  - Deviation detection: sensitivity/specificity for abnormal vs. stable classifications.
  - Trend detection: precision/recall for detecting true worsening/improving trends.

[No sources needed since this section provides general guidance]

### Interpretability and Validation
- Interpretability:
  - Risk scoring is rule-based and transparent; each contributing factor is tracked.
  - Trend detection uses simple linear fits; coefficients indicate direction and magnitude.
- Clinical validation:
  - Align thresholds with established guidelines (WHO, ACC-AHA).
  - Pilot studies with retrospective cohorts to assess discrimination and calibration.

[No sources needed since this section provides general guidance]

### Guidelines for Tuning, Hyperparameter Optimization, and A/B Testing
- Tuning:
  - Adjust thresholds for risk domains and trend detection slopes based on observed performance.
  - Calibrate confidence bounds using observed error rates.
- Hyperparameter optimization:
  - Grid/random search over domain weights and trend thresholds.
- A/B testing:
  - Randomly vary thresholds or scoring rules across cohorts.
  - Measure impact on downstream outcomes (alert fatigue, clinical actions).

[No sources needed since this section provides general guidance]