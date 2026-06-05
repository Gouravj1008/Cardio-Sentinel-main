# Baseline Establishment Service

<cite>
**Referenced Files in This Document**
- [Baseline.js](file://backend/models/Baseline.js)
- [HealthRecord.js](file://backend/models/HealthRecord.js)
- [baselineService.js](file://backend/services/baselineService.js)
- [baseline_model.py](file://backend/models/baseline_model.py)
- [deviation_model.py](file://backend/models/deviation_model.py)
- [analyzer.py](file://backend/services/analyzer.py)
- [healthController.js](file://backend/controllers/healthController.js)
- [healthRoutes.js](file://backend/routes/healthRoutes.js)
- [mlService.js](file://backend/services/mlService.js)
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

## Introduction
This document explains the Baseline Establishment Service responsible for building and maintaining patient-specific health baselines using historical data. It covers the Baseline model structure, baseline calculation algorithms, statistical parameters, and integration with the HealthRecord model. It also documents service functions for creating, updating, and retrieving baselines, along with workflows for real-time data processing, deviation detection, and validation processes.

## Project Structure
The baseline functionality spans JavaScript and Python components:
- MongoDB models define the Baseline and HealthRecord schemas.
- A Node.js service updates baselines from recent health records.
- Python models implement baseline computation and deviation detection.
- Controllers and routes orchestrate creation, retrieval, and analysis workflows.

```mermaid
graph TB
subgraph "Models"
BR["Baseline.js"]
HR["HealthRecord.js"]
end
subgraph "Services"
BS["baselineService.js"]
AN["analyzer.py"]
BM["baseline_model.py"]
DM["deviation_model.py"]
MLS["mlService.js"]
end
subgraph "Controllers/Routes"
HC["healthController.js"]
DR["healthRoutes.js"]
DOC["doctorController.js"]
end
HC --> BS
BS --> BR
BS --> HR
AN --> BM
AN --> DM
HC --> MLS
DOC --> HR
```

**Diagram sources**
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [doctorController.js:242-305](file://backend/controllers/doctorController.js#L242-L305)

**Section sources**
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [doctorController.js:242-305](file://backend/controllers/doctorController.js#L242-L305)

## Core Components
- Baseline model: Stores per-patient means and standard deviations for selected vital signs, plus sample count and last updated timestamp.
- HealthRecord model: Captures patient history including vitals, labs, wearables, and AI analysis.
- Baseline service: Aggregates recent health records and computes baseline statistics.
- Python baseline and deviation models: Provide robust baseline computation and deviation classification.
- Analyzer: Orchestrates baseline-based deviation checks against current vitals.
- Controllers and routes: Expose endpoints for creating and retrieving health records and initiating baseline updates.

Key capabilities:
- Build baselines from recent historical data.
- Update baselines asynchronously upon new records.
- Compute z-scores and classify deviations.
- Integrate with longitudinal analysis and risk scoring.

**Section sources**
- [Baseline.js:10-36](file://backend/models/Baseline.js#L10-L36)
- [HealthRecord.js:18-84](file://backend/models/HealthRecord.js#L18-L84)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [baseline_model.py:3-26](file://backend/models/baseline_model.py#L3-L26)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)

## Architecture Overview
The baseline pipeline integrates real-time health record ingestion with periodic baseline recomputation and deviation detection.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Routes as "healthRoutes.js"
participant Controller as "healthController.js"
participant Record as "HealthRecord.js"
participant ML as "mlService.js"
participant BasSvc as "baselineService.js"
participant Base as "Baseline.js"
Client->>Routes : "POST /api/health/records"
Routes->>Controller : "createHealthRecord()"
Controller->>Record : "create(recordData)"
Controller->>ML : "analyzeHealthRecord()"
Controller->>BasSvc : "updateBaseline(patientId)"
BasSvc->>Record : "find({patient}) sorted by recordDate"
BasSvc->>Base : "findOneAndUpdate({patient}, vitals, stats)"
Controller-->>Client : "201 Created + record"
```

**Diagram sources**
- [healthRoutes.js:14-16](file://backend/routes/healthRoutes.js#L14-L16)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)

## Detailed Component Analysis

### Baseline Model Structure
The Baseline document stores:
- patient: ObjectId referencing the User.
- vitals: Per-metric mean and standard deviation for heartRate, systolic, diastolic, and oxygenSaturation.
- sampleCount: Number of historical records used.
- lastUpdated: Timestamp of the last baseline update.

```mermaid
erDiagram
BASELINE {
ObjectId _id PK
ObjectId patient FK
Number vitals.heartRate.mean
Number vitals.heartRate.std
Number vitals.systolic.mean
Number vitals.systolic.std
Number vitals.diastolic.mean
Number vitals.diastolic.std
Number vitals.oxygenSaturation.mean
Number vitals.oxygenSaturation.std
Number sampleCount
Date lastUpdated
}
HEALTH_RECORD {
ObjectId _id PK
ObjectId patient FK
Date recordDate
Number vitals.heartRate
Number vitals.bloodPressure.systolic
Number vitals.bloodPressure.diastolic
Number vitals.oxygenSaturation
}
BASELINE }o--|| HEALTH_RECORD : "derived from"
```

**Diagram sources**
- [Baseline.js:3-36](file://backend/models/Baseline.js#L3-L36)
- [HealthRecord.js:4-84](file://backend/models/HealthRecord.js#L4-L84)

**Section sources**
- [Baseline.js:3-36](file://backend/models/Baseline.js#L3-L36)

### Baseline Calculation Algorithms
- Historical window: Up to 20 most recent records, sorted chronologically.
- Filtering: Only records with non-null values for target vitals are included.
- Statistics: Mean and population standard deviation computed per metric.
- Threshold: Baseline requires at least three samples; fewer samples yield no baseline for that metric.

```mermaid
flowchart TD
Start(["Start updateBaseline(patientId)"]) --> Fetch["Fetch up to 20 recent records<br/>sorted by recordDate asc"]
Fetch --> Enough{"Enough records (≥3)?"}
Enough --> |No| Stop["Exit without updating"]
Enough --> |Yes| Extract["Extract heartRate, systolic, diastolic, oxygenSaturation"]
Extract --> Filter["Filter out nulls per metric"]
Filter --> Compute{"Each metric ≥3 values?"}
Compute --> |No| Skip["Skip metric"]
Compute --> |Yes| Stats["Compute mean and std"]
Stats --> Upsert["Upsert Baseline with vitals, sampleCount, lastUpdated"]
Skip --> Upsert
Upsert --> Stop
```

**Diagram sources**
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)

**Section sources**
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)

### Statistical Parameters and Thresholds
- Metrics covered: heartRate, systolic, diastolic, oxygenSaturation.
- Confidence: Baseline considered only when sufficient samples are available.
- Deviation thresholds: z-score thresholds classify deviations as stable, moderate deviation, or significant deviation.

```mermaid
flowchart TD
A["Current value vs baseline"] --> B["Compute z = abs(current - mean) / std"]
B --> C{"std == 0?"}
C --> |Yes| Stable["Return 'stable'"]
C --> |No| D{"|z| < 1?"}
D --> |Yes| Stable
D --> |No| E{"|z| < 2?"}
E --> |Yes| Mod["Return 'moderate deviation'"]
E --> |No| Sig["Return 'significant deviation'"]
```

**Diagram sources**
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)

**Section sources**
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)

### Service Functions: Create, Update, Retrieve
- Create baseline: Triggered after creating a new health record; updates baseline asynchronously.
- Update baseline: Recompute from recent records; handles updates after record edits.
- Retrieve baseline: Accessible via downstream analysis; deviation checks use stored baseline.

```mermaid
sequenceDiagram
participant Controller as "healthController.js"
participant BasSvc as "baselineService.js"
participant Base as "Baseline.js"
participant Record as "HealthRecord.js"
Controller->>BasSvc : "updateBaseline(patientId)"
BasSvc->>Record : "find({patient}).sort(recordDate : 1).limit(20)"
BasSvc->>Base : "findOneAndUpdate({patient}, vitals, sampleCount, lastUpdated)"
Base-->>BasSvc : "Upserted document"
BasSvc-->>Controller : "Done"
```

**Diagram sources**
- [healthController.js:51-54](file://backend/controllers/healthController.js#L51-L54)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [Baseline.js:28-35](file://backend/models/Baseline.js#L28-L35)

**Section sources**
- [healthController.js:51-54](file://backend/controllers/healthController.js#L51-L54)
- [healthController.js:204-206](file://backend/controllers/healthController.js#L204-L206)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)

### Integration with HealthRecord and Real-Time Workflows
- Creation workflow: New health records trigger AI analysis and asynchronous baseline update.
- Update workflow: Edits to existing records recompute baseline.
- Longitudinal analysis: Uses ML service to analyze temporal trends; baseline deviations can inform alerts and recommendations.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Routes as "healthRoutes.js"
participant Controller as "healthController.js"
participant ML as "mlService.js"
participant Analyzer as "analyzer.py"
participant Baseline as "Baseline.js"
Client->>Routes : "GET /api/health/analysis/longitudinal/ : patientId"
Routes->>Controller : "getLongitudinalAnalysis()"
Controller->>Controller : "Fetch records (ordered)"
Controller->>ML : "POST /api/longitudinal-analysis"
ML-->>Controller : "Analysis response"
Controller-->>Client : "Records + analysis"
Note over Analyzer,Baseline : "Analyzer uses baseline_model.py and deviation_model.py"
```

**Diagram sources**
- [healthRoutes.js:22-26](file://backend/routes/healthRoutes.js#L22-L26)
- [healthController.js:112-149](file://backend/controllers/healthController.js#L112-L149)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)

**Section sources**
- [healthController.js:112-149](file://backend/controllers/healthController.js#L112-L149)
- [healthRoutes.js:22-26](file://backend/routes/healthRoutes.js#L22-L26)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)

### Examples of Baseline Calculations
- Heart rate: From up to 20 recent records, compute mean and std; baseline stored if ≥3 samples.
- Blood pressure: Both systolic and diastolic aggregated separately; baseline computed independently.
- Oxygen saturation: Aggregated independently; baseline used for deviation detection.
- Example workflow: After registering a new patient, a baseline record is created with typical values and AI-assigned risk level; subsequent real-world records update the baseline.

**Section sources**
- [baselineService.js:11-26](file://backend/services/baselineService.js#L11-L26)
- [baseline_model.py:11-26](file://backend/models/baseline_model.py#L11-L26)
- [doctorController.js:274-291](file://backend/controllers/doctorController.js#L274-L291)

### Seasonal Variations Handling
- Current implementation focuses on short-term baselines derived from recent records.
- Seasonal adjustments are not explicitly implemented; however, the system’s moving-window approach naturally adapts to changing conditions over time.

[No sources needed since this section provides general guidance]

### Baseline Validation Processes
- Minimum sample size: Baseline is not established until at least three samples are available for a metric.
- Stability checks: Zero standard deviation yields a “stable” classification.
- Deviation classification: Uses z-score thresholds to flag moderate or significant deviations.

**Section sources**
- [baselineService.js:9](file://backend/services/baselineService.js#L9)
- [deviation_model.py:8-18](file://backend/models/deviation_model.py#L8-L18)

## Dependency Analysis
- Node.js baseline service depends on HealthRecord for data and Baseline for persistence.
- Python analyzer depends on baseline_model.py and deviation_model.py for computations.
- Controllers depend on baselineService for updates and on mlService for risk scoring.
- Routes expose endpoints for creating and retrieving health records and longitudinal analysis.

```mermaid
graph LR
HR["HealthRecord.js"] --> BS["baselineService.js"]
BS --> BL["Baseline.js"]
AN["analyzer.py"] --> BM["baseline_model.py"]
AN --> DM["deviation_model.py"]
HC["healthController.js"] --> BS
HC --> MLS["mlService.js"]
DR["healthRoutes.js"] --> HC
DOC["doctorController.js"] --> HR
```

**Diagram sources**
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)
- [baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [doctorController.js:1-305](file://backend/controllers/doctorController.js#L1-L305)

**Section sources**
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)

## Performance Considerations
- Data window: Limiting to 20 recent records keeps computation lightweight.
- Asynchronous updates: Baseline recomputation runs after record creation to avoid blocking the API.
- Indexing recommendations: Ensure indexes on HealthRecord.patient and HealthRecord.recordDate to optimize sorting and filtering.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Baseline not updating:
  - Verify minimum sample size requirement (≥3).
  - Confirm recent records exist and contain non-null values for target vitals.
- Zero standard deviation:
  - Indicates stable baseline; deviation classification returns “stable.”
- Errors during baseline update:
  - Non-blocking update ensures API responses remain unaffected; check logs for failures.

**Section sources**
- [baselineService.js:9](file://backend/services/baselineService.js#L9)
- [deviation_model.py:8-18](file://backend/models/deviation_model.py#L8-L18)
- [healthController.js:51-54](file://backend/controllers/healthController.js#L51-L54)

## Conclusion
The Baseline Establishment Service builds patient-specific baselines from recent health records, enabling deviation detection and risk scoring. Its modular design integrates seamlessly with the HealthRecord model, real-time workflows, and downstream analysis services. While seasonal adjustments are not currently implemented, the moving-window approach supports adaptive baselines over time.