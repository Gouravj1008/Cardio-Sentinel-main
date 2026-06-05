# Test Environment Management

<cite>
**Referenced Files in This Document**
- [docker-compose.yml](file://docker-compose.yml)
- [backend/config/database.js](file://backend/config/database.js)
- [backend/server.js](file://backend/server.js)
- [backend/utils/seed.js](file://backend/utils/seed.js)
- [backend/scripts/testWearableIntegration.js](file://backend/scripts/testWearableIntegration.js)
- [backend/scripts/authSmokeTest.js](file://backend/scripts/authSmokeTest.js)
- [test-auth.ps1](file://test-auth.ps1)
- [backend/package.json](file://backend/package.json)
- [backend/frontend/package.json](file://backend/frontend/package.json)
- [backend/.dockerignore](file://backend/.dockerignore)
- [backend/frontend/.dockerignore](file://backend/frontend/.dockerignore)
- [SETUP.md](file://SETUP.md)
- [check-system.ps1](file://check-system.ps1)
- [start.ps1](file://start.ps1)
- [start-local.ps1](file://start-local.ps1)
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
This document provides comprehensive guidance for managing test environments for the Cardio-Sentinel platform. It covers isolated test environment setup using Docker Compose, environment variable management, test data seeding, database snapshot strategies, test data anonymization for healthcare compliance, CI/CD integration for automated testing, and best practices for HIPAA-compliant test environments. The goal is to enable reliable, repeatable, and secure testing across local development and CI systems.

## Project Structure
The Cardio-Sentinel platform consists of:
- Backend service with Express, Socket.IO, and MongoDB connectivity
- Redis caching layer
- Machine learning model microservice
- React-based frontend
- Docker Compose orchestration for local and CI environments

```mermaid
graph TB
subgraph "Docker Network"
mongo["MongoDB Service"]
redis["Redis Service"]
backend["Backend Service"]
frontend["Frontend Service"]
ml["ML Model Service"]
end
frontend --> backend
backend --> mongo
backend --> redis
backend --> ml
```

**Diagram sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

**Section sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

## Core Components
- Test orchestration and environment provisioning via Docker Compose
- Backend health checks and runtime configuration
- Database connection handling with offline-mode fallback
- Test data seeding for users and health records
- Authentication smoke tests and wearable integration tests
- PowerShell-based test automation scripts

Key capabilities:
- Isolated test environments with persistent volumes for MongoDB and Redis
- Environment variable-driven configuration for databases, caches, and services
- Automated readiness checks for backend and dependent services
- Seed data creation for common test scenarios
- Real-time wearable data ingestion and streaming tests

**Section sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [backend/server.js:1-118](file://backend/server.js#L1-L118)
- [backend/config/database.js:1-24](file://backend/config/database.js#L1-L24)
- [backend/utils/seed.js:1-68](file://backend/utils/seed.js#L1-L68)
- [backend/scripts/authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)
- [backend/scripts/testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)
- [test-auth.ps1:1-87](file://test-auth.ps1#L1-L87)

## Architecture Overview
The test environment architecture ensures:
- Network isolation via Docker bridge network
- Health-checked dependencies (MongoDB and Redis)
- Service discovery using internal DNS (e.g., mongo:27017)
- Centralized configuration via environment variables
- Real-time telemetry and API endpoints for testing

```mermaid
graph TB
client["Test Clients<br/>curl, Postman, Scripts"]
auth_test["Auth Smoke Test Script"]
wear_test["Wearable Integration Test"]
docker["Docker Compose"]
subgraph "Network: cardio-network"
mongo["MongoDB"]
redis["Redis"]
backend["Backend API + Socket.IO"]
frontend["Frontend"]
ml["ML Service"]
end
client --> auth_test
client --> wear_test
docker --> mongo
docker --> redis
docker --> backend
docker --> frontend
docker --> ml
frontend --> backend
backend --> mongo
backend --> redis
backend --> ml
```

**Diagram sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [backend/server.js:1-118](file://backend/server.js#L1-L118)

## Detailed Component Analysis

### Docker-Based Test Environment Provisioning
- Services: MongoDB, Redis, Backend, Frontend, ML Service
- Networking: Bridge network for service-to-service communication
- Health checks: MongoDB and Redis health probes
- Volumes: Persistent storage for MongoDB and Redis data
- Environment variables: Database URIs, cache hosts, JWT secrets, service URLs

Operational guidance:
- Use Docker Compose to provision the stack locally or in CI
- Configure environment variables per deployment target (local vs CI)
- Leverage health checks to gate dependent service startup
- Persist volumes for deterministic test runs and data continuity

**Section sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)

### Environment Variable Management
- Backend reads configuration from a .env file loaded at startup
- Database connection uses MONGODB_URI
- Redis connectivity uses REDIS_HOST and REDIS_PORT
- JWT configuration via JWT_SECRET and JWT_EXPIRE
- ML service URL via ML_SERVICE_URL
- Frontend consumes VITE_API_URL for API routing

Best practices:
- Store secrets in CI secret managers; avoid committing sensitive values
- Use distinct JWT secrets per environment
- Keep ML_SERVICE_URL aligned with internal Docker DNS names in containers
- Validate environment variables during pre-deploy checks

**Section sources**
- [backend/server.js:1-118](file://backend/server.js#L1-L118)
- [SETUP.md:120-169](file://SETUP.md#L120-L169)
- [docker-compose.yml:58-82](file://docker-compose.yml#L58-L82)

### Database Connectivity and Offline Mode
- MongoDB connection uses MONGODB_URI from environment
- DNS override for Atlas hostnames to improve reliability
- Graceful handling of connection failures in development mode
- Production mode exits on connection failure

Guidelines:
- Use local MongoDB URI for local testing
- In CI, ensure MongoDB is healthy before running tests
- Consider offline mode for partial testing when DB is unavailable

**Section sources**
- [backend/config/database.js:1-24](file://backend/config/database.js#L1-L24)
- [backend/server.js:80-102](file://backend/server.js#L80-L102)

### Test Data Seeding Strategies
- Seed script connects to MongoDB using MONGODB_URI
- Clears existing User and HealthRecord collections
- Creates predefined users (doctors and patients)
- Creates sample health records linked to users

Implementation notes:
- Run seed script after database initialization
- Use separate seed scripts per environment (dev, staging, CI)
- Ensure deterministic seeds for reproducible tests

**Section sources**
- [backend/utils/seed.js:1-68](file://backend/utils/seed.js#L1-L68)

### Database Snapshot Management
Recommended approach:
- Use Docker volume snapshots for MongoDB and Redis data persistence
- Automate snapshot creation before destructive tests
- Restore snapshots between test runs to maintain isolation
- For CI, prefer ephemeral containers with seeded data for speed

[No sources needed since this section provides general guidance]

### Test Data Anonymization for Healthcare Compliance
Guidelines:
- Remove or hash protected health information (PHI) in test datasets
- Replace real identifiers with deterministic pseudonyms
- Ensure de-identified data cannot be reverse-engineered to identify individuals
- Apply encryption at rest for any PHI retained temporarily
- Regularly review and purge test data containing PHI

[No sources needed since this section provides general guidance]

### CI/CD Pipeline Integration
- Pre-deploy checks: Verify ports availability and required files
- Service readiness: Poll backend health endpoint before running tests
- Test execution: Run authentication smoke tests and wearable integration tests
- Cleanup: Bring down services and remove volumes after tests

```mermaid
sequenceDiagram
participant CI as "CI Runner"
participant DC as "Docker Compose"
participant Mongo as "MongoDB"
participant Redis as "Redis"
participant BE as "Backend"
participant Tests as "Test Scripts"
CI->>DC : up -d
DC->>Mongo : start
DC->>Redis : start
DC->>BE : start
BE->>Mongo : health check
BE->>Redis : health check
CI->>BE : GET /health
BE-->>CI : 200 OK
CI->>Tests : run auth smoke test
CI->>Tests : run wearable integration test
CI->>DC : down -v
```

**Diagram sources**
- [docker-compose.yml:1-91](file://docker-compose.yml#L1-L91)
- [backend/server.js:66-73](file://backend/server.js#L66-L73)
- [test-auth.ps1:1-87](file://test-auth.ps1#L1-L87)
- [backend/scripts/testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)

**Section sources**
- [check-system.ps1:72-143](file://check-system.ps1#L72-L143)
- [start.ps1:37-42](file://start.ps1#L37-L42)
- [test-auth.ps1:1-87](file://test-auth.ps1#L1-L87)
- [backend/scripts/authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)

### Managing Test Secrets
- Store secrets in CI secret managers (e.g., GitHub Actions, Azure DevOps)
- Use environment-specific secret sets for JWT, DB URIs, and service URLs
- Rotate secrets regularly and revoke unused ones
- Never commit secrets to version control; use .dockerignore and .gitignore rules

**Section sources**
- [backend/.dockerignore:1-14](file://backend/.dockerignore#L1-L14)
- [backend/frontend/.dockerignore:1-12](file://backend/frontend/.dockerignore#L1-L12)

### Configuring Test Databases
- Local: Use localhost URIs and default ports
- Docker: Use internal service names and ports (e.g., mongo:27017)
- CI: Provision ephemeral databases and seed data per job
- Always validate connectivity before running tests

**Section sources**
- [SETUP.md:120-169](file://SETUP.md#L120-L169)
- [docker-compose.yml:58-66](file://docker-compose.yml#L58-L66)

### Handling Test Dependencies
- Backend depends on healthy MongoDB and Redis instances
- Frontend depends on Backend being reachable
- ML Service depends on MongoDB availability
- Use depends_on with health checks to ensure proper startup order

**Section sources**
- [docker-compose.yml:39-79](file://docker-compose.yml#L39-L79)

### Testing Best Practices for Healthcare Applications
- HIPAA compliance: Limit PHI exposure; use test data only; encrypt at rest and in transit
- Data privacy: Implement access controls and audit logging; avoid logging sensitive data
- Regulatory requirements: Maintain documentation of test data handling; establish retention and deletion policies
- Security: Enforce least privilege; monitor for anomalies; conduct periodic audits

[No sources needed since this section provides general guidance]

## Dependency Analysis
Runtime and test dependencies:
- Backend depends on Express, Socket.IO, Mongoose, Redis, Helmet, rate limiting
- Frontend depends on React, Axios, Socket.IO client
- ML Service is a separate Python/Uvicorn service
- Test scripts depend on Node.js and HTTP clients

```mermaid
graph LR
BE["Backend Service"]
FE["Frontend"]
ML["ML Service"]
Mongo["MongoDB"]
Redis["Redis"]
BE --> Mongo
BE --> Redis
FE --> BE
BE --> ML
```

**Diagram sources**
- [backend/package.json:12-27](file://backend/package.json#L12-L27)
- [backend/frontend/package.json:12-36](file://backend/frontend/package.json#L12-L36)
- [docker-compose.yml:34-46](file://docker-compose.yml#L34-L46)

**Section sources**
- [backend/package.json:12-27](file://backend/package.json#L12-L27)
- [backend/frontend/package.json:12-36](file://backend/frontend/package.json#L12-L36)
- [docker-compose.yml:34-46](file://docker-compose.yml#L34-L46)

## Performance Considerations
- Use ephemeral test databases in CI for faster iterations
- Parallelize independent tests while serializing dependent ones
- Cache dependencies in CI runners to reduce cold-start times
- Monitor resource usage of test containers and scale accordingly

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Backend not responding: Check /health endpoint; verify port bindings and service logs
- MongoDB connectivity errors: Confirm MONGODB_URI and health checks; validate network connectivity
- Redis connectivity errors: Confirm REDIS_HOST and REDIS_PORT; verify health checks
- Authentication test failures: Validate JWT_SECRET and test credentials; ensure user registration succeeds
- Wearable integration test failures: Confirm API base URL, auth tokens, and Socket.IO connectivity

```mermaid
flowchart TD
Start(["Start Test"]) --> Health["Check /health"]
Health --> Healthy{"Healthy?"}
Healthy --> |No| FixHealth["Fix backend/service issues"]
Healthy --> |Yes| Auth["Run Auth Smoke Test"]
Auth --> AuthOK{"Auth OK?"}
AuthOK --> |No| FixAuth["Review JWT and credentials"]
AuthOK --> |Yes| Wearable["Run Wearable Integration Test"]
Wearable --> Done(["Complete"])
FixHealth --> Health
FixAuth --> Auth
```

**Diagram sources**
- [backend/server.js:66-73](file://backend/server.js#L66-L73)
- [backend/scripts/authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)
- [backend/scripts/testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)

**Section sources**
- [backend/server.js:66-73](file://backend/server.js#L66-L73)
- [test-auth.ps1:1-87](file://test-auth.ps1#L1-L87)
- [backend/scripts/authSmokeTest.js:1-58](file://backend/scripts/authSmokeTest.js#L1-L58)
- [backend/scripts/testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)

## Conclusion
By leveraging Docker Compose for environment provisioning, robust environment variable management, deterministic test data seeding, and CI-ready health checks, Cardio-Sentinel achieves scalable and secure test environments. Adhering to healthcare compliance and privacy best practices ensures test environments remain safe and auditable while maintaining high test reliability.

## Appendices

### Appendix A: Test Environment Commands
- Provision environment: docker-compose up -d
- View logs: docker-compose logs -f
- Stop and clean: docker-compose down -v
- Seed data: node backend/utils/seed.js
- Run auth smoke test: npm run test:auth:smoke
- Run wearable integration test: node backend/scripts/testWearableIntegration.js <authToken> [patientId]

**Section sources**
- [start.ps1:37-42](file://start.ps1#L37-L42)
- [backend/package.json:7-11](file://backend/package.json#L7-L11)
- [backend/utils/seed.js:1-68](file://backend/utils/seed.js#L1-L68)
- [backend/scripts/testWearableIntegration.js:1-295](file://backend/scripts/testWearableIntegration.js#L1-L295)