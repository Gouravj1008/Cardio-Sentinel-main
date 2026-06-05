# Inference and Analytics Pipeline

<cite>
**Referenced Files in This Document**
- [ml-models/main.py](file://ml-models/main.py)
- [ml-models/app/routes.py](file://ml-models/app/routes.py)
- [ml-models/schemes.py](file://ml-models/schemes.py)
- [ml-models/services/analyzer.py](file://ml-models/services/analyzer.py)
- [ml-models/models/risk_model.py](file://ml-models/models/risk_model.py)
- [ml-models/models/trend_model.py](file://ml-models/models/trend_model.py)
- [ml-models/utils/auditLogger.js](file://ml-models/utils/auditLogger.js)
- [backend/services/mlService.js](file://backend/services/mlService.js)
- [backend/controllers/healthController.js](file://backend/controllers/healthController.js)
- [backend/controllers/wearableController.js](file://backend/controllers/wearableController.js)
- [backend/models/HealthRecord.js](file://backend/models/HealthRecord.js)
- [backend/models/WearableData.js](file://backend/models/WearableData.js)
- [backend/services/alertService.js](file://backend/services/alertService.js)
- [backend/utils/auditLogger.js](file://backend/utils/auditLogger.js)
- [backend/middleware/errorHandler.js](file://backend/middleware/errorHandler.js)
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
This document describes the ML inference pipeline and real-time analytics processing for Cardio Sentinel. It covers:
- Data preprocessing and validation for transforming raw health metrics into model-ready features
- Batch and real-time inference mechanisms, including model serving strategies and latency-reduction techniques
- Analytics engine generating risk scores, trend predictions, and clinical insights
- Event-driven architecture for real-time processing, asynchronous task queuing, and distributed computing patterns
- Audit logging for model performance tracking, bias detection, and regulatory compliance monitoring
- Data privacy, secure model inference, and edge computing optimizations
- Debugging, monitoring, and reliability patterns such as circuit breakers

## Project Structure
The system is split into:
- Backend services (Node.js) handling ingestion, orchestration, alerts, and analytics
- ML microservice (Python/FastAPI) providing inference endpoints for risk and trend analysis
- MongoDB-backed persistence for health and wearable records
- Socket-based real-time streaming for wearable updates

```mermaid
graph TB
subgraph "Backend"
HC["healthController.js"]
WC["wearableController.js"]
ML["mlService.js"]
AR["alertService.js"]
AU["auditLogger.js"]
HR["HealthRecord.js"]
WD["WearableData.js"]
end
subgraph "ML Microservice"
MS["main.py"]
RT["app/routes.py"]
SZ["schemes.py"]
AN["services/analyzer.py"]
RM["models/risk_model.py"]
TM["models/trend_model.py"]
MAU["ml-models/utils/auditLogger.js"]
end
subgraph "External"
AX["axios (HTTP client)"]
IO["Socket.IO (real-time events)"]
end
HC --> ML
HC --> AR
HC --> AU
HC --> HR
WC --> IO
WC --> WD
HC --> AX
AX --> RT
RT --> AN
AN --> RM
AN --> TM
MS --> RT
AU -. optional DB write .-> MAU
```

**Diagram sources**
- [backend/controllers/healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [backend/controllers/wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [backend/services/mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [backend/services/alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [backend/utils/auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [backend/models/HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [backend/models/WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [ml-models/main.py:1-8](file://ml-models/main.py#L1-L8)
- [ml-models/app/routes.py:1-14](file://ml-models/app/routes.py#L1-L14)
- [ml-models/schemes.py:1-25](file://ml-models/schemes.py#L1-L25)
- [ml-models/services/analyzer.py:1-27](file://ml-models/services/analyzer.py#L1-L27)
- [ml-models/models/risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [ml-models/models/trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)
- [ml-models/utils/auditLogger.js:1-25](file://ml-models/utils/auditLogger.js#L1-L25)

**Section sources**
- [backend/controllers/healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [backend/controllers/wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [ml-models/app/routes.py:1-14](file://ml-models/app/routes.py#L1-L14)

## Core Components
- Local risk engine (Node.js): Computes risk scores, trend classification, and recommendations from health records.
- ML microservice (FastAPI): Provides endpoints for risk and trend analysis on demand.
- Real-time wearable ingestion: Accepts device data and emits live updates.
- Alerts: Creates doctor alerts based on risk thresholds.
- Audit logging: Captures user actions and optionally persists audit logs.

Key implementation references:
- Risk computation and scoring: [backend/services/mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- Health record lifecycle and AI analysis: [backend/controllers/healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- Longitudinal analysis via ML microservice: [backend/controllers/healthController.js:112-150](file://backend/controllers/healthController.js#L112-L150)
- Wearable ingestion and real-time events: [backend/controllers/wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- Alert generation: [backend/services/alertService.js:6-53](file://backend/services/alertService.js#L6-L53)
- Audit logging (backend): [backend/utils/auditLogger.js:7-47](file://backend/utils/auditLogger.js#L7-L47)
- Audit logging (ML microservice): [ml-models/utils/auditLogger.js:3-24](file://ml-models/utils/auditLogger.js#L3-L24)

**Section sources**
- [backend/services/mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [backend/controllers/healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [backend/controllers/wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [backend/services/alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [backend/utils/auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [ml-models/utils/auditLogger.js:1-25](file://ml-models/utils/auditLogger.js#L1-L25)

## Architecture Overview
The pipeline integrates batch and real-time processing:
- Batch: Health records are persisted, analyzed locally, and optionally sent to the ML microservice for longitudinal analysis.
- Real-time: Wearable data streams in via ingestion, stored, and emitted to connected clients for live dashboards.
- Orchestration: Controllers coordinate data flow, trigger alerts, and maintain audit trails.

```mermaid
sequenceDiagram
participant Client as "Client App"
participant HC as "healthController.js"
participant MLsvc as "mlService.js"
participant DB as "MongoDB"
participant AR as "alertService.js"
participant AU as "auditLogger.js"
Client->>HC : "POST /api/health/records"
HC->>DB : "Create HealthRecord"
HC->>MLsvc : "analyzeHealthRecord(recordData)"
MLsvc-->>HC : "riskScore, riskLevel, riskFactors, recommendations, confidence"
HC->>DB : "Update HealthRecord.aiAnalysis, riskScore"
HC->>AU : "logAudit(CREATE_HEALTH_RECORD)"
HC->>AR : "evaluateAndCreateAlert if riskScore >= threshold"
HC-->>Client : "201 Created"
```

**Diagram sources**
- [backend/controllers/healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [backend/services/mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [backend/services/alertService.js:6-53](file://backend/services/alertService.js#L6-L53)
- [backend/utils/auditLogger.js:7-47](file://backend/utils/auditLogger.js#L7-L47)

## Detailed Component Analysis

### Data Preprocessing and Validation
- Health record schema defines structured vitals, labs, wearables, and lifestyle fields. BMI is auto-computed before save.
- Local risk engine normalizes missing values and derives BMI from weight/height when needed.
- Wearable ingestion validates required fields and stores normalized metrics.

```mermaid
flowchart TD
Start(["Incoming Record"]) --> Schema["Validate schema fields<br/>HealthRecord.js"]
Schema --> Normalize["Normalize missing values<br/>mlService.js"]
Normalize --> ComputeBMI{"Has weight/height?"}
ComputeBMI --> |Yes| CalcBMI["Compute BMI pre-save<br/>HealthRecord.js"]
ComputeBMI --> |No| SkipBMI["Leave BMI unset"]
CalcBMI --> Store["Persist HealthRecord"]
SkipBMI --> Store
Store --> End(["Ready for analysis"])
```

**Diagram sources**
- [backend/models/HealthRecord.js:89-96](file://backend/models/HealthRecord.js#L89-L96)
- [backend/services/mlService.js:12-15](file://backend/services/mlService.js#L12-L15)

**Section sources**
- [backend/models/HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [backend/services/mlService.js:1-150](file://backend/services/mlService.js#L1-L150)

### Batch Inference Mechanisms
- Local risk engine: Single-source-of-truth scoring aligned with WHO/ACC-AHA/Framingham criteria.
- Longitudinal analysis: Calls ML microservice endpoint to detect trends across historical records.

```mermaid
sequenceDiagram
participant HC as "healthController.js"
participant AX as "axios"
participant RT as "app/routes.py"
participant AN as "services/analyzer.py"
participant RM as "models/risk_model.py"
participant TM as "models/trend_model.py"
HC->>AX : "POST /api/longitudinal-analysis"
AX->>RT : "POST /longitudinal-analysis"
RT->>AN : "analyze_longitudinal(records)"
AN->>RM : "calculate_cardio_risk(vitals)"
AN->>TM : "detect_trends(records)"
TM-->>AN : "trendDetected"
RM-->>AN : "riskScore, riskFactors"
AN-->>RT : "analysis result"
RT-->>AX : "JSON response"
AX-->>HC : "analysis result"
```

**Diagram sources**
- [backend/controllers/healthController.js:131-138](file://backend/controllers/healthController.js#L131-L138)
- [ml-models/app/routes.py:11-13](file://ml-models/app/routes.py#L11-L13)
- [ml-models/services/analyzer.py:20-26](file://ml-models/services/analyzer.py#L20-L26)
- [ml-models/models/risk_model.py:3-40](file://ml-models/models/risk_model.py#L3-L40)
- [ml-models/models/trend_model.py:3-28](file://ml-models/models/trend_model.py#L3-L28)

**Section sources**
- [backend/services/mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [backend/controllers/healthController.js:112-150](file://backend/controllers/healthController.js#L112-L150)
- [ml-models/app/routes.py:1-14](file://ml-models/app/routes.py#L1-L14)
- [ml-models/services/analyzer.py:1-27](file://ml-models/services/analyzer.py#L1-L27)

### Real-Time Analytics and Streaming
- Wearable ingestion accepts device payloads, validates fields, persists records, and emits real-time updates via Socket.IO.
- Clients subscribe to doctor rooms and receive live metric updates for dashboards.

```mermaid
sequenceDiagram
participant Device as "Wearable Device"
participant WC as "wearableController.js"
participant DB as "WearableData.js"
participant IO as "Socket.IO"
Device->>WC : "POST /api/wearable/ingest"
WC->>DB : "Save WearableData"
WC->>IO : "emit('wearable_update', payload)"
IO-->>Doctors : "Live metrics stream"
```

**Diagram sources**
- [backend/controllers/wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [backend/models/WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)

**Section sources**
- [backend/controllers/wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [backend/models/WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)

### Analytics Engine: Risk Scores, Trends, and Insights
- Risk scoring: Comprehensive domain scoring with bounded contributions and capped total risk.
- Trend detection: Slope-based trend identification for heart rate and systolic BP using polynomial fit.
- Recommendations: Structured guidance derived from risk domains.

```mermaid
flowchart TD
A["Input vitals/labs/lifestyle/wearables"] --> B["Local risk engine<br/>mlService.js"]
A --> C["ML microservice<br/>routes.py -> analyzer.py"]
B --> D["Risk score + risk level + factors + recommendations + confidence"]
C --> E["Longitudinal trends + summary"]
D --> F["Store in HealthRecord.aiAnalysis"]
E --> G["Return to caller"]
```

**Diagram sources**
- [backend/services/mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [ml-models/app/routes.py:7-13](file://ml-models/app/routes.py#L7-L13)
- [ml-models/services/analyzer.py:4-26](file://ml-models/services/analyzer.py#L4-L26)

**Section sources**
- [backend/services/mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [ml-models/services/analyzer.py:1-27](file://ml-models/services/analyzer.py#L1-L27)
- [ml-models/models/risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [ml-models/models/trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)

### Event-Driven Architecture and Asynchronous Patterns
- Real-time events: Socket.IO emits wearable updates to subscribed clients.
- Non-blocking baseline updates: Background update invoked after record creation.
- Asynchronous alerting: Alert evaluation runs independently of primary flow.

```mermaid
graph LR
WC["wearableController.js"] -- "emit('wearable_update')" --> IO["Connected Clients"]
HC["healthController.js"] -- "updateBaseline(...).catch()" --> BG["Background baseline update"]
HC -- "evaluateAndCreateAlert(...)" --> AR["Alerts"]
```

**Diagram sources**
- [backend/controllers/wearableController.js:44-55](file://backend/controllers/wearableController.js#L44-L55)
- [backend/controllers/healthController.js:51-64](file://backend/controllers/healthController.js#L51-L64)

**Section sources**
- [backend/controllers/wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [backend/controllers/healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)

### Audit Logging and Compliance Monitoring
- Backend audit logger captures user actions, IP, user agent, and metadata; logs to console in development and is extensible to persistent storage.
- ML microservice audit logger persists audit entries to a dedicated collection.

```mermaid
sequenceDiagram
participant HC as "healthController.js"
participant AU as "auditLogger.js (backend)"
participant MAU as "auditLogger.js (ML)"
participant DB as "MongoDB"
HC->>AU : "logAudit(...)"
AU-->>HC : "auditEntry"
HC->>MAU : "Optional ML audit persistence"
MAU->>DB : "AuditLog.create(...)"
```

**Diagram sources**
- [backend/controllers/healthController.js:39-49](file://backend/controllers/healthController.js#L39-L49)
- [backend/utils/auditLogger.js:7-47](file://backend/utils/auditLogger.js#L7-L47)
- [ml-models/utils/auditLogger.js:3-24](file://ml-models/utils/auditLogger.js#L3-L24)

**Section sources**
- [backend/utils/auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [ml-models/utils/auditLogger.js:1-25](file://ml-models/utils/auditLogger.js#L1-L25)

## Dependency Analysis
- Controllers depend on services and models for orchestration and persistence.
- ML microservice depends on Pydantic schemas for request validation and analyzer services for computations.
- Backend services use axios to call ML endpoints and Socket.IO for real-time updates.

```mermaid
graph TB
HC["healthController.js"] --> ML["mlService.js"]
HC --> AR["alertService.js"]
HC --> AU["auditLogger.js"]
HC --> HR["HealthRecord.js"]
WC["wearableController.js"] --> WD["WearableData.js"]
WC --> IO["Socket.IO"]
AX["axios"] --> RT["app/routes.py"]
RT --> AN["services/analyzer.py"]
AN --> RM["models/risk_model.py"]
AN --> TM["models/trend_model.py"]
```

**Diagram sources**
- [backend/controllers/healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [backend/controllers/wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [backend/services/mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [backend/services/alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [backend/utils/auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [backend/models/HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [backend/models/WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [ml-models/app/routes.py:1-14](file://ml-models/app/routes.py#L1-L14)
- [ml-models/services/analyzer.py:1-27](file://ml-models/services/analyzer.py#L1-L27)
- [ml-models/models/risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [ml-models/models/trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)

**Section sources**
- [backend/controllers/healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [backend/controllers/wearableController.js:1-222](file://backend/controllers/wearableController.js#L1-L222)
- [ml-models/app/routes.py:1-14](file://ml-models/app/routes.py#L1-L14)

## Performance Considerations
- Latency reduction:
  - Local risk scoring avoids network hops for basic analysis.
  - Longitudinal analysis uses a lightweight FastAPI service with minimal dependencies.
  - Real-time streaming leverages Socket.IO for low-latency updates.
- Throughput:
  - Non-blocking baseline updates prevent request stalls.
  - Asynchronous alert creation decouples alerting from primary flows.
- Caching:
  - Consider in-memory caches for frequent queries (e.g., latest wearable data) and Redis for shared state if scaling horizontally.
- Model serving:
  - Keep ML endpoints stateless and containerized behind load balancers.
  - Use connection pooling and timeouts for inter-service HTTP calls.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Error handling:
  - Centralized error handler maps validation errors, cast errors, and duplicates to appropriate HTTP responses.
- Audit and observability:
  - Enable audit logging in production to capture user actions and metadata.
  - Monitor ML microservice health via the root endpoint and track request durations.
- Drift monitoring:
  - Track distribution shifts in input features (e.g., BMI, BP) and model outputs (risk scores) over time.
  - Implement periodic retraining triggers when drift exceeds thresholds.
- Reliability:
  - Circuit breaker pattern: Wrap external calls (ML service) with timeouts and fallbacks.
  - Health checks: Add readiness/liveness probes for backend and ML microservice containers.

**Section sources**
- [backend/middleware/errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [backend/utils/auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [ml-models/main.py:5-7](file://ml-models/main.py#L5-L7)

## Conclusion
The Cardio Sentinel pipeline combines a robust local risk engine with a lightweight ML microservice to deliver accurate, timely analytics. Real-time wearable ingestion powers live dashboards, while event-driven patterns and audit logging support scalability, compliance, and reliability. Extending caching, drift detection, and circuit breakers will further harden the system for production deployments.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Data Privacy and Security
- Minimize data retention and apply access controls at route and model levels.
- Encrypt sensitive health data at rest and in transit.
- Use role-based access control (RBAC) to restrict wearable and health record access.

[No sources needed since this section provides general guidance]

### Edge Computing Optimizations
- Offload lightweight analytics to edge devices (e.g., initial BP categorization) while delegating complex modeling to centralized services.
- Compress and batch telemetry payloads to reduce bandwidth.

[No sources needed since this section provides general guidance]