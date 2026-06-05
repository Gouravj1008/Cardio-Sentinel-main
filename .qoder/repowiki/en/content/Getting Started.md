# Getting Started

<cite>
**Referenced Files in This Document**
- [SETUP.md](file://SETUP.md)
- [docker-compose.yml](file://docker-compose.yml)
- [start.ps1](file://start.ps1)
- [start-local.ps1](file://start-local.ps1)
- [check-system.ps1](file://check-system.ps1)
- [backend/.env](file://backend/.env)
- [backend/package.json](file://backend/package.json)
- [backend/server.js](file://backend/server.js)
- [backend/config/database.js](file://backend/config/database.js)
- [backend/frontend/package.json](file://backend/frontend/package.json)
- [backend/frontend/vite.config.js](file://backend/frontend/vite.config.js)
- [backend/models/User.js](file://backend/models/User.js)
- [backend/utils/seed.js](file://backend/utils/seed.js)
- [backend/scripts/authSmokeTest.js](file://backend/scripts/authSmokeTest.js)
- [ml-models/requirements.txt](file://ml-models/requirements.txt)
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
This guide helps you set up Cardio-Sentinel for local development or production-ready operation. It covers prerequisites, environment setup, installation steps, startup sequences (manual and via PowerShell), environment variables, initial user creation, and verification procedures. It also includes troubleshooting tips and performance notes to ensure smooth operation.

## Project Structure
Cardio-Sentinel is organized into modular services:
- Backend API (Node.js + Express + Socket.IO)
- ML Service (Python + FastAPI)
- Frontend (React + Vite)
- Databases (MongoDB + Redis)
- Docker orchestration (docker-compose)

```mermaid
graph TB
subgraph "Services"
FE["Frontend<br/>React + Vite"]
BE["Backend API<br/>Node.js + Express + Socket.IO"]
ML["ML Service<br/>FastAPI + Uvicorn"]
DB["MongoDB"]
RC["Redis"]
end
FE --> BE
BE --> DB
BE --> RC
BE --> ML
```

**Diagram sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [backend/server.js:1-130](file://backend/server.js#L1-L130)
- [backend/frontend/package.json:1-38](file://backend/frontend/package.json#L1-L38)

**Section sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [backend/server.js:1-130](file://backend/server.js#L1-L130)
- [backend/frontend/package.json:1-38](file://backend/frontend/package.json#L1-L38)

## Core Components
- Backend API: Provides REST endpoints, WebSocket telemetry, authentication, and integrates with MongoDB and Redis.
- ML Service: Serves machine learning inference endpoints for cardiac analysis.
- Frontend: React SPA with Vite for development and Tailwind CSS for styling.
- Databases: MongoDB for persistence and Redis for caching and session-like features.
- Docker Compose: Orchestrates all services, networking, health checks, and port exposure.

Key startup and configuration files:
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [backend/server.js:1-130](file://backend/server.js#L1-L130)
- [backend/config/database.js:1-20](file://backend/config/database.js#L1-L20)
- [backend/.env:1-23](file://backend/.env#L1-L23)

**Section sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [backend/server.js:1-130](file://backend/server.js#L1-L130)
- [backend/config/database.js:1-20](file://backend/config/database.js#L1-L20)
- [backend/.env:1-23](file://backend/.env#L1-L23)

## Architecture Overview
High-level runtime architecture and data flow:

```mermaid
graph TB
subgraph "Network"
NET["Bridge Network"]
end
subgraph "Databases"
MONGO["MongoDB"]
REDIS["Redis"]
end
subgraph "Application Services"
BACK["Backend API"]
ML["ML Service"]
FRONT["Frontend"]
end
FRONT --> BACK
BACK --> MONGO
BACK --> REDIS
BACK --> ML
BACK -.-> NET
ML -.-> NET
FRONT -.-> NET
```

**Diagram sources**
- [docker-compose.yml:84-91](file://docker-compose.yml#L84-L91)
- [docker-compose.yml:48-82](file://docker-compose.yml#L48-L82)

**Section sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

## Detailed Component Analysis

### Prerequisites and System Requirements
- Required software:
  - Docker Desktop (v20.10+)
  - Node.js (v18+)
  - Python (v3.10+)
  - Git
- Optional developer tools:
  - MongoDB Compass, Redis Insight, Postman
- Ports to be available locally:
  - 5000 (Backend), 5173 (Frontend), 8000 (ML), 27017 (MongoDB), 6379 (Redis)

Verification script:
- Use [check-system.ps1:1-144](file://check-system.ps1#L1-L144) to validate Docker, Node.js, Python, Git, project structure, required files, and port availability.

**Section sources**
- [check-system.ps1:1-144](file://check-system.ps1#L1-L144)

### Environment Variables
Configure backend behavior and connectivity using [backend/.env:1-23](file://backend/.env#L1-L23):
- Database: MONGODB_URI
- Redis: REDIS_HOST, REDIS_PORT
- Server: PORT, NODE_ENV
- JWT: JWT_SECRET, JWT_EXPIRE
- ML Service: ML_SERVICE_URL

Compose-defined defaults (when running with Docker):
- MongoDB URI: mongodb://mongo:27017/cardio-sentinel
- Redis host/port: redis:6379
- ML service URL: http://ml-service:8000

**Section sources**
- [backend/.env:1-23](file://backend/.env#L1-L23)
- [docker-compose.yml:58-66](file://docker-compose.yml#L58-L66)

### Installation and Startup

#### Option A: One-Click Docker Startup
- Ensure Docker Desktop is running.
- Run the quick-start script:
  - [start.ps1:1-43](file://start.ps1#L1-L43)
- Access:
  - Frontend: http://localhost:5173
  - Backend: http://localhost:5000
  - ML Service: http://localhost:8000
  - MongoDB: mongodb://localhost:27017
  - Redis: redis://localhost:6379

Logs and lifecycle:
- View logs: docker-compose logs -f
- Stop services: docker-compose down
- Rebuild a service: docker-compose up -d --build backend

**Section sources**
- [start.ps1:1-43](file://start.ps1#L1-L43)
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

#### Option B: Local Development with Dockerized Databases
- Start MongoDB and Redis in Docker, then run services locally:
  - [start-local.ps1:1-51](file://start-local.ps1#L1-L51)
- This starts:
  - ML Service in a Python virtual environment
  - Backend with hot-reload
  - Frontend with hot-reload

Manual steps (equivalent to the script):
- Start databases: docker-compose up -d mongo redis
- Wait for readiness, then:
  - Create/activate Python venv and start ML service
  - Install and run backend (npm install; npm run dev)
  - Install and run frontend (npm install; npm run dev)

**Section sources**
- [start-local.ps1:1-51](file://start-local.ps1#L1-L51)
- [ml-models/requirements.txt:1-9](file://ml-models/requirements.txt#L1-L9)

#### Manual Setup Without Scripts
- Database (Docker):
  - docker-compose up -d mongo redis
  - docker-compose ps
- ML Service:
  - Create venv, activate, install requirements, start service
- Backend:
  - cd backend; npm install; copy and configure .env; npm run dev
- Frontend:
  - cd backend/frontend; npm install; npm run dev

**Section sources**
- [SETUP.md:61-118](file://SETUP.md#L61-L118)
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

### Initial User Account Creation and First-Time Setup
- Seed data creates:
  - Doctor user
  - Two patients
  - Sample health records
- Seed script path: [backend/utils/seed.js:1-68](file://backend/utils/seed.js#L1-L68)
- Default credentials (from seed):
  - Doctor: doctor@test.com / Doctor@123
  - Patient: rahul@test.com / Test@123
  - Patient: amit@test.com / Test@123
- To run the seed:
  - Ensure MONGODB_URI is set in your environment
  - Execute the seed script against the backend context

Note: The seed script connects to the database using the environment variable and inserts predefined users and records.

**Section sources**
- [backend/utils/seed.js:1-68](file://backend/utils/seed.js#L1-L68)
- [backend/.env:1-23](file://backend/.env#L1-L23)

### Verification Steps
- Health checks:
  - Backend: curl http://localhost:5000/health
  - ML Service: curl http://localhost:8000
- Database connectivity:
  - MongoDB: connect via mongosh or docker exec
  - Redis: ping via redis-cli or docker exec
- Authentication smoke test:
  - Use the backend smoke test script to validate registration and login flows
  - Script path: [backend/scripts/authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)

**Section sources**
- [SETUP.md:149-186](file://SETUP.md#L149-L186)
- [backend/scripts/authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)

### Environment Variable Configuration
- Backend .env keys:
  - MONGODB_URI, REDIS_HOST, REDIS_PORT, PORT, NODE_ENV, JWT_SECRET, JWT_EXPIRE, ML_SERVICE_URL
- Compose overrides:
  - MONGODB_URI, REDIS_HOST, REDIS_PORT, JWT_SECRET, JWT_EXPIRE, ML_SERVICE_URL
- Frontend env (Vite):
  - VITE_API_URL=http://localhost:5000

**Section sources**
- [backend/.env:1-23](file://backend/.env#L1-L23)
- [docker-compose.yml:58-79](file://docker-compose.yml#L58-L79)
- [backend/frontend/package.json:1-38](file://backend/frontend/package.json#L1-L38)

### Startup Sequence (Code-Level Flow)
```mermaid
sequenceDiagram
participant User as "Developer"
participant Compose as "docker-compose"
participant Mongo as "MongoDB"
participant Redis as "Redis"
participant Backend as "Backend API"
participant ML as "ML Service"
participant Frontend as "Frontend"
User->>Compose : "up --build -d"
Compose->>Mongo : "Start container"
Compose->>Redis : "Start container"
Compose->>ML : "Start after mongo healthy"
Compose->>Backend : "Start after mongo+redis healthy"
Compose->>Frontend : "Start after backend"
Backend->>Mongo : "connectDB()"
Backend->>Redis : "connectRedis()"
Backend-->>User : "Listen on PORT"
ML-->>User : "Serve on 8000"
Frontend-->>User : "Serve on 5173"
```

**Diagram sources**
- [docker-compose.yml:34-82](file://docker-compose.yml#L34-L82)
- [backend/server.js:92-114](file://backend/server.js#L92-L114)
- [backend/config/database.js:4-16](file://backend/config/database.js#L4-L16)

**Section sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [backend/server.js:1-130](file://backend/server.js#L1-L130)
- [backend/config/database.js:1-20](file://backend/config/database.js#L1-L20)

## Dependency Analysis
- Backend dependencies (Node.js):
  - Express, Socket.IO, Mongoose, Redis client, Helmet, rate limit, CORS, JSONwebtoken, bcryptjs, Axios
- Frontend dependencies (React + Vite):
  - React, React Router, Socket.IO client, Tailwind CSS, Framer Motion, Recharts
- ML Service dependencies (Python):
  - FastAPI, Uvicorn, Pydantic, NumPy, Pandas, scikit-learn, joblib, python-multipart

**Section sources**
- [backend/package.json:1-29](file://backend/package.json#L1-L29)
- [backend/frontend/package.json:1-38](file://backend/frontend/package.json#L1-L38)
- [ml-models/requirements.txt:1-9](file://ml-models/requirements.txt#L1-L9)

## Performance Considerations
- Use Docker for consistent environments and resource isolation.
- Enable hot reload during development (Vite, Nodemon, Uvicorn --reload).
- Persist MongoDB and Redis data via named volumes to avoid data loss across restarts.
- Monitor logs and adjust container resource limits if needed.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Docker not running:
  - Verify Docker Desktop is started and docker info succeeds.
- Port conflicts:
  - Stop conflicting services or change exposed ports in compose.
- MongoDB connection errors:
  - Check container health, logs, and connectivity via mongosh or docker exec.
- Redis connection errors:
  - Check container health, ping via redis-cli or docker exec.
- Backend fails to start:
  - Confirm dependencies installed, environment variables present, and database reachable.
- Frontend fails to start:
  - Clear node_modules and lockfile, reinstall, and run with verbose logging.
- ML Service issues:
  - Ensure Python venv is created and activated, dependencies installed, and service bound to 0.0.0.0:8000.

Useful commands:
- View running containers and logs
- Restart specific services
- Stop and remove volumes for clean state
- Rebuild specific services

**Section sources**
- [SETUP.md:249-323](file://SETUP.md#L249-L323)
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

## Conclusion
You now have the complete picture to set up Cardio-Sentinel locally or in production using Docker. Use the provided scripts for convenience, validate your environment with the system checker, configure environment variables appropriately, and verify all components are running. For development, leverage hot reload and the included smoke tests to ensure everything works as expected.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### A. API Reference Highlights
- Authentication:
  - POST /api/auth/register
  - POST /api/auth/login
  - GET /api/auth/me
- Health Monitoring:
  - GET /api/health/patient/:id
  - POST /api/health/record
  - GET /api/health/baseline/:patientId
- Dashboard:
  - GET /api/dashboard/overview
  - GET /api/dashboard/telemetry (WebSocket available)
- Alerts:
  - GET /api/alerts
  - GET /api/alerts/:id
  - PUT /api/alerts/:id

**Section sources**
- [SETUP.md:325-345](file://SETUP.md#L325-L345)

### B. Data Model Overview (Users)
```mermaid
erDiagram
USER {
string id PK
string name
string email UK
string password
enum role
string phone
date dateOfBirth
enum gender
string bloodGroup
jsonb address
string profileImage
boolean isActive
timestamp createdAt
}
```

**Diagram sources**
- [backend/models/User.js:1-71](file://backend/models/User.js#L1-L71)