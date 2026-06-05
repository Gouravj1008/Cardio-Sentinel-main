# Dashboard and Analytics API

<cite>
**Referenced Files in This Document**
- [server.js](file://backend/server.js)
- [dashboardRoutes.js](file://backend/routes/dashboardRoutes.js)
- [dashboardController.js](file://backend/controllers/dashboardController.js)
- [healthRoutes.js](file://backend/routes/healthRoutes.js)
- [healthController.js](file://backend/controllers/healthController.js)
- [alertRoutes.js](file://backend/routes/alertRoutes.js)
- [alertController.js](file://backend/controllers/alertController.js)
- [auth.js](file://backend/middleware/auth.js)
- [HealthRecord.js](file://backend/models/HealthRecord.js)
- [Alert.js](file://backend/models/Alert.js)
- [Baseline.js](file://backend/models/Baseline.js)
- [baselineService.js](file://backend/services/baselineService.js)
- [mlService.js](file://backend/services/mlService.js)
- [redis.js](file://backend/redis.js)
- [routes.py](file://ml-models/app/routes.py)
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
This document provides comprehensive API documentation for the dashboard and analytics endpoints of the Cardio Sentinel system. It covers:
- Dashboard endpoints for patient timelines, risk assessments, and alerts
- Analytics endpoints for longitudinal analysis and ML-driven insights
- Data models for health metrics, risk scores, and treatment recommendations
- Filtering/sorting capabilities, caching strategies, and real-time updates via WebSocket
- Integration points with the machine learning service and clinical decision support
- Performance optimization techniques for aggregations and visualization preparation

## Project Structure
The backend exposes REST endpoints under /api/*, organized by domain:
- Authentication and authorization middleware
- Health records CRUD and analysis
- Alerts management
- Doctor dashboard data aggregation
- Wearables and doctor management routes (external to this doc’s scope)
- WebSocket server initialization and Redis client integration

```mermaid
graph TB
subgraph "Backend API"
AUTH["Auth Middleware<br/>JWT + Roles"]
HEALTH["Health Routes<br/>/api/health/*"]
ALERTS["Alert Routes<br/>/api/alerts/*"]
DASH["Dashboard Routes<br/>/api/dashboard/*"]
WEAR["Wearable Routes<br/>/api/wearable/*"]
DOCS["Doctor Routes<br/>/api/doctor/*"]
WS["WebSocket Server<br/>Socket.IO"]
REDIS["Redis Client"]
end
CLIENT["Frontend / Clients"] --> AUTH
AUTH --> HEALTH
AUTH --> ALERTS
AUTH --> DASH
HEALTH --> ML["ML Service (FastAPI)"]
DASH --> DB["MongoDB"]
ALERTS --> DB
HEALTH --> DB
WEAR --> DB
DOCS --> DB
WS --> WEAR
REDIS -.-> HEALTH
REDIS -.-> DASH
```

**Diagram sources**
- [server.js:58-64](file://backend/server.js#L58-L64)
- [server.js:20-33](file://backend/server.js#L20-L33)
- [redis.js:5-34](file://backend/redis.js#L5-L34)

**Section sources**
- [server.js:58-77](file://backend/server.js#L58-L77)
- [dashboardRoutes.js:1-15](file://backend/routes/dashboardRoutes.js#L1-L15)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [alertRoutes.js:1-11](file://backend/routes/alertRoutes.js#L1-L11)

## Core Components
- Dashboard controller aggregates patient vitals, risk trends, and alerts for a doctor’s view.
- Health controller manages health record lifecycle, triggers ML analysis, and longitudinal analysis.
- Alert controller handles doctor-specific alerts and read status.
- ML service computes risk scores, risk levels, trends, and recommendations from health domains.
- Baseline service maintains recent patient vitals baselines for comparison.
- WebSocket server supports real-time telemetry streams.
- Redis client provides optional caching for performance.

**Section sources**
- [dashboardController.js:1-42](file://backend/controllers/dashboardController.js#L1-L42)
- [healthController.js:9-73](file://backend/controllers/healthController.js#L9-L73)
- [alertController.js:1-45](file://backend/controllers/alertController.js#L1-L45)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [server.js:20-33](file://backend/server.js#L20-L33)
- [redis.js:5-34](file://backend/redis.js#L5-L34)

## Architecture Overview
The dashboard and analytics pipeline integrates MongoDB for persistence, Express for REST, Socket.IO for real-time telemetry, and a separate FastAPI ML service for advanced analysis.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Auth as "Auth Middleware"
participant Dash as "Dashboard Route"
participant DashCtl as "Dashboard Controller"
participant Health as "Health Model"
participant Alert as "Alert Model"
Client->>Auth : "GET /api/dashboard/patient/ : patientId"
Auth-->>Dash : "Authorized (doctor)"
Dash->>DashCtl : "getPatientTimeline()"
DashCtl->>Health : "Find vitals by patient (sorted)"
DashCtl->>Alert : "Find alerts by patient (sorted)"
DashCtl-->>Dash : "Aggregated timeline + alerts"
Dash-->>Client : "200 OK JSON"
```

**Diagram sources**
- [dashboardRoutes.js:7-12](file://backend/routes/dashboardRoutes.js#L7-L12)
- [dashboardController.js:9-41](file://backend/controllers/dashboardController.js#L9-L41)
- [HealthRecord.js:14-87](file://backend/models/HealthRecord.js#L14-L87)
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)

## Detailed Component Analysis

### Dashboard Endpoints

#### Endpoint: Get Patient Timeline
- Method: GET
- URL: /api/dashboard/patient/:patientId
- Authentication: JWT required
- Authorization: doctor
- Request params:
  - patientId: ObjectId
- Response shape:
  - success: boolean
  - data:
    - vitalsTimeline: array of objects with fields:
      - date: ISO date
      - heartRate: number|null
      - systolic: number|null
      - diastolic: number|null
      - oxygenSaturation: number|null
    - riskTimeline: array of objects with fields:
      - date: ISO date
      - riskScore: number|null
    - alerts: array of alert objects (see Alerts section)

Processing logic:
- Fetch HealthRecord entries for the patient sorted by recordDate ascending.
- Fetch Alert entries for the patient sorted by createdAt descending.
- Map records to vitalsTimeline and riskTimeline.
- Return combined payload.

**Section sources**
- [dashboardRoutes.js:7-12](file://backend/routes/dashboardRoutes.js#L7-L12)
- [dashboardController.js:9-41](file://backend/controllers/dashboardController.js#L9-L41)
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)

### Analytics Endpoints

#### Endpoint: Create Health Record
- Method: POST
- URL: /api/health/records
- Authentication: JWT required
- Authorization: doctor or patient (auto-assigns patient)
- Request body: HealthRecord fields (see model)
- Response: Created HealthRecord with aiAnalysis and riskScore populated

Processing logic:
- Auto-assign patient/doctor based on requester role.
- Persist HealthRecord.
- Invoke ML service to compute aiAnalysis and riskScore.
- Save analysis back to record.
- Optionally trigger alert creation if riskScore threshold met.
- Log audit event.
- Asynchronously update patient baseline.

**Section sources**
- [healthRoutes.js:14-16](file://backend/routes/healthRoutes.js#L14-L16)
- [healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)

#### Endpoint: Get Health Records (List)
- Method: GET
- URL: /api/health/records
- Query params:
  - patientId: ObjectId (required for patients; doctors can omit)
- Response: Array of HealthRecord with population of doctor and patient

**Section sources**
- [healthRoutes.js:14-16](file://backend/routes/healthRoutes.js#L14-L16)
- [healthController.js:80-105](file://backend/controllers/healthController.js#L80-L105)

#### Endpoint: Get Single Health Record
- Method: GET
- URL: /api/health/records/:id
- Response: HealthRecord with populated doctor and patient

**Section sources**
- [healthRoutes.js:18-20](file://backend/routes/healthRoutes.js#L18-L20)
- [healthController.js:157-177](file://backend/controllers/healthController.js#L157-L177)

#### Endpoint: Update Health Record
- Method: PUT
- URL: /api/health/records/:id
- Authorization: doctor
- Response: Updated HealthRecord
- Post-update: Baseline recalculated asynchronously

**Section sources**
- [healthRoutes.js:18-20](file://backend/routes/healthRoutes.js#L18-L20)
- [healthController.js:184-214](file://backend/controllers/healthController.js#L184-L214)

#### Endpoint: Longitudinal Analysis
- Method: GET
- URL: /api/health/analysis/longitudinal/:patientId
- Query params:
  - startDate: ISO date
  - endDate: ISO date
- Response: { records, analysis } where analysis is produced by ML service

Processing logic:
- Filter HealthRecord by patientId and optional date range.
- Forward records to ML service for longitudinal analysis.
- Return original records plus ML analysis.

**Section sources**
- [healthRoutes.js:22-26](file://backend/routes/healthRoutes.js#L22-L26)
- [healthController.js:112-150](file://backend/controllers/healthController.js#L112-L150)

### Alerts Endpoints

#### Endpoint: Get Doctor Alerts
- Method: GET
- URL: /api/alerts
- Response: { success: boolean, count: number, data: Alert[] } with patient populated

**Section sources**
- [alertRoutes.js:7-8](file://backend/routes/alertRoutes.js#L7-L8)
- [alertController.js:8-22](file://backend/controllers/alertController.js#L8-L22)

#### Endpoint: Mark Alert as Read
- Method: PUT
- URL: /api/alerts/:id/read
- Response: Updated Alert

**Section sources**
- [alertRoutes.js:8](file://backend/routes/alertRoutes.js#L8)
- [alertController.js:29-44](file://backend/controllers/alertController.js#L29-L44)

### Data Models

#### HealthRecord
Fields include:
- Identity: patient, doctor
- recordDate, timestamps
- vitals: bloodPressure (systolic, diastolic), heartRate, temperature, weight, height, bmi, oxygenSaturation
- labResults: bloodSugar, hba1c, cholesterol (total, ldl, hdl, triglycerides), hemoglobin
- wearable: steps, sleepHours, stressScore, aqi, ambientTemp, humidity, altitude
- lifestyle: smokingStatus, diabetesStatus, familyHistory, activityLevel
- symptoms, diagnosis, medications[], notes, attachments[]
- riskScore: number (0–100)
- aiAnalysis: riskLevel, riskScore, trendDetected, riskFactors[], recommendations[], confidence

Processing logic:
- BMI computed via pre-save hook from weight and height.

**Section sources**
- [HealthRecord.js:4-99](file://backend/models/HealthRecord.js#L4-L99)

#### Alert
Fields include:
- patient, doctor
- type: enum ["critical","warning","info"]
- category: enum ["vitals","medication","appointment","risk-detection"]
- title, message
- isRead, createdAt
- metadata: healthRecordId, riskScore, actionRequired

**Section sources**
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)

#### Baseline
Fields include:
- patient (unique)
- vitals: heartRate (mean, std), systolic (mean, std), diastolic (mean, std), oxygenSaturation (mean, std)
- sampleCount, lastUpdated

**Section sources**
- [Baseline.js:3-36](file://backend/models/Baseline.js#L3-L36)

### ML Risk Engine
The ML service computes:
- riskScore: 0–100
- riskLevel: categorical
- trendDetected: textual summary
- riskFactors: list of detected risk domains
- recommendations: list of actionable suggestions
- confidence: derived from available data points

Processing logic:
- Aggregates contributions from blood pressure, cholesterol, heart rate, SpO2, BMI, glucose, smoking, family history, steps, sleep, stress, AQI, altitude/temperature.
- Caps riskScore to 0–100 and assigns riskLevel.
- Derives trendDetected based on highest-risk observations.
- Computes confidence proportional to data completeness.

**Section sources**
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)

### Baseline Service
Updates patient baseline statistics using the latest up to 20 records:
- Filters records by patient and sorts by recordDate ascending.
- Requires at least 3 samples per vital to compute mean and standard deviation.
- Upserts Baseline with sampleCount and lastUpdated.

**Section sources**
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)

### Real-Time Data Updates (WebSocket)
- Socket.IO server initialized and attached to HTTP server.
- Emits handled in wearable ingestion; telemetry streams are emitted when data arrives.
- No mock data; real-time telemetry originates from wearable ingestion.

**Section sources**
- [server.js:20-33](file://backend/server.js#L20-L33)

### Caching Strategy (Redis)
- Redis client created with configurable host/port.
- On startup, server attempts to set/get a test key to validate connectivity.
- If unavailable, service continues without cache.
- Redis exports connectRedis and getRedisClient for reuse.

Usage recommendations:
- Cache dashboard aggregations (e.g., vitalsTimeline/riskTimeline) keyed by patientId and time window.
- Cache ML analysis results for longitudinal queries when appropriate.
- Set TTLs aligned with data freshness requirements.

**Section sources**
- [server.js:86-97](file://backend/server.js#L86-L97)
- [redis.js:5-34](file://backend/redis.js#L5-L34)

### Filtering and Sorting Capabilities
- Dashboard timeline:
  - Sort vitals by recordDate ascending
  - Sort alerts by createdAt descending
- Health records:
  - Sort by recordDate descending (default)
  - Optional date-range filter via query parameters
- Alerts:
  - Sorted by createdAt descending

**Section sources**
- [dashboardController.js:13-19](file://backend/controllers/dashboardController.js#L13-L19)
- [healthController.js:92-95](file://backend/controllers/healthController.js#L92-L95)
- [healthController.js:119-124](file://backend/controllers/healthController.js#L119-L124)

### Integrations and Clinical Decision Support
- Longitudinal analysis integrates with an external ML service via HTTP POST to /api/longitudinal-analysis.
- Risk thresholds trigger alert creation when riskScore meets or exceeds configured levels.
- aiAnalysis fields (riskScore, riskLevel, trendDetected, riskFactors, recommendations, confidence) support automated health summaries and decision support workflows.

**Section sources**
- [healthController.js:131-138](file://backend/controllers/healthController.js#L131-L138)
- [routes.py:11-13](file://ml-models/app/routes.py#L11-L13)
- [main.py:5-7](file://ml-models/main.py#L5-L7)

## Dependency Analysis

```mermaid
graph LR
DashRoute["/api/dashboard/patient/:pid"] --> DashCtl["dashboardController"]
DashCtl --> HealthModel["HealthRecord model"]
DashCtl --> AlertModel["Alert model"]
HealthRoute["/api/health/*"] --> HealthCtl["healthController"]
HealthCtl --> HealthModel
HealthCtl --> AlertModel
HealthCtl --> BaselineSvc["baselineService"]
HealthCtl --> ML["mlService"]
HealthCtl --> Audit["auditLogger"]
AlertRoute["/api/alerts/*"] --> AlertCtl["alertController"]
AlertCtl --> AlertModel
Server["server.js"] --> DashRoute
Server --> HealthRoute
Server --> AlertRoute
Server --> WS["Socket.IO"]
Server --> Redis["redis.js"]
```

**Diagram sources**
- [server.js:58-64](file://backend/server.js#L58-L64)
- [dashboardRoutes.js:1-15](file://backend/routes/dashboardRoutes.js#L1-L15)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [alertRoutes.js:1-11](file://backend/routes/alertRoutes.js#L1-L11)
- [dashboardController.js:1-42](file://backend/controllers/dashboardController.js#L1-L42)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [alertController.js:1-45](file://backend/controllers/alertController.js#L1-L45)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [baselineService.js:1-34](file://backend/services/baselineService.js#L1-L34)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)
- [redis.js:1-39](file://backend/redis.js#L1-L39)

**Section sources**
- [server.js:58-77](file://backend/server.js#L58-L77)
- [dashboardController.js:1-42](file://backend/controllers/dashboardController.js#L1-L42)
- [healthController.js:1-215](file://backend/controllers/healthController.js#L1-L215)
- [alertController.js:1-45](file://backend/controllers/alertController.js#L1-L45)

## Performance Considerations
- Indexing recommendations:
  - HealthRecord: patient + recordDate composite index for timeline queries
  - Alert: patient + createdAt composite index for alert feeds
  - Baseline: patient unique index (already enforced)
- Pagination:
  - Use skip/take or cursor-based pagination for large datasets (e.g., vitalsTimeline)
- Caching:
  - Cache dashboard aggregations keyed by patientId and optional date range
  - Cache ML longitudinal results when data volume is high
- Asynchronous updates:
  - Baseline updates and alerts are non-blocking to reduce latency
- Query projection:
  - Select only required fields (as implemented) to minimize payload sizes
- Rate limiting:
  - Express rate limiter applied globally to mitigate abuse
- Real-time:
  - Use WebSocket for live telemetry; batch emissions to avoid overload

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Authentication failures:
  - Ensure Authorization header includes a valid Bearer token.
  - Verify JWT secret and token expiration.
- Authorization errors:
  - Confirm user role is doctor for dashboard and alert endpoints.
- MongoDB connectivity:
  - Startup logs indicate DB connection status; ensure credentials and network access.
- Redis availability:
  - If Redis fails to connect, server continues without cache; verify host/port and network.
- ML service timeouts:
  - Longitudinal analysis uses a timeout; adjust if needed or retry.
- WebSocket:
  - Confirm client connects to the Socket.IO server and that telemetry emission occurs in wearable ingestion.

**Section sources**
- [auth.js:5-41](file://backend/middleware/auth.js#L5-L41)
- [server.js:80-101](file://backend/server.js#L80-L101)
- [redis.js:21-33](file://backend/redis.js#L21-L33)
- [healthController.js:131-138](file://backend/controllers/healthController.js#L131-L138)

## Conclusion
The dashboard and analytics APIs provide a cohesive foundation for clinical monitoring and decision support. They combine robust data models, ML-driven risk assessment, real-time telemetry, and flexible filtering/sorting. By leveraging caching, asynchronous processing, and proper indexing, the system scales to handle large datasets while maintaining responsiveness.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### API Reference Summary

- GET /api/dashboard/patient/:patientId
  - Role: doctor
  - Response: vitalsTimeline, riskTimeline, alerts

- POST /api/health/records
  - Role: doctor or patient
  - Response: HealthRecord with aiAnalysis and riskScore

- GET /api/health/records
  - Role: doctor or patient
  - Query: patientId (optional for patients)
  - Response: Array of HealthRecord

- GET /api/health/records/:id
  - Role: doctor or patient
  - Response: HealthRecord

- PUT /api/health/records/:id
  - Role: doctor
  - Response: Updated HealthRecord

- GET /api/health/analysis/longitudinal/:patientId
  - Role: doctor or patient
  - Query: startDate, endDate
  - Response: { records, analysis }

- GET /api/alerts
  - Role: doctor
  - Response: { success, count, data }

- PUT /api/alerts/:id/read
  - Role: authenticated
  - Response: Updated Alert

**Section sources**
- [dashboardRoutes.js:7-12](file://backend/routes/dashboardRoutes.js#L7-L12)
- [healthRoutes.js:14-26](file://backend/routes/healthRoutes.js#L14-L26)
- [alertRoutes.js:7-8](file://backend/routes/alertRoutes.js#L7-L8)
- [alertRoutes.js:8](file://backend/routes/alertRoutes.js#L8)

### Data Aggregation Functions
- Timeline aggregation:
  - Sort by recordDate ascending for vitals and risk
  - Sort by createdAt descending for alerts
- Baseline computation:
  - Mean and standard deviation for heartRate, systolic, diastolic, oxygenSaturation from latest 20 records
- Risk scoring:
  - Sum weighted contributions across domains; cap to 0–100 and classify risk level
- Trend detection:
  - Derived from highest-risk observations; default stable baseline if none

**Section sources**
- [dashboardController.js:13-19](file://backend/controllers/dashboardController.js#L13-L19)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)