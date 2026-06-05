# Machine Learning Service

<cite>
**Referenced Files in This Document**
- [main.py](file://ml-models/main.py)
- [routes.py](file://ml-models/app/routes.py)
- [analyzer.py](file://ml-models/services/analyzer.py)
- [risk_model.py](file://ml-models/models/risk_model.py)
- [trend_model.py](file://ml-models/models/trend_model.py)
- [Dockerfile](file://ml-models/Dockerfile)
- [requirements.txt](file://ml-models/requirements.txt)
- [healthController.js](file://backend/controllers/healthController.js)
- [healthRoutes.js](file://backend/routes/healthRoutes.js)
- [mlService.js](file://backend/services/mlService.js)
- [analyzer.py](file://backend/services/analyzer.py)
- [baseline_model.py](file://backend/models/baseline_model.py)
- [deviation_model.py](file://backend/models/deviation_model.py)
- [server.js](file://backend/server.js)
- [docker-compose.yml](file://docker-compose.yml)
- [package.json](file://backend/package.json)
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
10. [Appendices](#appendices)

## Introduction
This document describes the machine learning service architecture and algorithms powering Cardio Sentinel AI. It covers the FastAPI-based ML service implementation, model deployment strategies, and the inference pipeline. It also explains risk assessment models, baseline establishment algorithms, deviation detection mechanisms, and trend analysis capabilities. The Python-based model training workflow, feature engineering processes, and evaluation metrics are outlined conceptually. Integration between the Node.js backend and the Python ML service is documented, including data serialization formats and performance optimization techniques. Model versioning, A/B testing, and continuous learning mechanisms are proposed. Guidelines are provided for extending the ML service with new algorithms, customizing existing models, and monitoring performance. Finally, model interpretability, bias detection, and regulatory compliance considerations for healthcare AI applications are addressed.

## Project Structure
The system comprises:
- A Node.js backend exposing REST APIs and orchestrating ML analysis.
- A Python FastAPI ML microservice hosting risk and trend models.
- A MongoDB database and Redis cache for persistence and session caching.
- Docker Compose for containerized deployment and inter-service networking.

```mermaid
graph TB
subgraph "Backend (Node.js)"
BE_Server["Express Server<br/>server.js"]
BE_Routes["Health Routes<br/>healthRoutes.js"]
BE_Controller["Health Controller<br/>healthController.js"]
BE_MLService["Local ML Engine<br/>mlService.js"]
BE_DB["MongoDB"]
BE_Redis["Redis"]
end
subgraph "ML Microservice (Python)"
ML_API["FastAPI App<br/>main.py"]
ML_Router["API Router<br/>app/routes.py"]
ML_Svc["Analyzer<br/>services/analyzer.py"]
ML_Models["Models<br/>risk_model.py, trend_model.py"]
end
subgraph "External Services"
Mongo["MongoDB"]
Redis["Redis"]
end
BE_Server --> BE_Routes
BE_Routes --> BE_Controller
BE_Controller --> BE_MLService
BE_Controller --> |HTTP POST| ML_API
ML_API --> ML_Router
ML_Router --> ML_Svc
ML_Svc --> ML_Models
BE_Server --> BE_DB
BE_Server --> BE_Redis
ML_API --> Mongo
ML_API --> Redis
```

**Diagram sources**
- [server.js:1-130](file://backend/server.js#L1-L130)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [main.py:1-8](file://ml-models/main.py#L1-L8)
- [routes.py:1-14](file://ml-models/app/routes.py#L1-L14)
- [analyzer.py:1-27](file://ml-models/services/analyzer.py#L1-27)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

**Section sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [main.py:1-8](file://ml-models/main.py#L1-L8)

## Core Components
- Node.js Backend:
  - REST endpoints for health records and longitudinal analysis.
  - Local risk scoring via a domain-aligned engine.
  - Integration with the Python ML service for advanced analysis.
  - MongoDB connection and Redis client initialization.
- Python ML Microservice:
  - FastAPI app exposing inference endpoints.
  - Risk scoring and trend detection models.
  - Baseline computation and deviation detection utilities.
- Data Models:
  - Risk model: rule-based scoring aligned with WHO/AHA/Framingham guidelines.
  - Trend model: linear trend detection on heart rate and blood pressure.
  - Baseline model: per-patient mean/std computation for vitals.
  - Deviation model: Z-score-based deviation classification.

**Section sources**
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [main.py:1-8](file://ml-models/main.py#L1-L8)
- [routes.py:1-14](file://ml-models/app/routes.py#L1-L14)
- [analyzer.py:1-27](file://ml-models/services/analyzer.py#L1-27)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)
- [baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)

## Architecture Overview
The backend orchestrates health record creation and triggers local risk analysis. For longitudinal insights, it calls the ML microservice over HTTP. The ML service performs risk scoring and trend detection using Python models. Both systems persist data to MongoDB and optionally use Redis for caching.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Backend as "Node.js Backend"
participant ML as "Python ML Service"
participant DB as "MongoDB"
Client->>Backend : "POST /api/health/records"
Backend->>Backend : "Local risk analysis (mlService.js)"
Backend->>DB : "Persist health record with aiAnalysis"
Backend-->>Client : "201 Created with record"
Client->>Backend : "GET /api/health/analysis/longitudinal/ : patientId"
Backend->>ML : "POST /api/longitudinal-analysis"
ML-->>Backend : "Trend analysis response"
Backend-->>Client : "200 OK with records + analysis"
```

**Diagram sources**
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [healthController.js:112-149](file://backend/controllers/healthController.js#L112-L149)
- [routes.py:11-13](file://ml-models/app/routes.py#L11-L13)
- [analyzer.py:20-26](file://ml-models/services/analyzer.py#L20-L26)

## Detailed Component Analysis

### Risk Assessment Engine (Node.js)
The local risk engine computes a composite score from vital signs, lab results, lifestyle, and wearable metrics. It applies domain-specific thresholds and assigns risk factors and recommendations. Confidence is derived from available data points.

Key behaviors:
- Threshold-based scoring for blood pressure, cholesterol, heart rate, SpO2, BMI, glucose, smoking, family history, activity, sleep, stress, air quality, altitude, and ambient temperature.
- Risk level classification and trend detection logic.
- Confidence estimation proportional to data completeness.

```mermaid
flowchart TD
Start(["Input vitals/labs/lifestyle/wearable"]) --> BP["Blood Pressure Scoring"]
BP --> Chol["Cholesterol Scoring"]
Chol --> HR["Heart Rate Scoring"]
HR --> SpO2["Oxygen Saturation Scoring"]
SpO2 --> BMI["BMI Scoring"]
BMI --> Glu["Glucose/Diabetes Scoring"]
Glu --> Smoke["Smoking Scoring"]
Smoke --> FH["Family History Scoring"]
FH --> Act["Activity Scoring"]
Act --> Sleep["Sleep Scoring"]
Sleep --> Stress["Stress Scoring"]
Stress --> AQI["Air Quality Scoring"]
AQI --> Alt["Altitude/Temperature Scoring"]
Alt --> Cap["Cap riskScore to 0..100"]
Cap --> Level["Risk Level Classification"]
Level --> Trend["Trend Detection"]
Trend --> Conf["Confidence from data completeness"]
Conf --> End(["Output riskScore, riskLevel, trendDetected, riskFactors, recommendations, confidence"])
```

**Diagram sources**
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)

**Section sources**
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)

### Baseline Establishment and Deviation Detection (Python)
The backend’s baseline and deviation utilities enable patient-specific comparisons.

- Baseline model:
  - Computes mean and standard deviation for heart rate, systolic/diastolic BP, and SpO2 across historical records.
  - Requires at least three data points.
- Deviation model:
  - Calculates Z-score against baseline mean/std.
  - Classifies deviation as stable, moderate, or significant.

```mermaid
flowchart TD
RStart(["List of previous records"]) --> Extract["Extract vitals (HR, Sys, Dia, SpO2)"]
Extract --> Compute["Compute mean/std per vitals"]
Compute --> Ready{"Enough data?"}
Ready --> |No| BaselineNone["Return None"]
Ready --> |Yes| Baseline["Return baseline dict"]
Baseline --> Current["Current vitals"]
Current --> Z["Z-score = |current - mean| / std"]
Z --> Stable{"std == 0?"}
Stable --> |Yes| ClassStable["Class = stable"]
Stable --> |No| Classify["Class = stable/moderate/significant"]
ClassStable --> REnd(["Deviations dict"])
Classify --> REnd
```

**Diagram sources**
- [baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [analyzer.py:4-19](file://backend/services/analyzer.py#L4-L19)

**Section sources**
- [baseline_model.py:1-27](file://backend/models/baseline_model.py#L1-L27)
- [deviation_model.py:1-19](file://backend/models/deviation_model.py#L1-L19)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)

### ML Microservice Inference Pipeline (Python)
The ML service exposes two endpoints:
- POST /api/analyze: Computes risk score and factors from vitals.
- POST /api/longitudinal-analysis: Detects trends in heart rate and systolic BP over time series.

```mermaid
sequenceDiagram
participant Backend as "Backend Controller"
participant ML as "ML Service"
participant Risk as "risk_model.py"
participant Trend as "trend_model.py"
Backend->>ML : "POST /api/analyze {vitals}"
ML->>Risk : "calculate_cardio_risk(vitals)"
Risk-->>ML : "{riskScore, riskFactors}"
ML-->>Backend : "{riskScore, riskFactors, recommendations, confidence}"
Backend->>ML : "POST /api/longitudinal-analysis {records}"
ML->>Trend : "detect_trends(records)"
Trend-->>ML : "trend list"
ML-->>Backend : "{trendDetected, summary}"
```

**Diagram sources**
- [routes.py:7-13](file://ml-models/app/routes.py#L7-L13)
- [analyzer.py:4-26](file://ml-models/services/analyzer.py#L4-L26)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)

**Section sources**
- [routes.py:1-14](file://ml-models/app/routes.py#L1-L14)
- [analyzer.py:1-27](file://ml-models/services/analyzer.py#L1-L27)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)

### Data Serialization and Interoperability
- Backend to ML service:
  - Request payload for longitudinal analysis includes patientId and records array.
  - Timeout configured for ML service calls.
- Internal data:
  - Health records stored in MongoDB with populated doctor/patient references.
  - Local risk analysis result embedded into the health record.

**Section sources**
- [healthController.js:130-138](file://backend/controllers/healthController.js#L130-L138)
- [healthController.js:28-37](file://backend/controllers/healthController.js#L28-L37)

### Model Training Workflow and Evaluation Metrics (Conceptual)
- Training workflow:
  - Feature engineering: normalize vitals, derive derived metrics (e.g., BMI), encode categorical variables (smoking status), and construct time-series features for trend detection.
  - Model selection: start with interpretable baselines (logistic regression, decision trees) before moving to ensemble methods.
  - Validation: stratified k-fold cross-validation; metrics include accuracy, precision, recall, F1, ROC-AUC, PR-AUC.
  - Calibration: Platt scaling or isotonic regression for probability outputs.
- Evaluation:
  - Confusion matrices and classification reports for risk categories.
  - SHAP/LIME for interpretability and bias checks across protected groups.
- Continuous learning:
  - Retraining triggers: data drift detectors (KS/U-MVN), performance degradation, concept drift (ADWIN/Page-Hinkley).
  - Online/mini-batch updates with learning-rate decay and gradient clipping.

[No sources needed since this section provides conceptual guidance]

### Model Versioning, A/B Testing, and Continuous Learning
- Versioning:
  - Tagged container images for ML service and backend.
  - Environment variable to select model version endpoint.
- A/B Testing:
  - Feature flags or canary routing to split traffic between model versions.
  - Metrics collection via audit logs and telemetry.
- Continuous Learning:
  - Retrain cadence and automated pipelines triggered by drift alerts.
  - Retrospective validation on holdout sets before promotion.

[No sources needed since this section provides conceptual guidance]

### Extending the ML Service and Customizing Models
- Adding new algorithms:
  - Implement a new model module under models/.
  - Add a route in app/routes.py and wire it in services/analyzer.py.
  - Update FastAPI app registration and Dockerfile if needed.
- Customizing existing models:
  - Adjust thresholds or weights in risk_model.py.
  - Extend trend_model.py to include additional vitals or windows.
- Monitoring:
  - Expose Prometheus metrics for latency and error rates.
  - Log prediction explanations and feature contributions for interpretability.

[No sources needed since this section provides conceptual guidance]

## Dependency Analysis
The backend depends on:
- Express server and routing.
- MongoDB connectivity and Redis client.
- Axios for outbound HTTP calls to the ML service.
- Local risk engine and baseline utilities.

The ML microservice depends on:
- FastAPI and Uvicorn for serving.
- NumPy, Pandas, scikit-learn for modeling.
- Pydantic for request validation.

```mermaid
graph LR
BE_Server["backend/server.js"] --> BE_Routes["backend/routes/healthRoutes.js"]
BE_Routes --> BE_Controller["backend/controllers/healthController.js"]
BE_Controller --> BE_MLService["backend/services/mlService.js"]
BE_Controller --> |axios| ML_API["ml-models/main.py"]
ML_API --> ML_Router["ml-models/app/routes.py"]
ML_Router --> ML_Svc["ml-models/services/analyzer.py"]
ML_Svc --> Risk["ml-models/models/risk_model.py"]
ML_Svc --> Trend["ml-models/models/trend_model.py"]
BE_Server --> DB["MongoDB"]
BE_Server --> Redis["Redis"]
```

**Diagram sources**
- [server.js:1-130](file://backend/server.js#L1-L130)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [main.py:1-8](file://ml-models/main.py#L1-L8)
- [routes.py:1-14](file://ml-models/app/routes.py#L1-L14)
- [analyzer.py:1-27](file://ml-models/services/analyzer.py#L1-27)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)

**Section sources**
- [package.json:12-28](file://backend/package.json#L12-L28)
- [requirements.txt:1-9](file://ml-models/requirements.txt#L1-L9)

## Performance Considerations
- Containerization:
  - Separate Dockerfiles for backend and ML service with slim base images and exposed ports.
  - Use Docker Compose to orchestrate services and shared networks/volumes.
- Latency reduction:
  - Non-blocking baseline updates after record creation.
  - Short timeouts for ML service calls.
- Throughput:
  - Horizontal scaling of the ML service behind a load balancer.
  - Asynchronous processing for long-running trend computations.
- Resource limits:
  - CPU/memory requests/limits in Compose for predictable scheduling.

**Section sources**
- [Dockerfile:1-13](file://ml-models/Dockerfile#L1-L13)
- [backend/Dockerfile:1-14](file://backend/Dockerfile#L1-L14)
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [healthController.js:51-54](file://backend/controllers/healthController.js#L51-L54)
- [healthController.js:130-138](file://backend/controllers/healthController.js#L130-L138)

## Troubleshooting Guide
- MongoDB connectivity:
  - Startup logs indicate connection success/failure; production exits on error.
- Redis availability:
  - Optional caching; service continues if Redis is unavailable.
- ML service unavailability:
  - Backend controller sets a timeout for ML calls; handle errors gracefully.
- Baseline computation:
  - Returns None if insufficient data; ensure adequate historical records.

**Section sources**
- [database.js:1-20](file://backend/config/database.js#L1-L20)
- [server.js:92-114](file://backend/server.js#L92-L114)
- [healthController.js:130-138](file://backend/controllers/healthController.js#L130-L138)
- [baseline_model.py:4-5](file://backend/models/baseline_model.py#L4-L5)

## Conclusion
The Cardio Sentinel AI platform integrates a Node.js backend with a Python FastAPI ML microservice to deliver real-time risk assessments and longitudinal trend analysis. The system emphasizes modularity, containerization, and observability. Risk scoring aligns with established clinical guidelines, while trend detection and baseline deviation support proactive monitoring. The architecture supports future enhancements for model versioning, A/B testing, and continuous learning, along with interpretability and regulatory readiness for healthcare applications.

## Appendices

### API Definitions
- POST /api/health/records
  - Purpose: Create a health record and trigger local risk analysis.
  - Payload: Health record fields including vitals, labs, lifestyle, wearable.
  - Response: Created record with embedded aiAnalysis.
- POST /api/longitudinal-analysis
  - Purpose: Analyze trends across historical records.
  - Payload: { patientId, records }.
  - Response: { trendDetected, summary }.

**Section sources**
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [healthController.js:112-149](file://backend/controllers/healthController.js#L112-L149)
- [routes.py:7-13](file://ml-models/app/routes.py#L7-L13)

### Regulatory Compliance and Bias Considerations
- Interpretability:
  - Use SHAP/LIME to explain predictions and feature contributions.
- Fairness:
  - Monitor disparate impact across age, sex, race, and comorbidities.
  - Regular bias audits on model decisions.
- Data Governance:
  - Anonymization, consent logging, and secure storage.
  - Audit trails for all model decisions and data transformations.
- Validation:
  - Clinical validation studies and external dataset testing.
  - Documentation of assumptions, limitations, and uncertainty quantification.

[No sources needed since this section provides conceptual guidance]