# Deployment and Operations

<cite>
**Referenced Files in This Document**
- [docker-compose.yml](file://docker-compose.yml)
- [Dockerfile.txt](file://Dockerfile.txt)
- [backend/Dockerfile](file://backend/Dockerfile)
- [ml-models/Dockerfile](file://ml-models/Dockerfile)
- [backend/frontend/Dockerfile](file://backend/frontend/Dockerfile)
- [start.ps1](file://start.ps1)
- [start-local.ps1](file://start-local.ps1)
- [check-system.ps1](file://check-system.ps1)
- [backend/server.js](file://backend/server.js)
- [backend/config/database.js](file://backend/config/database.js)
- [backend/package.json](file://backend/package.json)
- [ml-models/main.py](file://ml-models/main.py)
- [ml-models/requirements.txt](file://ml-models/requirements.txt)
- [backend/frontend/package.json](file://backend/frontend/package.json)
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
This document provides comprehensive deployment and operations guidance for the Cardio-Sentinel platform. It covers containerization strategies, multi-service orchestration with Docker Compose, production deployment procedures, environment configuration, secrets management, infrastructure provisioning, CI/CD pipeline setup, automated testing integration, monitoring and logging, health checks and alerting, scaling and high availability, maintenance and disaster recovery, performance monitoring, and troubleshooting.

## Project Structure
The platform consists of:
- MongoDB for persistence
- Redis for caching and session-like operations
- ML microservice exposing a FastAPI endpoint
- Backend API service built with Express and Socket.IO
- Frontend React application served via Vite’s development server

Services are orchestrated using Docker Compose with a dedicated bridge network and named volumes for persistent storage.

```mermaid
graph TB
subgraph "Network: cardio-network"
MONGO["Service: mongo<br/>Port: 27017"]
REDIS["Service: redis<br/>Port: 6379"]
ML["Service: ml-service<br/>Port: 8000"]
BACKEND["Service: backend<br/>Port: 5000"]
FRONT["Service: frontend<br/>Port: 5173"]
end
FRONT --> BACKEND
BACKEND --> MONGO
BACKEND --> REDIS
BACKEND --> ML
```

**Diagram sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

**Section sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

## Core Components
- MongoDB: Data store for application entities and telemetry records.
- Redis: Caching and lightweight session-like storage; health-checked.
- ML microservice: FastAPI service exposing model inference capabilities.
- Backend API: Express server with Socket.IO for real-time telemetry, rate limiting, and security headers.
- Frontend: React/Vite application consuming the backend API.

Key runtime behaviors:
- Backend connects to MongoDB and Redis during startup and performs health checks.
- ML service is exposed internally on port 8000 and consumed by the backend.
- Frontend runs on port 5173 and proxies API requests to the backend.

**Section sources**
- [backend/server.js:1-130](file://backend/server.js#L1-L130)
- [backend/config/database.js:1-20](file://backend/config/database.js#L1-L20)
- [ml-models/main.py:1-8](file://ml-models/main.py#L1-L8)
- [backend/frontend/package.json:1-38](file://backend/frontend/package.json#L1-L38)

## Architecture Overview
The system uses a container-first approach with explicit service dependencies and health checks. The backend orchestrates connections to MongoDB and Redis, emits mock telemetry via Socket.IO, and exposes REST endpoints. The ML service is decoupled and accessed by the backend.

```mermaid
graph TB
CLIENT["Client Browser"]
FE["Frontend (Vite Dev)<br/>Port 5173"]
BE["Backend (Express)<br/>Port 5000"]
WS["Socket.IO Telemetry"]
ML["ML Microservice (FastAPI)<br/>Port 8000"]
DB["MongoDB<br/>Port 27017"]
CACHE["Redis<br/>Port 6379"]
CLIENT --> FE
FE --> BE
BE --> WS
BE --> ML
BE --> DB
BE --> CACHE
```

**Diagram sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [backend/server.js:1-130](file://backend/server.js#L1-L130)
- [ml-models/main.py:1-8](file://ml-models/main.py#L1-L8)

## Detailed Component Analysis

### Containerization Strategy
- Base images:
  - Python slim for ML service and generic Python apps.
  - Node alpine for backend and frontend services.
- Multi-stage builds:
  - Backend and frontend Dockerfiles copy dependencies and source, then expose runtime ports.
  - ML service Dockerfile mirrors a typical FastAPI/Uvicorn setup.
- Ports:
  - Backend: 5000
  - Frontend: 5173
  - ML service: 8000
  - MongoDB: 27017
  - Redis: 6379

Operational notes:
- Production-grade base images are used; ensure registry policies and scanning are applied in enterprise environments.
- Keep base images updated regularly and pin versions for reproducibility.

**Section sources**
- [backend/Dockerfile:1-14](file://backend/Dockerfile#L1-L14)
- [backend/frontend/Dockerfile:1-19](file://backend/frontend/Dockerfile#L1-L19)
- [ml-models/Dockerfile:1-13](file://ml-models/Dockerfile#L1-L13)
- [Dockerfile.txt:1-13](file://Dockerfile.txt#L1-L13)

### Docker Compose Orchestration
- Services:
  - mongo, redis, ml-service, backend, frontend
- Networks:
  - cardio-network bridge network isolates services.
- Volumes:
  - Named volumes for MongoDB and Redis data persistence.
- Health checks:
  - MongoDB ping via mongosh
  - Redis ping via redis-cli
- Dependencies:
  - backend waits for mongo and redis to be healthy before starting.
  - frontend depends on backend.
- Environment variables:
  - Database URIs, Redis host/port, JWT secret, ML service URL, Node environment, and port overrides.

Production hardening recommendations:
- Replace hardcoded secrets with externalized secrets management.
- Use restart policies suited to your environment.
- Add resource limits and CPU/memory constraints.
- Configure external load balancers and reverse proxies for production ingress.

**Section sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

### Startup and Development Scripts
- start.ps1:
  - Validates Docker, stops existing containers, builds and starts services in detached mode, waits, and prints access URLs.
- start-local.ps1:
  - Starts only databases, then launches ML service, backend, and frontend in separate terminals for local development.
- check-system.ps1:
  - Verifies Docker, Node.js, Python, optional Git, required directories and files, and port availability.

Operational guidance:
- Use start.ps1 for end-to-end local deployment.
- Use start-local.ps1 for iterative development of backend, frontend, and ML components.
- Use check-system.ps1 to pre-validate prerequisites before deployment.

**Section sources**
- [start.ps1:1-43](file://start.ps1#L1-L43)
- [start-local.ps1:1-51](file://start-local.ps1#L1-L51)
- [check-system.ps1:1-144](file://check-system.ps1#L1-L144)

### Backend Service Configuration
- Environment loading:
  - Uses dotenv to load .env from the backend directory.
- Database connection:
  - Attempts to connect to MongoDB using MONGODB_URI; exits in production if unavailable.
- Redis connectivity:
  - Establishes Redis client and performs a basic set/get health test.
- Security and routing:
  - Helmet for secure headers, CORS enabled, rate limiting configured, Socket.IO for telemetry streaming.
- Health endpoint:
  - GET /health returns platform status.
- Error handling:
  - Centralized error handler middleware and unhandled rejection handling.

Operational guidance:
- Ensure MONGODB_URI and REDIS_* variables are set appropriately.
- In production, configure JWT_SECRET and other secrets externally.
- Monitor /health endpoint for liveness/readiness.

**Section sources**
- [backend/server.js:1-130](file://backend/server.js#L1-L130)
- [backend/config/database.js:1-20](file://backend/config/database.js#L1-L20)
- [backend/package.json:1-29](file://backend/package.json#L1-L29)

### ML Microservice
- Built with FastAPI and Uvicorn.
- Minimal root endpoint for readiness verification.
- Exposed on port 8000 and consumed by backend via internal DNS.

Operational guidance:
- Scale ML service independently behind a reverse proxy or Kubernetes service.
- Add metrics and structured logging for observability.

**Section sources**
- [ml-models/main.py:1-8](file://ml-models/main.py#L1-L8)
- [ml-models/requirements.txt:1-9](file://ml-models/requirements.txt#L1-L9)
- [ml-models/Dockerfile:1-13](file://ml-models/Dockerfile#L1-L13)

### Frontend Service
- Vite-based React application.
- Development server runs on port 5173.
- Consumes backend API via environment variable VITE_API_URL.

Operational guidance:
- For production, build static assets and serve via Nginx/Apache or a CDN.
- Externalize API base URL via environment variables.

**Section sources**
- [backend/frontend/package.json:1-38](file://backend/frontend/package.json#L1-L38)
- [backend/frontend/Dockerfile:1-19](file://backend/frontend/Dockerfile#L1-L19)

## Dependency Analysis
- Runtime dependencies:
  - Backend depends on Express, Socket.IO, Helmet, rate limiting, Redis, Mongoose, and JWT.
  - ML service depends on FastAPI, Uvicorn, NumPy, Pandas, scikit-learn, joblib.
  - Frontend depends on React, Tailwind, Vite, and Axios.
- Compose dependencies:
  - backend depends on mongo and redis health.
  - frontend depends on backend.

```mermaid
graph LR
BE["Backend (Express)"]
ML["ML Service (FastAPI)"]
DB["MongoDB"]
RC["Redis"]
FE["Frontend (Vite)"]
FE --> BE
BE --> DB
BE --> RC
BE --> ML
```

**Diagram sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [backend/package.json:1-29](file://backend/package.json#L1-L29)
- [ml-models/requirements.txt:1-9](file://ml-models/requirements.txt#L1-L9)
- [backend/frontend/package.json:1-38](file://backend/frontend/package.json#L1-L38)

**Section sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [backend/package.json:1-29](file://backend/package.json#L1-L29)
- [ml-models/requirements.txt:1-9](file://ml-models/requirements.txt#L1-L9)
- [backend/frontend/package.json:1-38](file://backend/frontend/package.json#L1-L38)

## Performance Considerations
- Resource allocation:
  - Assign CPU and memory limits per service in Compose for predictable performance.
- Caching:
  - Use Redis for hot data and session caching; monitor hit rates.
- Database:
  - Ensure proper indexing and capped collections for telemetry streams.
- Networking:
  - Keep inter-service communication within the same bridge network to reduce latency.
- Observability:
  - Add Prometheus metrics and structured logs for latency and throughput analysis.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Docker not running:
  - Use check-system.ps1 to confirm Docker status; start Docker Desktop and rerun.
- Port conflicts:
  - check-system.ps1 reports port usage; free conflicting ports or adjust Compose mappings.
- MongoDB connection failures:
  - Verify MONGODB_URI and network connectivity; ensure mongo volume is mounted.
- Redis connection failures:
  - Confirm REDIS_HOST and REDIS_PORT; check health checks.
- Backend startup errors:
  - Review backend logs; ensure environment variables are set; note that backend exits if MongoDB is unavailable in production.
- ML service readiness:
  - Confirm ML service is healthy and reachable from backend; check internal DNS resolution.
- Frontend not connecting:
  - Verify VITE_API_URL points to backend; ensure backend is healthy.

**Section sources**
- [check-system.ps1:1-144](file://check-system.ps1#L1-L144)
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [backend/server.js:1-130](file://backend/server.js#L1-L130)

## Conclusion
The Cardio-Sentinel platform is designed for container-first deployment with clear separation of concerns across services. The provided Docker Compose configuration, scripts, and service definitions enable repeatable local and production deployments. For production, integrate secrets management, observability, load balancing, and CI/CD automation to achieve robust operations.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Environment Configuration and Secrets Management
- Current state:
  - JWT_SECRET and other sensitive keys are defined in Compose; they should be externalized.
- Recommendations:
  - Use Docker secrets or an external secret manager (e.g., HashiCorp Vault, AWS Secrets Manager).
  - Store non-production values in .env files under strict access control.
  - Rotate secrets periodically and enforce least privilege.

**Section sources**
- [docker-compose.yml:64-66](file://docker-compose.yml#L64-L66)

### Infrastructure Provisioning
- Local:
  - Use start.ps1 to provision all services with health checks.
- Remote:
  - Provision VMs or containers on cloud providers; apply firewall rules for ports 5000, 5173, 8000, 27017, 6379.
  - Use reverse proxies (Nginx) for TLS termination and load balancing.

**Section sources**
- [start.ps1:1-43](file://start.ps1#L1-L43)
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

### CI/CD Pipeline Setup
- Suggested stages:
  - Build: Build Docker images for backend, frontend, and ML service.
  - Test: Run unit/integration tests for backend and ML service.
  - Scan: Apply container image vulnerability scans.
  - Deploy: Push images to registry and deploy via Compose or Kubernetes.
- Artifacts:
  - Store test reports and scan results.
- Rollback:
  - Maintain tagged image versions for quick rollback.

[No sources needed since this section provides general guidance]

### Automated Testing Integration
- Backend:
  - Use npm test scripts and smoke tests for authentication and integration.
- ML service:
  - Add FastAPI test endpoints and pytest-based suites.
- Frontend:
  - Integrate Vite-based tests and linting in CI.

**Section sources**
- [backend/package.json:1-29](file://backend/package.json#L1-L29)

### Monitoring and Logging Strategies
- Logs:
  - Aggregate container logs centrally (e.g., ELK or similar).
- Metrics:
  - Expose Prometheus metrics from backend and ML service.
- Health checks:
  - Use Compose health checks plus application-level /health endpoints.
- Alerts:
  - Configure alerts for service downtime, slow response times, and error spikes.

**Section sources**
- [backend/server.js:78-85](file://backend/server.js#L78-L85)
- [docker-compose.yml:13-17](file://docker-compose.yml#L13-L17)
- [docker-compose.yml:28-32](file://docker-compose.yml#L28-L32)

### Scaling and High Availability
- Horizontal scaling:
  - Run multiple replicas of backend and ML service behind a load balancer.
- Stateful services:
  - Use managed MongoDB and Redis clusters for HA.
- Network:
  - Keep services in the same private network; use internal DNS for service discovery.

**Section sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

### Maintenance, Updates, Backup Restoration, Disaster Recovery
- Maintenance:
  - Rolling updates with zero downtime; drain traffic before updates.
- Backups:
  - Schedule regular MongoDB and Redis backups; store offsite.
- DR:
  - Replicate volumes and snapshots across regions; automate failover.

[No sources needed since this section provides general guidance]