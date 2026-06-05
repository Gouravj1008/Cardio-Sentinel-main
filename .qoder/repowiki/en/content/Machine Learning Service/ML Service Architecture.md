# ML Service Architecture

<cite>
**Referenced Files in This Document**
- [main.py](file://ml-models/main.py)
- [routes.py](file://ml-models/app/routes.py)
- [analyzer.py](file://ml-models/services/analyzer.py)
- [risk_model.py](file://ml-models/models/risk_model.py)
- [trend_model.py](file://ml-models/models/trend_model.py)
- [Dockerfile](file://ml-models/Dockerfile)
- [requirements.txt](file://ml-models/requirements.txt)
- [docker-compose.yml](file://docker-compose.yml)
- [server.js](file://backend/server.js)
- [healthRoutes.js](file://backend/routes/healthRoutes.js)
- [errorHandler.js](file://backend/middleware/errorHandler.js)
- [mlService.js](file://backend/services/mlService.js)
- [api.js](file://backend/frontend/src/api/api.js)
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
This document describes the machine learning service architecture and FastAPI implementation for the Cardio Sentinel AI platform. It explains service initialization, routing structure, and API endpoint design, and documents the integration pattern between the Node.js backend and the Python ML service. It also covers HTTP communication protocols, data serialization formats, error handling mechanisms, Docker containerization, dependency management, deployment architecture, performance considerations, scaling strategies, monitoring approaches, service discovery, load balancing, fault tolerance, and guidelines for extending the service.

## Project Structure
The system consists of three primary services orchestrated via Docker Compose:
- Backend (Node.js/Express): Provides REST APIs, WebSocket telemetry, authentication, and orchestrates ML requests.
- Machine Learning Service (Python/FastAPI): Exposes endpoints for single-record and longitudinal risk analysis.
- Frontend (React/Vite): Consumes the backend API and displays health insights.

```mermaid
graph TB
subgraph "Networking"
NET["bridge network 'cardio-network'"]
end
subgraph "Backend Service"
BE["Express Server<br/>server.js"]
ROUTES["Health Routes<br/>healthRoutes.js"]
ERR["Error Handler<br/>errorHandler.js"]
MLJS["Legacy ML Engine<br/>mlService.js"]
end
subgraph "ML Service"
FA["FastAPI App<br/>main.py"]
RT["Analysis Routes<br/>routes.py"]
SVC["Analyzer Service<br/>analyzer.py"]
RISK["Risk Model<br/>risk_model.py"]
TREND["Trend Model<br/>trend_model.py"]
end
subgraph "Infrastructure"
MONGO["MongoDB"]
REDIS["Redis"]
end
FE["Frontend (React)"]
NET --> BE
NET --> FA
BE --> FA
BE --> MONGO
BE --> REDIS
FA --> MONGO
FE --> BE
BE --> ROUTES
BE --> ERR
BE --> MLJS
FA --> RT
RT --> SVC
SVC --> RISK
SVC --> TREND
```

**Diagram sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [main.py:1-8](file://ml-models/main.py#L1-L8)
- [routes.py:1-14](file://ml-models/app/routes.py#L1-L14)
- [analyzer.py:1-27](file://ml-models/services/analyzer.py#L1-L27)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)

**Section sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [main.py:1-8](file://ml-models/main.py#L1-L8)

## Core Components
- FastAPI Application: Initializes the ML service and exposes health and analysis endpoints.
- Analysis Router: Defines POST endpoints for single-record and longitudinal analysis.
- Analyzer Service: Bridges FastAPI endpoints to ML models and returns standardized JSON responses.
- Risk/Trend Models: Implement rule-based and statistical trend detection logic.
- Backend Orchestration: Express server handles authentication, routes, and forwards analysis requests to the ML service.
- Frontend API Client: Axios-based client configured with base URL and bearer token injection.

**Section sources**
- [main.py:1-8](file://ml-models/main.py#L1-L8)
- [routes.py:1-14](file://ml-models/app/routes.py#L1-L14)
- [analyzer.py:1-27](file://ml-models/services/analyzer.py#L1-L27)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)

## Architecture Overview
The ML service is a stateless FastAPI application containerized with Python slim base image, exposing two primary endpoints:
- GET "/": Returns service health status.
- POST "/analyze": Accepts a structured record payload and returns risk metrics.
- POST "/longitudinal-analysis": Accepts multiple records and detects trends.

The backend orchestrates requests to the ML service via HTTP, passing serialized JSON payloads and receiving JSON responses. Error handling is centralized in the backend middleware, while the ML service relies on FastAPI’s automatic validation and serialization.

```mermaid
sequenceDiagram
participant FE as "Frontend"
participant BE as "Backend (Express)"
participant ML as "ML Service (FastAPI)"
FE->>BE : "POST /api/health/records" with patient data
BE->>BE : "Authorize and validate"
BE->>ML : "POST http : //ml-service : 8000/analyze"
ML-->>BE : "JSON {riskScore, riskFactors, recommendations, confidence}"
BE-->>FE : "Forward analysis result"
Note over BE,ML : "Longitudinal analysis follows similar flow"
```

**Diagram sources**
- [server.js:1-130](file://backend/server.js#L1-L130)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [routes.py:1-14](file://ml-models/app/routes.py#L1-L14)

## Detailed Component Analysis

### FastAPI Application Initialization
- Creates a FastAPI app instance.
- Registers a root health endpoint returning a simple JSON status.
- Exposes the analysis router module for additional endpoints.

```mermaid
flowchart TD
Start(["Import FastAPI"]) --> CreateApp["Create app instance"]
CreateApp --> RegisterRoot["Register GET '/' handler"]
RegisterRoot --> ImportRouter["Import and mount analysis router"]
ImportRouter --> End(["Ready"])
```

**Diagram sources**
- [main.py:1-8](file://ml-models/main.py#L1-L8)
- [routes.py:1-14](file://ml-models/app/routes.py#L1-L14)

**Section sources**
- [main.py:1-8](file://ml-models/main.py#L1-L8)

### Analysis Router and Endpoints
- APIRouter defines two POST endpoints:
  - POST "/analyze": Accepts a structured request object and returns a risk assessment.
  - POST "/longitudinal-analysis": Accepts a list of records and returns detected trends.

```mermaid
classDiagram
class Router {
+POST "/analyze"
+POST "/longitudinal-analysis"
}
class AnalyzerService {
+analyze_record(record) dict
+analyze_longitudinal(records) dict
}
Router --> AnalyzerService : "calls"
```

**Diagram sources**
- [routes.py:1-14](file://ml-models/app/routes.py#L1-L14)
- [analyzer.py:1-27](file://ml-models/services/analyzer.py#L1-L27)

**Section sources**
- [routes.py:1-14](file://ml-models/app/routes.py#L1-L14)

### Analyzer Service Implementation
- Converts raw vitals into a risk assessment using the risk model.
- Detects trends across multiple records using the trend model.
- Returns a standardized JSON response with risk metrics and recommendations.

```mermaid
flowchart TD
In(["Input record(s)"]) --> CheckType{"Single or multiple?"}
CheckType --> |Single| Risk["calculate_cardio_risk(vitals)"]
CheckType --> |Multiple| Trends["detect_trends(records)"]
Risk --> BuildResp["Build {riskScore, riskFactors, recommendations, confidence}"]
Trends --> BuildResp2["Build {trendDetected, summary}"]
BuildResp --> Out(["Return JSON"])
BuildResp2 --> Out
```

**Diagram sources**
- [analyzer.py:1-27](file://ml-models/services/analyzer.py#L1-L27)
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)
- [trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)

**Section sources**
- [analyzer.py:1-27](file://ml-models/services/analyzer.py#L1-L27)

### Risk Model Logic
- Implements rule-based scoring for heart rate, blood pressure, oxygen saturation, and BMI.
- Caps risk score at 100 and returns risk factors list.

```mermaid
flowchart TD
Start(["vitals dict"]) --> HR["Check resting heart rate"]
Start --> BP["Check systolic/diastolic"]
Start --> O2["Check SpO2"]
Start --> BMI["Check BMI"]
HR --> Acc["Accumulate risk factors"]
BP --> Acc
O2 --> Acc
BMI --> Acc
Acc --> Cap["Cap to 100"]
Cap --> Ret["Return {riskScore, riskFactors}"]
```

**Diagram sources**
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)

**Section sources**
- [risk_model.py:1-41](file://ml-models/models/risk_model.py#L1-L41)

### Trend Model Logic
- Computes linear trends for heart rate and systolic blood pressure across multiple records.
- Returns detected trend messages.

```mermaid
flowchart TD
Start(["records list"]) --> Extract["Extract heartRate and systolic"]
Extract --> LenCheck{"Enough points?"}
LenCheck --> |No| None["Return empty trends"]
LenCheck --> |Yes| FitHR["Linear fit heartRate"]
LenCheck --> FitBP["Linear fit systolic"]
FitHR --> HRUp{"Slope > 1?"}
FitBP --> BPUp{"Slope > 1?"}
HRUp --> |Yes| AddHR["Add 'increasing HR' trend"]
HRUp --> |No| SkipHR["Skip"]
BPUp --> |Yes| AddBP["Add 'worsening BP' trend"]
BPUp --> |No| SkipBP["Skip"]
AddHR --> Merge["Merge trends"]
AddBP --> Merge
SkipHR --> Merge
SkipBP --> Merge
Merge --> Ret["Return trends list"]
None --> Ret
```

**Diagram sources**
- [trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)

**Section sources**
- [trend_model.py:1-29](file://ml-models/models/trend_model.py#L1-L29)

### Backend Orchestration and Integration
- Express server initializes database connections, Redis, and Socket.IO.
- Health endpoint provides operational status.
- Routes define CRUD for health records and a longitudinal analysis endpoint.
- Error handling middleware centralizes error responses.
- Legacy ML engine exists for domain-specific calculations; the ML service provides modern FastAPI endpoints.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Express as "Express Server"
participant Mongo as "MongoDB"
participant Redis as "Redis"
participant ML as "ML Service"
Client->>Express : "GET /health"
Express->>Mongo : "Health check"
Express->>Redis : "Health check"
Express-->>Client : "{success, message, timestamp}"
Client->>Express : "POST /api/health/records"
Express->>Express : "Authorization and validation"
Express->>ML : "POST /analyze"
ML-->>Express : "Analysis result"
Express-->>Client : "Response"
```

**Diagram sources**
- [server.js:1-130](file://backend/server.js#L1-L130)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)

**Section sources**
- [server.js:1-130](file://backend/server.js#L1-L130)
- [healthRoutes.js:1-29](file://backend/routes/healthRoutes.js#L1-L29)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [mlService.js:1-150](file://backend/services/mlService.js#L1-L150)

### Frontend API Client
- Axios client configured with dynamic base URL and automatic bearer token injection from local storage.

**Section sources**
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)

## Dependency Analysis
- Python ML Service dependencies are declared in requirements.txt and installed at container build time.
- FastAPI and Uvicorn provide the ASGI server and routing framework.
- NumPy, Pandas, Scikit-learn, and joblib support numerical computations and persistence.
- pydantic validates request schemas; python-multipart enables multipart form parsing.

```mermaid
graph LR
REQ["requirements.txt"] --> IMG["Python 3.10 Slim Image"]
IMG --> APP["FastAPI App"]
APP --> UV["Uvicorn"]
APP --> PYD["pydantic"]
APP --> NUM["NumPy"]
APP --> PANDAS["Pandas"]
APP --> SK["Scikit-learn"]
APP --> JOBLIB["joblib"]
APP --> MP["python-multipart"]
```

**Diagram sources**
- [requirements.txt:1-9](file://ml-models/requirements.txt#L1-L9)
- [Dockerfile:1-13](file://ml-models/Dockerfile#L1-L13)

**Section sources**
- [requirements.txt:1-9](file://ml-models/requirements.txt#L1-L9)
- [Dockerfile:1-13](file://ml-models/Dockerfile#L1-L13)

## Performance Considerations
- Containerization: Use Python slim base image to minimize footprint; ensure only required packages are installed.
- Endpoint Design: Keep endpoints stateless; offload caching to Redis or external stores.
- Data Serialization: Prefer JSON payloads; avoid large binary attachments; compress where appropriate.
- Numerical Efficiency: Leverage NumPy for vectorized operations; consider batching longitudinal analyses.
- Concurrency: Uvicorn supports asynchronous workers; tune worker count per CPU cores.
- Caching: Cache frequent model predictions keyed by input hashes; invalidate on model updates.
- Monitoring: Instrument endpoints with latency histograms and error rates; track resource utilization.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Service Health: Verify GET "/" returns the expected status message.
- Backend Health: Confirm the backend health endpoint responds with success and timestamp.
- Error Responses: Centralized error handler returns structured errors; inspect logs for CastError, duplicate keys, and validation failures.
- Network Connectivity: Ensure Docker Compose networking is healthy; verify service URLs and exposed ports.
- Authentication: Confirm bearer tokens are present in frontend requests; check backend authorization middleware.

**Section sources**
- [main.py:1-8](file://ml-models/main.py#L1-L8)
- [server.js:78-85](file://backend/server.js#L78-L85)
- [errorHandler.js:1-33](file://backend/middleware/errorHandler.js#L1-L33)
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)

## Conclusion
The ML service provides a clean, modular architecture for cardiovascular risk analysis with clear separation of concerns between routing, analytics, and models. The backend integrates seamlessly with the ML service via HTTP, enabling scalable deployment and future enhancements. Robust error handling, containerization, and observability practices support reliable operation in production environments.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### HTTP Communication Protocols and Data Formats
- Protocol: HTTP/HTTPS over TCP.
- Methods: GET for health checks; POST for analysis requests.
- Media Type: application/json.
- Authentication: Bearer token injected by frontend client; backend enforces authorization middleware.

**Section sources**
- [api.js:1-16](file://backend/frontend/src/api/api.js#L1-L16)
- [server.js:1-130](file://backend/server.js#L1-L130)

### Service Discovery, Load Balancing, and Fault Tolerance
- Service Discovery: Docker Compose resolves service names to internal IPs; use service aliases for clarity.
- Load Balancing: Scale the ML service horizontally behind a reverse proxy or compose-scale mechanism.
- Fault Tolerance: Implement circuit breakers around ML service calls; configure health checks and restart policies.

**Section sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

### Extending the Service
- Adding New Endpoints:
  - Define a new route in the analysis router with appropriate request/response models.
  - Implement the handler function in the analyzer service.
  - Wire the model logic in the models directory.
- Customizing Response Formats:
  - Extend the analyzer service to include additional fields.
  - Ensure backward compatibility by adding optional fields.
- Implementing Health Checks:
  - Add a dedicated health endpoint returning service status and dependencies health.

**Section sources**
- [routes.py:1-14](file://ml-models/app/routes.py#L1-L14)
- [analyzer.py:1-27](file://ml-models/services/analyzer.py#L1-L27)
- [main.py:1-8](file://ml-models/main.py#L1-L8)