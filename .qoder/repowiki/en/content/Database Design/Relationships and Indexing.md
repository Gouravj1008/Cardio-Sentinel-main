# Relationships and Indexing

<cite>
**Referenced Files in This Document**
- [database.js](file://backend/config/database.js)
- [server.js](file://backend/server.js)
- [redis.js](file://backend/redis.js)
- [User.js](file://backend/models/User.js)
- [HealthRecord.js](file://backend/models/HealthRecord.js)
- [WearableData.js](file://backend/models/WearableData.js)
- [Alert.js](file://backend/models/Alert.js)
- [Baseline.js](file://backend/models/Baseline.js)
- [baselineService.js](file://backend/services/baselineService.js)
- [alertService.js](file://backend/services/alertService.js)
- [mlService.js](file://backend/services/mlService.js)
- [seed.js](file://backend/utils/seed.js)
- [auditLogger.js](file://backend/utils/auditLogger.js)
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
This document explains MongoDB relationships and indexing strategies in the Cardio Sentinel database. It covers reference patterns between collections (foreign keys via ObjectId references), embedded documents, and denormalization choices. It also details indexing strategies for query optimization, including compound indexes, text indexes, and TTL indexes. Performance considerations for healthcare workloads—aggregation pipelines and analytical queries—are addressed alongside connection management, connection pooling, and offline mode fallback. Schema validation rules, data integrity constraints, and referential integrity enforcement are documented, along with trade-offs between write performance and read optimization for real-time health monitoring.

## Project Structure
The backend uses Mongoose ODM to define models and relationships. Database connectivity is centralized, with graceful offline mode fallback. Real-time telemetry streams are supported via Socket.IO, while Redis is used for optional caching.

```mermaid
graph TB
subgraph "Backend"
CFG["Database Config<br/>connectDB()"]
SRV["HTTP Server + Socket.IO"]
RDS["Redis Client"]
USR["User Model"]
HR["HealthRecord Model"]
WD["WearableData Model"]
AL["Alert Model"]
BL["Baseline Model"]
end
CFG --> USR
CFG --> HR
CFG --> WD
CFG --> AL
CFG --> BL
SRV --> CFG
SRV --> RDS
```

**Diagram sources**
- [database.js:8-21](file://backend/config/database.js#L8-L21)
- [server.js:92-114](file://backend/server.js#L92-L114)
- [redis.js:5-34](file://backend/redis.js#L5-L34)
- [User.js:5-54](file://backend/models/User.js#L5-L54)
- [HealthRecord.js:4-87](file://backend/models/HealthRecord.js#L4-L87)
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)
- [Baseline.js:3-36](file://backend/models/Baseline.js#L3-L36)

**Section sources**
- [database.js:1-24](file://backend/config/database.js#L1-L24)
- [server.js:1-130](file://backend/server.js#L1-L130)
- [redis.js:1-39](file://backend/redis.js#L1-L39)

## Core Components
- User: Central identity and profile entity with validation rules and password hashing.
- HealthRecord: Embedded vitals, labs, wearables, lifestyle, and AI analysis; references User for patient and doctor.
- WearableData: Time-series model with patient reference and per-minute granularity.
- Alert: Notification model referencing Users and linking to related HealthRecord metadata.
- Baseline: Denormalized summary statistics per patient derived from recent HealthRecords.

Key relationship patterns:
- Foreign key references via ObjectId with explicit refs.
- Embedded documents for nested data (e.g., vitals, labResults, lifestyle).
- Denormalization via riskScore and AI analysis fields in HealthRecord and Baseline.

Validation and constraints:
- Unique and required fields enforced at schema level.
- Enumerations for categorical fields.
- Pre-save hooks compute derived fields (e.g., BMI).

**Section sources**
- [User.js:5-71](file://backend/models/User.js#L5-L71)
- [HealthRecord.js:4-99](file://backend/models/HealthRecord.js#L4-L99)
- [WearableData.js:4-47](file://backend/models/WearableData.js#L4-L47)
- [Alert.js:4-47](file://backend/models/Alert.js#L4-L47)
- [Baseline.js:3-39](file://backend/models/Baseline.js#L3-L39)

## Architecture Overview
The system connects to MongoDB via Mongoose, with offline mode fallback. Redis is optionally used for caching. Real-time updates are streamed via Socket.IO. Services orchestrate ML scoring, alert creation, and baseline computation.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Server as "Express Server"
participant DB as "MongoDB"
participant Redis as "Redis"
participant ML as "ML Service"
Client->>Server : "Create HealthRecord"
Server->>DB : "Insert HealthRecord"
DB-->>Server : "Acknowledge"
Server->>ML : "analyzeHealthRecord(record)"
ML-->>Server : "AI Analysis"
Server->>DB : "Upsert Baseline"
DB-->>Server : "Acknowledge"
Server->>DB : "Create Alert (if needed)"
DB-->>Server : "Acknowledge"
Server-->>Client : "Response"
Server->>Redis : "Optional cache updates"
Redis-->>Server : "Acknowledge"
```

**Diagram sources**
- [server.js:92-114](file://backend/server.js#L92-L114)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [alertService.js:6-53](file://backend/services/alertService.js#L6-L53)
- [HealthRecord.js:4-99](file://backend/models/HealthRecord.js#L4-L99)
- [Baseline.js:3-36](file://backend/models/Baseline.js#L3-L36)
- [Alert.js:4-47](file://backend/models/Alert.js#L4-L47)

## Detailed Component Analysis

### Relationship Patterns and Referential Integrity
- Foreign keys:
  - HealthRecord.patient and HealthRecord.doctor reference User.
  - Alert.patient and Alert.doctor reference User.
  - Baseline.patient references User with unique constraint.
  - WearableData.patient references User.
- Embedded documents:
  - HealthRecord.vitals, HealthRecord.labResults, HealthRecord.lifestyle, HealthRecord.wearable.
- Denormalization:
  - HealthRecord.riskScore and HealthRecord.aiAnalysis.
  - Baseline.vitals stores computed means and standard deviations.

Referential integrity enforcement:
- Mongoose does not enforce cross-document foreign key constraints by default. Application-level checks and atomic operations (e.g., upserts) are used to maintain consistency.

**Section sources**
- [HealthRecord.js:5-13](file://backend/models/HealthRecord.js#L5-L13)
- [Alert.js:5-13](file://backend/models/Alert.js#L5-L13)
- [Baseline.js:4-8](file://backend/models/Baseline.js#L4-L8)
- [WearableData.js:5-9](file://backend/models/WearableData.js#L5-L9)
- [User.js:5-54](file://backend/models/User.js#L5-L54)

### Indexing Strategies for Query Optimization
Current indexes present:
- Unique index on User.email.
- Unique index on Baseline.patient.
- Implicit _id index on all collections.

Recommended indexes (by usage pattern):
- Compound indexes:
  - HealthRecord: { patient: 1, recordDate: -1 } for recent-first queries.
  - Alert: { patient: 1, createdAt: -1 } for unread/patient-centric feeds.
  - WearableData: { patient: 1, timestamp: -1 } for time-series retrieval.
  - Baseline: { patient: 1 } (unique) plus { lastUpdated: 1 } for maintenance scans.
- Text indexes:
  - Not currently used; consider adding if free-text search on notes or recommendations becomes necessary.
- TTL indexes:
  - WearableData: { expireAfterSeconds: 0 } on a field like createdAt or a dedicated expiry field to cap historical retention.
  - Alerts: { expireAfterSeconds: 0 } on createdAt to automatically prune resolved alerts after a policy-defined period.
- Sparse indexes:
  - For optional arrays or fields that are often empty to reduce index size.

Note: The current code does not declare explicit indexes. Add them during model initialization or via migrations.

**Section sources**
- [User.js:11-17](file://backend/models/User.js#L11-L17)
- [Baseline.js:8](file://backend/models/Baseline.js#L8)
- [HealthRecord.js:14-17](file://backend/models/HealthRecord.js#L14-L17)
- [Alert.js:35-38](file://backend/models/Alert.js#L35-L38)
- [WearableData.js:15-18](file://backend/models/WearableData.js#L15-L18)

### Aggregation Pipeline Optimizations for Analytics
- Baseline computation aggregates recent HealthRecords per patient and computes rolling statistics.
- Recommendations:
  - Use $group with $push/$addToSet to collect recent vitals.
  - Use $cond and $switch to categorize risk thresholds efficiently.
  - Use $lookup sparingly; prefer embedding or precomputing summaries (as in Baseline).

Example aggregation pattern (conceptual):
- Match recent records by patient.
- Sort by recordDate descending.
- Limit to N latest records.
- Group to compute means and standard deviations.
- Upsert Baseline.

**Section sources**
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)

### Connection Management, Pooling, and Offline Mode Fallback
- MongoDB connection:
  - connectDB() attempts to connect using MONGODB_URI and logs success or error.
  - In production, failure exits the process; in non-production, continues with a null connection to enable offline mode.
- Connection pooling:
  - Mongoose manages a default pool; configure poolSize and maxPoolSize via connection options if needed.
- Redis:
  - Optional caching layer with short connect timeout and disabled exponential backoff.
  - Health-checked on startup; failures do not block startup.

```mermaid
flowchart TD
Start(["Startup"]) --> ConnectMongo["Connect to MongoDB"]
ConnectMongo --> MongoOK{"Connected?"}
MongoOK --> |Yes| InitRedis["Initialize Redis client"]
MongoOK --> |No| OfflineMode["Continue in offline mode"]
InitRedis --> RedisOK{"Redis available?"}
RedisOK --> |Yes| Ready["Services operational"]
RedisOK --> |No| Ready
OfflineMode --> Ready
```

**Diagram sources**
- [database.js:8-21](file://backend/config/database.js#L8-L21)
- [server.js:92-114](file://backend/server.js#L92-L114)
- [redis.js:5-34](file://backend/redis.js#L5-L34)

**Section sources**
- [database.js:1-24](file://backend/config/database.js#L1-L24)
- [server.js:92-114](file://backend/server.js#L92-L114)
- [redis.js:1-39](file://backend/redis.js#L1-L39)

### Schema Validation Rules and Data Integrity Constraints
- User:
  - Required fields: name, email, password, phone.
  - Unique email, lowercase, regex match for email.
  - Enumerated role and gender.
  - Password hashed before save.
- HealthRecord:
  - Required patient reference; optional doctor reference.
  - Embedded vitals, labs, lifestyle, wearable.
  - Pre-save BMI calculation from weight/height.
- Alert:
  - Enumerated type and category.
  - Metadata includes healthRecordId and riskScore.
- Baseline:
  - Unique patient reference.
  - Sample count and lastUpdated for maintenance.
- WearableData:
  - Device metadata and data payload.
  - Timeseries configuration for timeField and granularity.

**Section sources**
- [User.js:5-71](file://backend/models/User.js#L5-L71)
- [HealthRecord.js:4-99](file://backend/models/HealthRecord.js#L4-L99)
- [Alert.js:4-47](file://backend/models/Alert.js#L4-L47)
- [Baseline.js:3-39](file://backend/models/Baseline.js#L3-L39)
- [WearableData.js:4-47](file://backend/models/WearableData.js#L4-L47)

### Trade-offs Between Write Performance and Read Optimization
- Embedding vs. referencing:
  - Embedded vitals/labs reduce joins but increase document size and update complexity.
  - Referencing allows normalized storage but requires lookups.
- Denormalization:
  - AI analysis and riskScore in HealthRecord optimize read-heavy dashboards.
  - Baseline denormalizes stats to avoid frequent aggregations.
- Time-series:
  - WearableData’s timeseries option optimizes ingestion and time-range queries.
- Indexing:
  - Heavy writes benefit from minimal secondary indexes; reads benefit from targeted compound indexes.
  - Use TTL indexes to bound growth of time-series and alert collections.

**Section sources**
- [HealthRecord.js:18-84](file://backend/models/HealthRecord.js#L18-L84)
- [WearableData.js:39-43](file://backend/models/WearableData.js#L39-L43)
- [Baseline.js:10-36](file://backend/models/Baseline.js#L10-L36)

## Dependency Analysis
```mermaid
graph LR
DB["Mongoose Models"]
USR["User"]
HR["HealthRecord"]
WD["WearableData"]
AL["Alert"]
BL["Baseline"]
HR --> USR
AL --> USR
BL --> USR
WD --> USR
```

**Diagram sources**
- [HealthRecord.js:5-13](file://backend/models/HealthRecord.js#L5-L13)
- [Alert.js:5-13](file://backend/models/Alert.js#L5-L13)
- [Baseline.js:4-8](file://backend/models/Baseline.js#L4-L8)
- [WearableData.js:5-9](file://backend/models/WearableData.js#L5-L9)

**Section sources**
- [HealthRecord.js:4-99](file://backend/models/HealthRecord.js#L4-L99)
- [Alert.js:4-47](file://backend/models/Alert.js#L4-L47)
- [Baseline.js:3-39](file://backend/models/Baseline.js#L3-L39)
- [WearableData.js:4-47](file://backend/models/WearableData.js#L4-L47)

## Performance Considerations
- Aggregation pipelines:
  - Prefer $match early to reduce document processing.
  - Use $project to limit fields and $sort with appropriate indexes.
- Time-series queries:
  - Ensure { patient: 1, timestamp: -1 } index on WearableData.
  - Use capped collections or TTL for time-series retention.
- Caching:
  - Use Redis for hot dashboard metrics and session data.
- Concurrency:
  - Use upserts and atomic updates to avoid race conditions in baseline recomputation.
- Monitoring:
  - Track slow queries and missing indexes via MongoDB profiling.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- MongoDB offline mode:
  - If connectDB fails, the server stops in production; in non-production, it logs and continues. Verify MONGODB_URI and network connectivity.
- Redis unavailable:
  - If Redis fails to connect, the server logs and proceeds without caching. Confirm REDIS_HOST and REDIS_PORT.
- Audit logging:
  - Audit entries are logged to console in development; ensure request context is passed properly.

**Section sources**
- [database.js:8-21](file://backend/config/database.js#L8-L21)
- [server.js:98-109](file://backend/server.js#L98-L109)
- [redis.js:21-33](file://backend/redis.js#L21-L33)
- [auditLogger.js:7-47](file://backend/utils/auditLogger.js#L7-L47)

## Conclusion
Cardio Sentinel employs a hybrid schema combining embedded documents and ObjectId references to balance read performance and write simplicity. Recommended indexes and TTL policies will improve query performance and manage data lifecycle. Robust connection management supports both online and offline modes, while Redis enhances responsiveness. Adhering to schema validation and denormalization strategies ensures data integrity and scalability for real-time health monitoring.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Data Model Diagram
```mermaid
erDiagram
USER {
ObjectId _id PK
string name
string email UK
string role
string phone
}
HEALTH_RECORD {
ObjectId _id PK
ObjectId patient FK
ObjectId doctor FK
date recordDate
number riskScore
}
ALERT {
ObjectId _id PK
ObjectId patient FK
ObjectId doctor FK
string type
string category
boolean isRead
}
BASELINE {
ObjectId _id PK
ObjectId patient FK UK
date lastUpdated
number sampleCount
}
WEARABLE_DATA {
ObjectId _id PK
ObjectId patient FK
date timestamp
}
USER ||--o{ HEALTH_RECORD : "references"
USER ||--o{ ALERT : "references"
USER ||--o{ BASELINE : "references"
USER ||--o{ WEARABLE_DATA : "references"
```

**Diagram sources**
- [User.js:5-54](file://backend/models/User.js#L5-L54)
- [HealthRecord.js:5-13](file://backend/models/HealthRecord.js#L5-L13)
- [Alert.js:5-13](file://backend/models/Alert.js#L5-L13)
- [Baseline.js:4-8](file://backend/models/Baseline.js#L4-L8)
- [WearableData.js:5-9](file://backend/models/WearableData.js#L5-L9)

### Example Workflows

#### Create Health Record and Derive Insights
```mermaid
sequenceDiagram
participant Client as "Client"
participant Server as "Server"
participant ML as "ML Service"
participant DB as "MongoDB"
Client->>Server : "POST /api/health"
Server->>DB : "Insert HealthRecord"
DB-->>Server : "Inserted"
Server->>ML : "analyzeHealthRecord()"
ML-->>Server : "riskScore, riskLevel, recommendations"
Server->>DB : "Upsert Baseline"
DB-->>Server : "Upserted"
Server-->>Client : "201 Created"
```

**Diagram sources**
- [mlService.js:5-149](file://backend/services/mlService.js#L5-L149)
- [baselineService.js:4-33](file://backend/services/baselineService.js#L4-L33)
- [HealthRecord.js:4-99](file://backend/models/HealthRecord.js#L4-L99)