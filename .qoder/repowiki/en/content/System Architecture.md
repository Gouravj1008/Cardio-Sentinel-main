# System Architecture

<cite>
**Referenced Files in This Document**
- [docker-compose.yml](file://docker-compose.yml)
- [backend/server.js](file://backend/server.js)
- [backend/config/database.js](file://backend/config/database.js)
- [backend/routes/healthRoutes.js](file://backend/routes/healthRoutes.js)
- [backend/controllers/healthController.js](file://backend/controllers/healthController.js)
- [backend/services/mlService.js](file://backend/services/mlService.js)
- [backend/frontend/src/pages/Dashboard.jsx](file://backend/frontend/src/pages/Dashboard.jsx)
- [backend/frontend/src/App.jsx](file://backend/frontend/src/App.jsx)
- [backend/frontend/package.json](file://backend/frontend/package.json)
- [ml-models/main.py](file://ml-models/main.py)
- [ml-models/models/risk_model.py](file://ml-models/models/risk_model.py)
- [backend/models/HealthRecord.js](file://backend/models/HealthRecord.js)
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
Cardio-Sentinel is a containerized microservices platform designed to monitor cardiovascular health in real time. It integrates a backend API, a React-based frontend, a dedicated machine learning service, and persistent data stores. The system emphasizes:
- Microservices architecture with clear separation between backend API, frontend applications, machine learning service, and database layers
- Containerized deployment using Docker Compose with explicit service dependencies and a shared network
- Real-time communication via WebSocket connections and Socket.IO for live telemetry streaming
- End-to-end data flow from health records and wearables through ingestion, analysis, alerts, and storage
- Security, monitoring, and operational resilience through health checks, rate limiting, and structured logging

## Project Structure
The repository organizes functionality by runtime domain:
- backend: Express-based API server, routes, controllers, models, services, Redis/MongoDB connectivity, and a React frontend app
- ml-models: Standalone FastAPI service exposing ML endpoints for risk analysis
- frontend: Next.js application for UI and visualization
- docker-compose.yml: Defines services, networks, volumes, and inter-service dependencies

```mermaid
graph TB
subgraph "Runtime Domains"
A["backend<br/>Express API + Socket.IO"]
B["ml-models<br/>FastAPI ML Service"]
C["frontend<br/>React Dashboard"]
D["database<br/>MongoDB"]
E["cache<br/>Redis"]
end
subgraph "Deployment"
F["Docker Compose"]
G["Network: cardio-network"]
end
F --> A
F --> B
F --> C
F --> D
F --> E
A --> D
A --> E
A --> B
C --> A
B --> D
A -. "health checks" .-> D
A -. "health checks" .-> E
```

**Diagram sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [backend/server.js:17-114](file://backend/server.js#L17-L114)

**Section sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [backend/server.js:17-114](file://backend/server.js#L17-L114)

## Core Components
- Backend API (Express + Socket.IO): Provides REST endpoints for authentication, health records, alerts, dashboards, and wearable data. Implements WebSocket telemetry streaming and integrates with MongoDB and Redis.
- Machine Learning Service (FastAPI): Hosts ML models for risk scoring and longitudinal analysis, invoked by the backend.
- Frontend Applications: React-based dashboard for real-time telemetry and administrative tasks; Next.js UI for broader application needs.
- Database Layer: MongoDB for storing health records, users, alerts, and related artifacts.
- Cache Layer: Redis for session caching and transient state.

Responsibilities:
- Backend API: Authentication, authorization, data ingestion, alerting, analytics orchestration, and real-time event broadcasting.
- ML Service: Risk scoring, trend analysis, and model inference for longitudinal insights.
- Frontend: User interface, real-time charting, and WebSocket-driven telemetry updates.
- Database: Persistent storage and retrieval of health data and system state.
- Cache: High-speed key-value operations to support session and hot-path caching.

**Section sources**
- [backend/server.js:17-114](file://backend/server.js#L17-L114)
- [backend/routes/healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [backend/controllers/healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [backend/services/mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [ml-models/main.py:1-8](file://ml-models/main.py#L1-L8)
- [backend/models/HealthRecord.js:4-99](file://backend/models/HealthRecord.js#L4-L99)

## Architecture Overview
The system follows a microservices pattern with bounded contexts:
- Backend API service exposes REST endpoints and manages real-time telemetry via Socket.IO
- ML Service encapsulates machine learning logic and is invoked by the backend
- Frontend consumes REST APIs and subscribes to WebSocket streams for live updates
- MongoDB persists health records and related entities
- Redis provides caching and transient state

```mermaid
graph TB
subgraph "Client Layer"
FE["React Dashboard<br/>Dashboard.jsx"]
end
subgraph "API Layer"
API["Express Server<br/>server.js"]
WS["Socket.IO Server"]
end
subgraph "ML Layer"
ML["FastAPI ML Service<br/>main.py"]
end
subgraph "Data Layer"
DB["MongoDB"]
RC["Redis"]
end
FE --> |HTTP| API
FE --> |WebSocket| WS
API --> |MongoDB| DB
API --> |Redis| RC
API --> |HTTP| ML
WS --> |broadcast| FE
```

**Diagram sources**
- [backend/server.js:17-114](file://backend/server.js#L17-L114)
- [backend/frontend/src/pages/Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [ml-models/main.py:1-8](file://ml-models/main.py#L1-L8)
- [backend/config/database.js:4-17](file://backend/config/database.js#L4-L17)

## Detailed Component Analysis

### Backend API Service
- Real-time telemetry: Initializes Socket.IO, emits periodic mock telemetry, and logs connection lifecycle.
- Security and resilience: Helmet for secure headers, rate limiting, CORS enabled, and graceful error handling.
- Data persistence: Uses Mongoose to connect to MongoDB; performs health checks and logs connection status.
- Routing and controllers: Exposes health record CRUD and analysis endpoints; integrates with ML service and alerting.

```mermaid
sequenceDiagram
participant Client as "React Dashboard"
participant API as "Express Server"
participant ML as "ML Service"
participant DB as "MongoDB"
Client->>API : "POST /api/health/records"
API->>DB : "Create HealthRecord"
API->>API : "Local ML analysis via mlService.js"
API->>ML : "HTTP POST /api/longitudinal-analysis"
ML-->>API : "Analysis response"
API-->>Client : "Created record with risk score"
```

**Diagram sources**
- [backend/controllers/healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)
- [backend/services/mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [backend/server.js:71-85](file://backend/server.js#L71-L85)

**Section sources**
- [backend/server.js:17-114](file://backend/server.js#L17-L114)
- [backend/config/database.js:4-17](file://backend/config/database.js#L4-L17)
- [backend/routes/healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [backend/controllers/healthController.js:14-73](file://backend/controllers/healthController.js#L14-L73)

### Machine Learning Service
- Endpoint exposure: Minimal root endpoint indicates service availability.
- Risk modeling: Risk scoring logic aligns with WHO/AHA guidelines and incorporates vitals, labs, lifestyle, and wearables.
- Longitudinal analysis: Invoked by backend to compute trends across temporal records.

```mermaid
flowchart TD
Start(["Incoming Health Record"]) --> Extract["Extract vitals, labs, lifestyle, wearables"]
Extract --> BP["Evaluate Blood Pressure"]
Extract --> Chol["Evaluate Cholesterol"]
Extract --> HR["Evaluate Heart Rate"]
Extract --> SpO2["Evaluate Oxygen Saturation"]
Extract --> BMI["Evaluate BMI"]
Extract --> Glu["Evaluate Glucose/HbA1c"]
Extract --> Smoke["Evaluate Smoking Status"]
Extract --> FH["Evaluate Family History"]
Extract --> Act["Evaluate Activity/Sleep/Stress/AQI"]
BP --> Combine["Combine weighted risk factors"]
Chol --> Combine
HR --> Combine
SpO2 --> Combine
BMI --> Combine
Glu --> Combine
Smoke --> Combine
FH --> Combine
Act --> Combine
Combine --> Cap["Cap to 0–100"]
Cap --> Classify["Classify risk level"]
Classify --> Output(["Risk Score, Level, Factors, Recommendations"])
```

**Diagram sources**
- [backend/services/mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [ml-models/models/risk_model.py:3-41](file://ml-models/models/risk_model.py#L3-L41)

**Section sources**
- [ml-models/main.py:1-8](file://ml-models/main.py#L1-L8)
- [backend/services/mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [ml-models/models/risk_model.py:3-41](file://ml-models/models/risk_model.py#L3-L41)

### Frontend Applications
- React Dashboard: Subscribes to WebSocket telemetry, renders live charts, and interacts with backend REST endpoints for patient and record management.
- Routing and protection: Uses React Router with protected routes and token-based navigation.
- Dependencies: Axios for HTTP, Socket.IO client for real-time updates, Recharts for visualization.

```mermaid
sequenceDiagram
participant UI as "Dashboard.jsx"
participant WS as "Socket.IO Client"
participant API as "Express Server"
UI->>WS : "Connect to ws : //localhost : 5000"
WS-->>UI : "telemetry_update"
UI->>API : "GET /doctor/patients"
API-->>UI : "Patient list"
UI->>API : "POST /doctor/patients"
API-->>UI : "Created"
```

**Diagram sources**
- [backend/frontend/src/pages/Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [backend/frontend/src/pages/Dashboard.jsx:66-83](file://backend/frontend/src/pages/Dashboard.jsx#L66-L83)
- [backend/frontend/src/App.jsx:25-28](file://backend/frontend/src/App.jsx#L25-L28)

**Section sources**
- [backend/frontend/src/pages/Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [backend/frontend/src/pages/Dashboard.jsx:66-83](file://backend/frontend/src/pages/Dashboard.jsx#L66-L83)
- [backend/frontend/src/App.jsx:25-28](file://backend/frontend/src/App.jsx#L25-L28)
- [backend/frontend/package.json:12-38](file://backend/frontend/package.json#L12-L38)

### Data Models and Storage
- HealthRecord schema captures vitals, labs, wearables, lifestyle, medications, and AI analysis fields. Pre-save hooks compute derived metrics (e.g., BMI).
- MongoDB connection is established at startup with robust error handling and production behavior.

```mermaid
erDiagram
HEALTH_RECORD {
objectid patient FK
objectid doctor FK
date recordDate
jsonb vitals
jsonb labResults
jsonb wearable
jsonb lifestyle
array symptoms
string diagnosis
array medications
string notes
number riskScore
jsonb aiAnalysis
}
USER {
objectid _id PK
string name
string email
string role
}
ALERT {
objectid _id PK
objectid patientId FK
objectid doctorId FK
json aiAnalysis
objectid recordId FK
date createdAt
}
HEALTH_RECORD }o--|| USER : "patient"
HEALTH_RECORD }o--|| USER : "doctor"
```

**Diagram sources**
- [backend/models/HealthRecord.js:4-99](file://backend/models/HealthRecord.js#L4-L99)

**Section sources**
- [backend/models/HealthRecord.js:4-99](file://backend/models/HealthRecord.js#L4-L99)
- [backend/config/database.js:4-17](file://backend/config/database.js#L4-L17)

## Dependency Analysis
Inter-service dependencies and runtime topology:
- Backend depends on MongoDB and Redis health for startup; ML service depends on MongoDB availability.
- Frontend depends on backend being reachable for API calls and WebSocket for telemetry.
- Services communicate over a shared Docker network named cardio-network.

```mermaid
graph LR
FE["frontend"] --> |HTTP| API["backend"]
FE --> |WebSocket| API
API --> |MongoDB| DB["mongo"]
API --> |Redis| RC["redis"]
API --> |HTTP| ML["ml-service"]
ML --> |MongoDB| DB
```

**Diagram sources**
- [docker-compose.yml:48-82](file://docker-compose.yml#L48-L82)
- [backend/server.js:92-114](file://backend/server.js#L92-L114)

**Section sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [backend/server.js:92-114](file://backend/server.js#L92-L114)

## Performance Considerations
- Real-time telemetry: Periodic emission of mock telemetry points; clients maintain bounded buffers to avoid memory growth.
- Rate limiting: Express rate limiter configured to mitigate abuse.
- Caching: Redis used for transient caching; health-checked during startup.
- Scalability: Current compose setup runs single instances; horizontal scaling requires load balancing and shared state considerations (e.g., Redis clustering, stateless backend pods).
- Network: Shared bridge network minimizes latency between services.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Startup failures: Backend validates MongoDB and Redis readiness; errors are logged and startup aborts in production.
- WebSocket connectivity: Verify frontend connects to the backend WebSocket endpoint and that CORS allows the origin.
- ML service invocation: Ensure ML_SERVICE_URL is correctly set and the ML service responds to requests within timeouts.
- Health checks: Compose healthchecks for MongoDB and Redis help diagnose down services.

**Section sources**
- [backend/server.js:92-114](file://backend/server.js#L92-L114)
- [backend/server.js:20-48](file://backend/server.js#L20-L48)
- [backend/controllers/healthController.js:130-138](file://backend/controllers/healthController.js#L130-L138)
- [docker-compose.yml:13-17](file://docker-compose.yml#L13-L17)
- [docker-compose.yml:28-32](file://docker-compose.yml#L28-L32)

## Conclusion
Cardio-Sentinel employs a clean microservices architecture with distinct layers for API, ML, frontend, and persistence. Docker Compose orchestrates service dependencies and networking, while Socket.IO enables real-time telemetry. The system’s modular design supports future enhancements such as model training pipelines, alerting integrations, and horizontal scaling strategies.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### System Boundary Definitions
- Internal boundaries:
  - Backend API: REST + WebSocket surface, data access, alerting, and analytics orchestration
  - ML Service: Model inference and scoring
  - Frontend: User-facing dashboards and telemetry visualization
  - Data Plane: MongoDB and Redis
- External boundaries:
  - Clients: Web browsers and mobile clients consuming REST and WebSocket
  - Integrations: Wearable device ingestion (via backend endpoints) and potential alert channels

[No sources needed since this section provides general guidance]

### Deployment Topology Options
- Local development: Single-node Docker Compose with shared network and mounted volumes for persistence
- Production hardening: Reverse proxy, TLS termination, secrets management, health probes, and autoscaling
- Observability: Add metrics, tracing, and centralized logging stacks alongside existing health checks

[No sources needed since this section provides general guidance]