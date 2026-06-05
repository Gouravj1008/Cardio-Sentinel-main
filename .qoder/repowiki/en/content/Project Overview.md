# Project Overview

<cite>
**Referenced Files in This Document**
- [requirements.md](file://requirements.md)
- [design.md](file://design.md)
- [ARCHITECTURE_VISUAL.md](file://ARCHITECTURE_VISUAL.md)
- [API_REFERENCE.md](file://API_REFERENCE.md)
- [server.js](file://backend/server.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [wearableController.js](file://backend/controllers/wearableController.js)
- [healthController.js](file://backend/controllers/healthController.js)
- [LiveHealthInput.jsx](file://backend/frontend/src/pages/LiveHealthInput.jsx)
- [Dashboard.jsx](file://backend/frontend/src/pages/Dashboard.jsx)
- [User.js](file://backend/models/User.js)
- [HealthRecord.js](file://backend/models/HealthRecord.js)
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

## Introduction
CardioSentinel is an AI-powered cardiovascular health monitoring platform designed to enable real-time health tracking and automated risk assessment for patients with cardiovascular conditions. Its core mission is to transform cardiovascular care delivery by continuously collecting and analyzing vital signs from wearable devices, providing early anomaly detection, supporting clinical decision-making, and engaging patients in proactive self-management. The platform targets three primary audiences:
- Patients with cardiovascular conditions who benefit from continuous monitoring and personalized insights
- Healthcare providers who need real-time dashboards, alerts, and longitudinal analytics
- Researchers who leverage de-identified trends and outcomes for studies

Value propositions:
- Early anomaly detection through real-time ingestion of wearable data and baseline-aware deviation analysis
- Clinical decision support via automated risk scoring aligned with WHO and ACC/AHA guidelines
- Enhanced patient engagement through interactive risk visualization, personalized recommendations, and seamless live monitoring

Position in the healthcare technology landscape:
- Wearable-first integration for continuous physiological monitoring
- Real-time analytics pipeline bridging devices, backend services, and clinical dashboards
- Regulatory-aligned design emphasizing HIPAA-compliant data handling and audit logging

## Project Structure
The CardioSentinel codebase follows a modular, microservice-oriented structure:
- Backend API (Node.js/Express) with REST endpoints, authentication, authorization, and real-time WebSocket broadcasting
- Machine Learning service (FastAPI/Python) for risk scoring, trend analysis, and baseline modeling
- MongoDB for persistent storage of user profiles, health records, alerts, and wearable data
- React-based frontend for patient and provider experiences, including live risk analysis and doctor dashboards

```mermaid
graph TB
subgraph "Frontend"
UI_Dash["Dashboard.jsx"]
UI_Live["LiveHealthInput.jsx"]
end
subgraph "Backend API"
Srv["server.js"]
RT["Real-time WebSocket"]
Rts["routes/*"]
Ctl["controllers/*"]
Mdl["models/*"]
end
subgraph "Machine Learning Service"
ML_Main["ml-models/main.py"]
ML_Svc["backend/services/analyzer.py"]
end
subgraph "Data Layer"
Mongo["MongoDB"]
end
Devices["Wearables"] --> Srv
UI_Dash --> Srv
UI_Live --> Srv
Srv --> RT
Srv --> Mongo
Srv --> ML_Main
ML_Main --> ML_Svc
RT --> UI_Dash
RT --> UI_Live
```

**Diagram sources**
- [server.js:17-88](file://backend/server.js#L17-L88)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)
- [main.py:1-8](file://ml-models/main.py#L1-L8)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)

**Section sources**
- [design.md:4-66](file://design.md#L4-L66)
- [requirements.md:3-14](file://requirements.md#L3-L14)

## Core Components
- Wearable ingestion and streaming: Real-time ingestion of device data, validation, persistence, and Socket.IO broadcasting to connected clients
- Risk analysis engine: Local and ML-driven risk scoring aligned with international guidelines, generating domain breakdowns and recommendations
- Clinical workflows: Health record lifecycle, alert generation, and doctor dashboard with live telemetry and patient lists
- Data models: Structured schemas for users, health records, alerts, and wearable data with indexes and embedded AI analysis
- Frontend experiences: Interactive risk calculator, live vitals display, and doctor dashboard with real-time telemetry

Key implementation anchors:
- Wearable ingestion endpoint and controller orchestrate data validation, persistence, and real-time event emission
- Health record controller triggers local AI analysis and alert evaluation upon creation/update
- Frontend components consume REST endpoints and WebSocket streams to provide live displays and interactive risk assessments

**Section sources**
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [LiveHealthInput.jsx:468-529](file://backend/frontend/src/pages/LiveHealthInput.jsx#L468-L529)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [User.js:5-71](file://backend/models/User.js#L5-L71)
- [HealthRecord.js:4-99](file://backend/models/HealthRecord.js#L4-L99)

## Architecture Overview
CardioSentinel integrates wearable devices, a real-time analytics pipeline, and clinical dashboards into a cohesive system:
- Device layer: Smartwatches and fitness trackers stream biometric data to the backend
- Backend layer: REST endpoints validate and persist data, then broadcast updates via WebSocket
- ML service: Risk scoring, trend analysis, and baseline modeling augment clinical insights
- Database: MongoDB stores user profiles, health records, alerts, and wearable streams
- Frontend: Provider dashboards and patient-facing tools visualize live vitals, risk trends, and recommendations

```mermaid
graph TB
subgraph "Device Layer"
W1["Apple Watch"]
W2["Garmin"]
W3["Fitbit"]
end
subgraph "Backend Layer"
API["REST API (Express)"]
WS["Socket.IO"]
DB["MongoDB"]
end
subgraph "ML Service"
ML["FastAPI Service"]
end
subgraph "Frontend"
Patient["LiveHealthInput.jsx"]
Doctor["Dashboard.jsx"]
end
W1 --> API
W2 --> API
W3 --> API
API --> DB
API --> WS
API --> ML
WS --> Patient
WS --> Doctor
Doctor --> API
Patient --> API
```

**Diagram sources**
- [ARCHITECTURE_VISUAL.md:5-83](file://ARCHITECTURE_VISUAL.md#L5-L83)
- [server.js:20-33](file://backend/server.js#L20-L33)
- [API_REFERENCE.md:20-112](file://API_REFERENCE.md#L20-L112)
- [main.py:1-8](file://ml-models/main.py#L1-L8)

## Detailed Component Analysis

### Wearable Data Ingestion and Real-Time Streaming
The wearable ingestion workflow validates incoming payloads, persists documents, and emits real-time updates to connected clients. The system supports:
- Ingestion endpoint for device/SDK submissions
- Latest data retrieval for live displays
- History retrieval for trend visualization
- Manual correction capability for doctor-reviewed records

```mermaid
sequenceDiagram
participant Device as "Wearable Device"
participant API as "Backend API"
participant DB as "MongoDB"
participant WS as "Socket.IO"
participant Patient as "LiveHealthInput.jsx"
participant Doctor as "Dashboard.jsx"
Device->>API : "POST /api/wearable/ingest"
API->>API : "Validate payload<br/>Assign metadata"
API->>DB : "Persist WearableData"
API->>WS : "emit('wearable_update', update)"
WS-->>Patient : "Receive live update"
WS-->>Doctor : "Receive alert broadcast"
API-->>Device : "201 Created"
```

**Diagram sources**
- [API_REFERENCE.md:20-112](file://API_REFERENCE.md#L20-L112)
- [wearableController.js:9-70](file://backend/controllers/wearableController.js#L9-L70)
- [server.js:20-33](file://backend/server.js#L20-L33)
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)

**Section sources**
- [API_REFERENCE.md:20-112](file://API_REFERENCE.md#L20-L112)
- [wearableRoutes.js:13-23](file://backend/routes/wearableRoutes.js#L13-L23)
- [wearableController.js:9-133](file://backend/controllers/wearableController.js#L9-L133)

### Risk Assessment and Clinical Decision Support
The risk engine computes a 14-domain score aligned with WHO and ACC/AHA guidelines, producing risk levels, domain contributions, and personalized recommendations. Upon health record creation, the system:
- Triggers local AI analysis
- Updates the record with risk score and AI insights
- Evaluates thresholds to generate alerts
- Logs actions for compliance auditing

```mermaid
flowchart TD
Start(["Create Health Record"]) --> Analyze["Local AI Analysis"]
Analyze --> Score["Compute Risk Score<br/>and Domain Breakdown"]
Score --> Threshold{"Risk >= 60?"}
Threshold --> |Yes| Alert["Evaluate and Create Alert"]
Threshold --> |No| Persist["Persist Record with AI Analysis"]
Alert --> Persist
Persist --> End(["Return Updated Record"])
```

**Diagram sources**
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [analyzer.py:4-20](file://backend/services/analyzer.py#L4-L20)
- [LiveHealthInput.jsx:15-154](file://backend/frontend/src/pages/LiveHealthInput.jsx#L15-L154)

**Section sources**
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [LiveHealthInput.jsx:15-154](file://backend/frontend/src/pages/LiveHealthInput.jsx#L15-L154)
- [analyzer.py:1-20](file://backend/services/analyzer.py#L1-L20)

### Frontend Experiences: Live Monitoring and Dashboards
The frontend provides two primary experiences:
- Live Health Input: Interactive risk calculator with live vitals display, real-time wearable updates via polling and WebSocket, and results panel with domain breakdown and recommendations
- Doctor Dashboard: Live telemetry visualization, patient list with risk levels and trends, and real-time alert notifications

```mermaid
sequenceDiagram
participant UI as "LiveHealthInput.jsx"
participant API as "Backend API"
participant WS as "Socket.IO"
participant DB as "MongoDB"
UI->>API : "GET /api/wearable/latest/ : patientId (polling)"
API->>DB : "Query latest wearable"
API-->>UI : "Latest vitals"
WS-->>UI : "on('wearable_update') : update form"
UI->>API : "POST /api/health/records"
API-->>UI : "201 Created with AI analysis"
```

**Diagram sources**
- [LiveHealthInput.jsx:372-418](file://backend/frontend/src/pages/LiveHealthInput.jsx#L372-L418)
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)
- [API_REFERENCE.md:115-159](file://API_REFERENCE.md#L115-L159)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)

**Section sources**
- [LiveHealthInput.jsx:346-529](file://backend/frontend/src/pages/LiveHealthInput.jsx#L346-L529)
- [Dashboard.jsx:23-83](file://backend/frontend/src/pages/Dashboard.jsx#L23-L83)

## Dependency Analysis
The system exhibits clear separation of concerns:
- Backend API depends on MongoDB for persistence and Socket.IO for real-time updates
- ML service is invoked by the backend for longitudinal analysis and risk scoring
- Frontend components depend on REST endpoints and WebSocket streams
- Data models define relationships among users, health records, alerts, and wearable data

```mermaid
graph LR
Wearable["WearableController.js"] --> Models["Models (User, HealthRecord)"]
HealthCtl["healthController.js"] --> Models
HealthCtl --> ML["ML Service (FastAPI)"]
API_Server["server.js"] --> Routes["routes/*"]
Routes --> WearableCtl["wearableController.js"]
Frontend["LiveHealthInput.jsx / Dashboard.jsx"] --> API_Server
API_Server --> Mongo["MongoDB"]
```

**Diagram sources**
- [server.js:70-76](file://backend/server.js#L70-L76)
- [wearableController.js:1-26](file://backend/controllers/wearableController.js#L1-L26)
- [healthController.js:1-8](file://backend/controllers/healthController.js#L1-L8)
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [main.py:1-8](file://ml-models/main.py#L1-L8)

**Section sources**
- [design.md:42-133](file://design.md#L42-L133)
- [requirements.md:148-185](file://requirements.md#L148-L185)

## Performance Considerations
- Latency: Device-to-backend ingestion completes within 100–300 ms; device-to-doctor visibility under 400 ms
- Throughput: Designed to handle 100 requests per 10 minutes per token, with MongoDB capacity for rapid writes and unlimited Socket.IO broadcasts
- Frontend responsiveness: Smooth animations and real-time updates with polling fallback and WebSocket optimization

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common operational issues and resolutions:
- Unauthorized access to wearable data: Ensure proper authorization headers and role-based access checks
- Missing required fields during ingestion: Validate presence of patientId and data payload
- No recent data returned: Confirm device synchronization within the last 24 hours
- WebSocket disconnections: Reconnection logic is built into the frontend; verify network stability and CORS configuration

**Section sources**
- [API_REFERENCE.md:474-515](file://API_REFERENCE.md#L474-L515)
- [wearableController.js:83-106](file://backend/controllers/wearableController.js#L83-L106)

## Conclusion
CardioSentinel delivers a robust, real-time cardiovascular monitoring platform that bridges wearable devices, intelligent analytics, and clinical workflows. By enabling early anomaly detection, automating risk assessment, and fostering patient engagement, it positions itself as a transformative solution within the healthcare technology ecosystem. Its microservices architecture, compliance-focused design, and interactive frontends collectively support scalable, secure, and clinically meaningful cardiovascular care.