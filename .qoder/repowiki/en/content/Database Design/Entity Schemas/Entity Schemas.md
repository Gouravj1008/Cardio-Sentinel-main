# Entity Schemas

<cite>
**Referenced Files in This Document**
- [User.js](file://backend/models/User.js)
- [HealthRecord.js](file://backend/models/HealthRecord.js)
- [WearableData.js](file://backend/models/WearableData.js)
- [Alert.js](file://backend/models/Alert.js)
- [Baseline.js](file://backend/models/Baseline.js)
- [database.js](file://backend/config/database.js)
- [seed.js](file://backend/utils/seed.js)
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
This document describes the MongoDB entity schemas used by the Cardio Sentinel system. It focuses on five core models: User, HealthRecord, WearableData, Alert, and Baseline. For each model, we specify field definitions, data types, validation rules, defaults, and required constraints. We also provide representative sample documents and explain the rationale behind key design choices.

## Project Structure
The entity schemas are implemented as Mongoose models under backend/models. They rely on a shared database connection configured in backend/config/database.js. Utility scripts such as backend/utils/seed.js demonstrate typical usage and sample data creation.

```mermaid
graph TB
subgraph "Models"
U["User.js"]
HR["HealthRecord.js"]
WD["WearableData.js"]
AL["Alert.js"]
BL["Baseline.js"]
end
subgraph "Config"
DB["database.js"]
end
subgraph "Utils"
SD["seed.js"]
end
U --> DB
HR --> DB
WD --> DB
AL --> DB
BL --> DB
SD --> U
SD --> HR
```

**Diagram sources**
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [HealthRecord.js:1-99](file://backend/models/HealthRecord.js#L1-L99)
- [WearableData.js:1-47](file://backend/models/WearableData.js#L1-L47)
- [Alert.js:1-47](file://backend/models/Alert.js#L1-L47)
- [Baseline.js:1-39](file://backend/models/Baseline.js#L1-L39)
- [database.js:1-24](file://backend/config/database.js#L1-L24)
- [seed.js:1-68](file://backend/utils/seed.js#L1-L68)

**Section sources**
- [database.js:1-24](file://backend/config/database.js#L1-L24)
- [seed.js:1-68](file://backend/utils/seed.js#L1-L68)

## Core Components
This section summarizes each model’s purpose and primary fields.

- User: Stores authentication credentials, roles, and profile information for patients, doctors, and admins.
- HealthRecord: Aggregates clinical observations, lab results, lifestyle factors, medications, and AI-driven insights for a patient.
- WearableData: Captures real-time metrics from devices with timestamps and device metadata.
- Alert: Notifies critical or informational health events with severity and resolution indicators.
- Baseline: Maintains statistical baselines per patient for key vitals to enable trend analysis.

**Section sources**
- [User.js:5-54](file://backend/models/User.js#L5-L54)
- [HealthRecord.js:4-87](file://backend/models/HealthRecord.js#L4-L87)
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)
- [Baseline.js:3-36](file://backend/models/Baseline.js#L3-L36)

## Architecture Overview
The models are interconnected via ObjectId references. Users can have many HealthRecords and WearableData entries. Alerts reference both patients and optionally doctors. Baseline records are per-patient.

```mermaid
erDiagram
USER {
ObjectId _id PK
string name
string email
string password
string role
string phone
date dateOfBirth
string gender
string bloodGroup
string profileImage
boolean isActive
date createdAt
}
HEALTH_RECORD {
ObjectId _id PK
ObjectId patient FK
ObjectId doctor FK
date recordDate
number riskScore
date createdAt
date updatedAt
}
WEARABLE_DATA {
ObjectId _id PK
ObjectId patient FK
string deviceId
string deviceType
date timestamp
boolean synced
date createdAt
date updatedAt
}
ALERT {
ObjectId _id PK
ObjectId patient FK
ObjectId doctor FK
string type
string category
string title
string message
boolean isRead
date createdAt
}
BASELINE {
ObjectId _id PK
ObjectId patient FK
number sampleCount
date lastUpdated
}
USER ||--o{ HEALTH_RECORD : "owns"
USER ||--o{ WEARABLE_DATA : "owns"
USER ||--o{ ALERT : "can be assigned to"
HEALTH_RECORD ||--o{ ALERT : "may trigger"
WEARABLE_DATA ||--o{ ALERT : "may trigger"
USER ||--|| BASELINE : "has one"
```

**Diagram sources**
- [User.js:5-54](file://backend/models/User.js#L5-L54)
- [HealthRecord.js:4-87](file://backend/models/HealthRecord.js#L4-L87)
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)
- [Baseline.js:3-36](file://backend/models/Baseline.js#L3-L36)

## Detailed Component Analysis

### User Model
Purpose: Authentication and identity for patients, doctors, and administrators.

Fields and constraints:
- name: String, required, trimmed.
- email: String, required, unique, lowercased, validated via regex.
- password: String, required, minimum length enforced, hidden from queries by default.
- role: Enum among ["patient", "doctor", "admin"], defaults to "patient".
- phone: String, required.
- dateOfBirth: Date.
- gender: Enum among ["male", "female", "other"].
- bloodGroup: String.
- address: Embedded object with street, city, state, pincode.
- profileImage: String.
- isActive: Boolean, defaults to true.
- createdAt: Date, defaults to current time.

Validation and behavior:
- Password hashing occurs before save using bcrypt.
- A method compares provided passwords against stored hash.

Sample document (typical):
{
  "name": "Dr. Sarah Connor",
  "email": "sarah@example.com",
  "password": "<hashed>",
  "role": "doctor",
  "phone": "+1234567890",
  "dateOfBirth": "1980-01-01",
  "gender": "female",
  "bloodGroup": "O+",
  "address": {
    "street": "123 Med St",
    "city": "Boston",
    "state": "MA",
    "pincode": "02101"
  },
  "profileImage": "https://example.com/avatar.jpg",
  "isActive": true,
  "createdAt": "2024-01-01T00:00:00Z"
}

Rationale:
- Role-based access control is centralized here; downstream controllers enforce permissions.
- Email uniqueness and regex validation reduce invalid identities.
- Password hashing and non-selective retrieval protect credentials.

**Section sources**
- [User.js:5-54](file://backend/models/User.js#L5-L54)
- [User.js:56-68](file://backend/models/User.js#L56-L68)

### HealthRecord Model
Purpose: Comprehensive clinical snapshot for a patient, including vitals, labs, lifestyle, medications, and AI insights.

Fields and constraints:
- patient: ObjectId referencing User, required.
- doctor: ObjectId referencing User.
- recordDate: Date, defaults to now.
- vitals: Embedded object containing:
  - bloodPressure.systolic: Number
  - bloodPressure.diastolic: Number
  - heartRate: Number
  - temperature: Number
  - weight: Number
  - height: Number
  - bmi: Number (computed before save)
  - oxygenSaturation: Number
- labResults: Embedded object containing:
  - bloodSugar: Number
  - hba1c: Number
  - cholesterol: Embedded object with total, ldl, hdl, triglycerides
  - hemoglobin: Number
- wearable: Embedded object with steps, sleepHours, stressScore, aqi, ambientTemp, humidity, altitude.
- lifestyle: Embedded object with:
  - smokingStatus: Enum ["never", "former", "current"], default "never"
  - diabetesStatus: Enum ["no", "pre", "yes"], default "no"
  - familyHistory: Boolean, default false
  - activityLevel: Enum ["sedentary", "light", "moderate", "very"], default "light"
- symptoms: Array of strings.
- diagnosis: String.
- medications: Array of embedded objects with name, dosage, frequency, startDate, endDate.
- notes: String.
- attachments: Array of embedded objects with filename, fileUrl, fileType, uploadDate.
- riskScore: Number with min 0 and max 100.
- aiAnalysis: Embedded object with riskLevel, riskScore, trendDetected, riskFactors[], recommendations[], confidence.

Additional behavior:
- Pre-save hook computes BMI from weight and height.

Timestamps:
- createdAt and updatedAt managed automatically.

Sample document (typical):
{
  "patient": "ObjectId(...)",
  "doctor": "ObjectId(...)",
  "recordDate": "2025-05-20T08:00:00Z",
  "vitals": {
    "bloodPressure": { "systolic": 120, "diastolic": 80 },
    "heartRate": 72,
    "temperature": 98.6,
    "weight": 70,
    "height": 175,
    "bmi": 22.86,
    "oxygenSaturation": 98
  },
  "labResults": {
    "bloodSugar": 90,
    "hba1c": 5.3,
    "cholesterol": { "total": 180, "ldl": 100, "hdl": 50, "triglycerides": 120 },
    "hemoglobin": 15
  },
  "wearable": {
    "steps": 8500,
    "sleepHours": 7.5,
    "stressScore": 3,
    "aqi": 25,
    "ambientTemp": 22,
    "humidity": 60,
    "altitude": 10
  },
  "lifestyle": {
    "smokingStatus": "never",
    "diabetesStatus": "no",
    "familyHistory": true,
    "activityLevel": "moderate"
  },
  "symptoms": ["mild fatigue"],
  "diagnosis": "Prehypertension monitoring",
  "medications": [
    { "name": "Lisinopril", "dosage": "10mg", "frequency": "daily", "startDate": "2025-01-01" }
  ],
  "notes": "Follow-up in 3 months",
  "attachments": [],
  "riskScore": 45,
  "aiAnalysis": {
    "riskLevel": "low",
    "riskScore": 45,
    "trendDetected": "stable",
    "riskFactors": ["familyHistory"],
    "recommendations": ["maintain activity", "diet control"],
    "confidence": 0.85
  }
}

Rationale:
- Structured embedding supports fast aggregation queries while preserving modularity.
- BMI computed centrally ensures consistency.
- AI insights encapsulated for downstream analytics.

**Section sources**
- [HealthRecord.js:4-87](file://backend/models/HealthRecord.js#L4-L87)
- [HealthRecord.js:89-96](file://backend/models/HealthRecord.js#L89-L96)

### WearableData Model
Purpose: Real-time or near-real-time health metrics streamed from wearables.

Fields and constraints:
- patient: ObjectId referencing User, required.
- deviceId: String.
- deviceType: Enum ["smartwatch", "fitness-tracker", "bp-monitor", "glucometer"].
- timestamp: Date, defaults to now.
- data: Embedded object containing:
  - heartRate: Number
  - steps: Number
  - caloriesBurned: Number
  - sleepDuration: Number
  - activeMinutes: Number
  - bloodPressure.systolic: Number
  - bloodPressure.diastolic: Number
  - bloodSugar: Number
  - oxygenLevel: Number
- synced: Boolean, defaults to false.

Time-series optimization:
- Schema includes a timeseries option with timeField "timestamp", metaField "patient", granularity "minutes".

Timestamps:
- createdAt and updatedAt managed automatically.

Sample document (typical):
{
  "patient": "ObjectId(...)",
  "deviceId": "DW-123456",
  "deviceType": "smartwatch",
  "timestamp": "2025-05-20T08:05:00Z",
  "data": {
    "heartRate": 68,
    "steps": 1200,
    "caloriesBurned": 80,
    "sleepDuration": 0,
    "activeMinutes": 30,
    "bloodPressure": { "systolic": 118, "diastolic": 78 },
    "bloodSugar": 92,
    "oxygenLevel": 98.5
  },
  "synced": true
}

Rationale:
- Device metadata enables filtering and analytics by device type.
- Timeseries indexing supports efficient temporal queries and dashboards.
- Sync flag helps reconcile ingestion pipelines.

**Section sources**
- [WearableData.js:4-44](file://backend/models/WearableData.js#L4-L44)

### Alert Model
Purpose: Notifications for critical or informational health events with severity and resolution status.

Fields and constraints:
- patient: ObjectId referencing User, required.
- doctor: ObjectId referencing User.
- type: Enum ["critical", "warning", "info"], defaults to "info".
- category: Enum ["vitals", "medication", "appointment", "risk-detection"].
- title: String, required.
- message: String, required.
- isRead: Boolean, defaults to false.
- createdAt: Date, defaults to now.
- metadata: Embedded object with:
  - healthRecordId: ObjectId
  - riskScore: Number
  - actionRequired: Boolean

Timestamps:
- createdAt and updatedAt managed automatically.

Sample document (typical):
{
  "patient": "ObjectId(...)",
  "doctor": "ObjectId(...)",
  "type": "warning",
  "category": "vitals",
  "title": "Elevated Heart Rate",
  "message": "Patient's resting heart rate exceeded threshold.",
  "isRead": false,
  "metadata": {
    "healthRecordId": "ObjectId(...)",
    "riskScore": 60,
    "actionRequired": true
  }
}

Rationale:
- Severity levels guide notification prioritization.
- Metadata links alerts to originating health records and risk scores for traceability.

**Section sources**
- [Alert.js:4-44](file://backend/models/Alert.js#L4-L44)

### Baseline Model
Purpose: Establishes and maintains patient-specific baselines for key vitals to support trend analysis.

Fields and constraints:
- patient: ObjectId referencing User, required and unique.
- vitals: Embedded object with:
  - heartRate.mean: Number
  - heartRate.std: Number
  - systolic.mean: Number
  - systolic.std: Number
  - diastolic.mean: Number
  - diastolic.std: Number
  - oxygenSaturation.mean: Number
  - oxygenSaturation.std: Number
- sampleCount: Number, defaults to 0.
- lastUpdated: Date, defaults to now.

Timestamps:
- createdAt and updatedAt managed automatically.

Sample document (typical):
{
  "patient": "ObjectId(...)",
  "vitals": {
    "heartRate": { "mean": 70.2, "std": 8.1 },
    "systolic": { "mean": 120.5, "std": 10.3 },
    "diastolic": { "mean": 78.1, "std": 6.7 },
    "oxygenSaturation": { "mean": 98.0, "std": 0.5 }
  },
  "sampleCount": 42,
  "lastUpdated": "2025-05-20T08:00:00Z"
}

Rationale:
- Per-patient baselines enable anomaly detection and personalized thresholds.
- Unique constraint on patient ensures one baseline per individual.

**Section sources**
- [Baseline.js:3-36](file://backend/models/Baseline.js#L3-L36)

## Dependency Analysis
Inter-model dependencies and relationships:

```mermaid
graph LR
U["User"] -- "FK: patient/doctor" --> HR["HealthRecord"]
U -- "FK: patient/doctor" --> AL["Alert"]
U -- "FK: patient" --> WD["WearableData"]
U -- "1:1" --> BL["Baseline"]
HR -- "optional FK: healthRecordId" --> AL
```

**Diagram sources**
- [HealthRecord.js:5-13](file://backend/models/HealthRecord.js#L5-L13)
- [Alert.js:5-13](file://backend/models/Alert.js#L5-L13)
- [WearableData.js:5-8](file://backend/models/WearableData.js#L5-L8)
- [Baseline.js:4-8](file://backend/models/Baseline.js#L4-L8)

## Performance Considerations
- Indexing and time-series:
  - WearableData defines a timeseries configuration optimized for minute-granularity temporal queries.
- Denormalization trade-offs:
  - HealthRecord embeds related data to reduce joins and speed read-heavy analytics.
- Computed fields:
  - BMI calculation pre-save reduces runtime computation and ensures consistency.
- Reference design:
  - ObjectId references minimize duplication while enabling flexible reporting.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and mitigations:
- Connection failures:
  - The database module logs errors and continues in development mode; production exits on failure. Verify environment variables and network connectivity.
- Validation errors:
  - Ensure enums match allowed values and required fields are present before save.
- Password handling:
  - Password hashing occurs pre-save; avoid storing plaintext passwords.
- Seed data:
  - The seed script demonstrates creating users and health records; use it to bootstrap local environments.

**Section sources**
- [database.js:8-21](file://backend/config/database.js#L8-L21)
- [User.js:56-68](file://backend/models/User.js#L56-L68)
- [seed.js:11-67](file://backend/utils/seed.js#L11-L67)

## Conclusion
The Cardio Sentinel schema suite balances normalization and embedding to support real-time ingestion, longitudinal trend analysis, and robust alerting. Clear validation rules, computed fields, and time-series optimization enable scalable operations across users, records, wearables, alerts, and baselines.