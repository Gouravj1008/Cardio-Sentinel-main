# Model Governance and Monitoring

<cite>
**Referenced Files in This Document**
- [auditLogger.js](file://backend/utils/auditLogger.js)
- [auditLogger.js](file://ml-models/utils/auditLogger.js)
- [AuditLog.js](file://ml-models/models/AuditLog.js)
- [Alert.js](file://backend/models/Alert.js)
- [alertService.js](file://backend/services/alertService.js)
- [dashboardController.js](file://backend/controllers/dashboardController.js)
- [dashboardRoutes.js](file://backend/routes/dashboardRoutes.js)
- [Dashboard.jsx](file://backend/frontend/src/pages/Dashboard.jsx)
- [AIAgentWidget.jsx](file://backend/frontend/src/components/AIAgentWidget.jsx)
- [HealthRecord.js](file://backend/models/HealthRecord.js)
- [User.js](file://backend/models/User.js)
- [auth.js](file://backend/middleware/auth.js)
- [api.js](file://backend/frontend/src/api/api.js)
- [risk_model.py](file://ml-models/models/risk_model.py)
- [trend_model.py](file://ml-models/models/trend_model.py)
- [analyzer.py](file://ml-models/services/analyzer.py)
- [analyzer.py](file://backend/services/analyzer.py)
- [main.py](file://ml-models/main.py)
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
This document provides comprehensive guidance for model governance, performance monitoring, and compliance for a healthcare AI platform focused on cardiovascular risk assessment. It documents the audit logging system, the model performance monitoring dashboard, bias and fairness monitoring, model versioning and deployment pipeline, alerting and notifications, and regulatory compliance considerations for GDPR, HIPAA, and FDA.

## Project Structure
The system comprises:
- Backend API and UI for clinical workflows, alerts, and dashboards
- ML inference service for risk scoring and trend analysis
- Data models for health records, alerts, and audit logs
- Authentication and authorization middleware
- Frontend dashboards for real-time telemetry and AI agent interactions

```mermaid
graph TB
subgraph "Frontend"
FE_Dash["Dashboard.jsx"]
FE_AI["AIAgentWidget.jsx"]
end
subgraph "Backend API"
Routes["dashboardRoutes.js"]
Ctrl["dashboardController.js"]
AlertModel["Alert.js"]
HealthRecordModel["HealthRecord.js"]
AuthMW["auth.js"]
API["api.js"]
end
subgraph "ML Service"
MMain["main.py"]
Analyzer["ml-models/services/analyzer.py"]
Risk["ml-models/models/risk_model.py"]
Trend["ml-models/models/trend_model.py"]
AuditUtil["ml-models/utils/auditLogger.js"]
AuditModel["ml-models/models/AuditLog.js"]
end
subgraph "Backend Utils"
BAudit["backend/utils/auditLogger.js"]
end
FE_Dash --> API
FE_AI --> API
API --> Routes
Routes --> Ctrl
Ctrl --> HealthRecordModel
Ctrl --> AlertModel
API --> AuthMW
Analyzer --> Risk
Analyzer --> Trend
AuditUtil --> AuditModel
BAudit --> |"Development console logging"| BAudit
```

**Diagram sources**
- [dashboardRoutes.js:1-15](file://backend/routes/dashboardRoutes.js#L1-L15)
- [dashboardController.js:1-42](file://backend/controllers/dashboardController.js#L1-L42)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)
- [main.py:1-8](file://ml-models/main.py#L1-L8)
- [analyzer.py:1-26](file://ml-models/services/analyzer.py#L1-L26)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)
- [auditLogger.js:1-25](file://ml-models/utils/auditLogger.js#L1-L25)
- [AuditLog.js:1-24](file://ml-models/models/AuditLog.js#L1-L24)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)

**Section sources**
- [dashboardRoutes.js:1-15](file://backend/routes/dashboardRoutes.js#L1-L15)
- [dashboardController.js:1-42](file://backend/controllers/dashboardController.js#L1-L42)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)
- [main.py:1-8](file://ml-models/main.py#L1-L8)
- [analyzer.py:1-26](file://ml-models/services/analyzer.py#L1-L26)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)
- [auditLogger.js:1-25](file://ml-models/utils/auditLogger.js#L1-L25)
- [AuditLog.js:1-24](file://ml-models/models/AuditLog.js#L1-L24)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)

## Core Components
- Audit logging for user actions and model decisions
- Risk scoring and trend detection models
- Alerting system for critical/warning/info events
- Dashboard for vitals, risk timelines, and alerts
- AI agent widget for conversational insights
- Authentication and authorization for secure access

**Section sources**
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [auditLogger.js:1-25](file://ml-models/utils/auditLogger.js#L1-L25)
- [AuditLog.js:1-24](file://ml-models/models/AuditLog.js#L1-L24)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [dashboardController.js:1-42](file://backend/controllers/dashboardController.js#L1-L42)
- [Dashboard.jsx:1-338](file://backend/frontend/src/pages/Dashboard.jsx#L1-L338)
- [AIAgentWidget.jsx:1-441](file://backend/frontend/src/components/AIAgentWidget.jsx#L1-L441)

## Architecture Overview
The system integrates frontend dashboards, backend APIs, and an ML inference service. Audit logs capture model decisions and user actions. Alerts are generated based on risk thresholds. The dashboard aggregates vitals, risk scores, and alerts for clinical oversight.

```mermaid
sequenceDiagram
participant UI as "Dashboard.jsx"
participant API as "api.js"
participant Routes as "dashboardRoutes.js"
participant Ctrl as "dashboardController.js"
participant DB as "HealthRecord.js / Alert.js"
UI->>API : "GET /api/dashboard/patient/ : patientId"
API->>Routes : "Route handler"
Routes->>Ctrl : "getPatientTimeline()"
Ctrl->>DB : "Find HealthRecord entries"
Ctrl->>DB : "Find Alert entries"
DB-->>Ctrl : "Records and Alerts"
Ctrl-->>API : "Timeline payload"
API-->>UI : "JSON response"
```

**Diagram sources**
- [Dashboard.jsx:1-338](file://backend/frontend/src/pages/Dashboard.jsx#L1-L338)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)
- [dashboardRoutes.js:1-15](file://backend/routes/dashboardRoutes.js#L1-L15)
- [dashboardController.js:1-42](file://backend/controllers/dashboardController.js#L1-L42)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)

## Detailed Component Analysis

### Audit Logging System
The audit logging system captures user actions, resource types, IP addresses, user agents, and metadata. Two implementations exist:
- Backend utility for development console logging and placeholder persistence
- ML service utility for structured audit log creation and persistence

```mermaid
flowchart TD
Start(["Audit Request"]) --> Extract["Extract user, action, resource, metadata"]
Extract --> ReqInfo["Capture IP and User-Agent"]
ReqInfo --> Build["Build auditEntry"]
Build --> EnvCheck{"NODE_ENV == development?"}
EnvCheck --> |Yes| ConsoleLog["Console log auditEntry"]
EnvCheck --> |No| Persist["Persist to AuditLog collection"]
ConsoleLog --> Return(["Return auditEntry"])
Persist --> Return
```

**Diagram sources**
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [auditLogger.js:1-25](file://ml-models/utils/auditLogger.js#L1-L25)
- [AuditLog.js:1-24](file://ml-models/models/AuditLog.js#L1-L24)

**Section sources**
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [auditLogger.js:1-25](file://ml-models/utils/auditLogger.js#L1-L25)
- [AuditLog.js:1-24](file://ml-models/models/AuditLog.js#L1-L24)

### Model Performance Monitoring Dashboard
The dashboard displays:
- Real-time global telemetry (risk index and anomaly rate)
- Patient list with risk levels and trends
- Timeline charts for vitals and risk scores
- AI agent widget for conversational insights

```mermaid
graph TB
Dash["Dashboard.jsx"]
Telemetry["Telemetry Data (riskIndex, anomalyRate)"]
Charts["Line Charts (Recharts)"]
Table["Patient Table"]
AI["AIAgentWidget.jsx"]
Dash --> Telemetry
Dash --> Charts
Dash --> Table
Dash --> AI
```

**Diagram sources**
- [Dashboard.jsx:1-338](file://backend/frontend/src/pages/Dashboard.jsx#L1-L338)
- [AIAgentWidget.jsx:1-441](file://backend/frontend/src/components/AIAgentWidget.jsx#L1-L441)

**Section sources**
- [Dashboard.jsx:1-338](file://backend/frontend/src/pages/Dashboard.jsx#L1-L338)
- [AIAgentWidget.jsx:1-441](file://backend/frontend/src/components/AIAgentWidget.jsx#L1-L441)

### Bias Detection and Fairness Monitoring
Bias and fairness monitoring can be implemented by:
- Stratifying risk metrics by protected characteristics (e.g., age groups, gender, ethnicity)
- Tracking disparate impact across subpopulations
- Flagging performance gaps in alerts and dashboards
- Incorporating fairness-aware metrics into model retraining criteria

[No sources needed since this section provides general guidance]

### Model Versioning and Deployment Pipeline
Recommended pipeline:
- Version models with semantic versioning and registry tagging
- A/B test new versions against control groups
- Enforce rollback on performance degradation or drift detection
- Gate production releases with automated tests and manual approvals

[No sources needed since this section provides general guidance]

### Alerting and Notification System
Alerts are generated based on risk thresholds and surfaced in the dashboard. The alert model stores severity, category, and metadata for traceability.

```mermaid
flowchart TD
RiskEval["Risk Evaluation"] --> Threshold{"Risk >= threshold?"}
Threshold --> |Yes| Severity["Set severity (critical/warning/info)"]
Threshold --> |No| Info["Set info severity"]
Severity --> CreateAlert["Create Alert with metadata"]
Info --> CreateAlert
CreateAlert --> PersistAlert["Persist Alert"]
PersistAlert --> Notify["Notify clinicians"]
```

**Diagram sources**
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)

**Section sources**
- [alertService.js:1-54](file://backend/services/alertService.js#L1-L54)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)

### Regulatory Compliance Frameworks
- GDPR: Data minimization, purpose limitation, individual rights, data protection by design, and privacy impact assessments
- HIPAA: Administrative, physical, and technical safeguards; minimum necessary disclosure; business associate agreements
- FDA: Software as a Medical Device considerations; adherence to quality system regulations; documentation of risk management and validation

[No sources needed since this section provides general guidance]

### Guidelines for Model Documentation, Retraining, and Explainable AI
- Maintain model documentation including training data provenance, feature definitions, evaluation methodology, and assumptions
- Conduct periodic retraining with fresh data and validate performance across subgroups
- Implement explainable AI techniques to surface decision rationale for clinical decision support

[No sources needed since this section provides general guidance]

## Dependency Analysis
The backend dashboard depends on health records and alerts. The ML analyzer depends on risk and trend models. Audit utilities depend on audit log models.

```mermaid
graph LR
Ctrl["dashboardController.js"] --> HR["HealthRecord.js"]
Ctrl --> AL["Alert.js"]
Analyzer["ml-models/services/analyzer.py"] --> Risk["risk_model.py"]
Analyzer --> Trend["trend_model.py"]
BAudit["backend/utils/auditLogger.js"] -.-> BAudit
MAudit["ml-models/utils/auditLogger.js"] --> AuditModel["AuditLog.js"]
```

**Diagram sources**
- [dashboardController.js:1-42](file://backend/controllers/dashboardController.js#L1-L42)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [analyzer.py:1-26](file://ml-models/services/analyzer.py#L1-L26)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [auditLogger.js:1-25](file://ml-models/utils/auditLogger.js#L1-L25)
- [AuditLog.js:1-24](file://ml-models/models/AuditLog.js#L1-L24)

**Section sources**
- [dashboardController.js:1-42](file://backend/controllers/dashboardController.js#L1-L42)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [analyzer.py:1-26](file://ml-models/services/analyzer.py#L1-L26)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [auditLogger.js:1-25](file://ml-models/utils/auditLogger.js#L1-L25)
- [AuditLog.js:1-24](file://ml-models/models/AuditLog.js#L1-L24)

## Performance Considerations
- Optimize dashboard queries by indexing patient and recordDate fields
- Cache frequently accessed timelines and reduce payload sizes
- Use streaming updates for real-time telemetry to minimize latency
- Monitor model inference latency and throughput; provision autoscaling for the ML service

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Authentication failures: Verify JWT token presence and validity; confirm role-based authorization
- Dashboard errors: Inspect controller error propagation and database query results
- Audit logging issues: Confirm NODE_ENV and persistence configurations; check console logs

**Section sources**
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [dashboardController.js:1-42](file://backend/controllers/dashboardController.js#L1-L42)
- [auditLogger.js:1-48](file://backend/utils/auditLogger.js#L1-L48)
- [auditLogger.js:1-25](file://ml-models/utils/auditLogger.js#L1-L25)

## Conclusion
This documentation outlines a practical framework for model governance, monitoring, and compliance tailored to a healthcare AI cardiovascular risk platform. By leveraging audit logs, robust alerting, a performance dashboard, and adherence to regulatory standards, the system supports clinical accountability, safety, and transparency.

## Appendices
- API Reference: See API endpoint definitions and authorization requirements
- Implementation Summary: See high-level implementation overview
- Verification Checklist: See checklist for validating system components

[No sources needed since this section summarizes without analyzing specific files]