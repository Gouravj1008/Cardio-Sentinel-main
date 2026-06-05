# User Schema

<cite>
**Referenced Files in This Document**
- [User.js](file://backend/models/User.js)
- [authController.js](file://backend/controllers/authController.js)
- [auth.js](file://backend/middleware/auth.js)
- [authRoutes.js](file://backend/routes/authRoutes.js)
- [Login.jsx](file://backend/frontend/src/pages/Login.jsx)
- [Signup.jsx](file://backend/frontend/src/pages/Signup.jsx)
- [doctorRoutes.js](file://backend/routes/doctorRoutes.js)
- [doctorController.js](file://backend/controllers/doctorController.js)
- [dashboardRoutes.js](file://backend/routes/dashboardRoutes.js)
- [dashboardController.js](file://backend/controllers/dashboardController.js)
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
This document provides comprehensive documentation for the User schema model used in the CardioSentinel AI healthcare monitoring platform. The User model serves as the foundational identity and access control entity, supporting three distinct roles (patient, doctor, admin) with robust security mechanisms including bcrypt password hashing, JWT-based authentication, and role-based access control (RBAC).

The User schema encompasses comprehensive personal information, healthcare-specific attributes, and administrative controls necessary for a medical monitoring system. This documentation covers all schema fields, validation rules, security implementations, and integration patterns with the broader authentication and authorization framework.

## Project Structure
The User schema integrates across multiple layers of the backend architecture, from data persistence to authentication and authorization middleware.

```mermaid
graph TB
subgraph "Backend Layer"
Models["Models<br/>User.js"]
Controllers["Controllers<br/>authController.js<br/>doctorController.js"]
Middleware["Middleware<br/>auth.js"]
Routes["Routes<br/>authRoutes.js<br/>doctorRoutes.js"]
end
subgraph "Frontend Layer"
FrontendAuth["Frontend Pages<br/>Login.jsx<br/>Signup.jsx"]
end
subgraph "External Dependencies"
Mongoose["Mongoose ODM"]
Bcrypt["bcryptjs"]
JWT["jsonwebtoken"]
end
FrontendAuth --> Routes
Routes --> Controllers
Controllers --> Models
Models --> Mongoose
Controllers --> JWT
Middleware --> JWT
Middleware --> Models
Models --> Bcrypt
```

**Diagram sources**
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [authController.js:1-125](file://backend/controllers/authController.js#L1-L125)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [authRoutes.js:1-13](file://backend/routes/authRoutes.js#L1-L13)

**Section sources**
- [User.js:1-71](file://backend/models/User.js#L1-L71)
- [authController.js:1-125](file://backend/controllers/authController.js#L1-L125)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [authRoutes.js:1-13](file://backend/routes/authRoutes.js#L1-L13)

## Core Components

### User Schema Definition
The User schema defines the complete data structure for healthcare personnel and patients within the CardioSentinel ecosystem. The schema incorporates comprehensive validation rules and security measures appropriate for a medical monitoring platform.

**Field Specifications:**
- **name**: Required string field with trimming for clean data storage
- **email**: Unique, lowercase email with strict format validation
- **password**: Secure field with minimum length requirement and hidden selection
- **role**: Enumerated field supporting three distinct access levels
- **phone**: Required contact information field
- **dateOfBirth**: Optional birth date for age calculations
- **gender**: Controlled vocabulary for demographic reporting
- **bloodGroup**: Optional medical identifier field
- **address**: Nested object containing complete mailing information
- **profileImage**: Optional avatar storage field
- **isActive**: Account status control flag
- **createdAt**: Timestamp for audit trails

**Section sources**
- [User.js:5-54](file://backend/models/User.js#L5-L54)

### Role-Based Access Control System
The RBAC implementation provides three distinct user roles with specific permissions and capabilities:

```mermaid
graph LR
subgraph "Role Hierarchy"
Admin["Admin<br/>Full System Access"]
Doctor["Doctor<br/>Patient Management<br/>Health Records"]
Patient["Patient<br/>Personal Health Data<br/>Limited Access"]
end
subgraph "Access Patterns"
Admin --> Doctor
Admin --> Patient
Doctor --> Patient
end
subgraph "Route Protection"
Admin -.-> ProtectedAdmin["Protected Admin Routes"]
Doctor -.-> ProtectedDoctor["Protected Doctor Routes"]
Patient -.-> ProtectedPatient["Protected Patient Routes"]
end
```

**Diagram sources**
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- [doctorRoutes.js:13](file://backend/routes/doctorRoutes.js#L13)

**Section sources**
- [User.js:24-28](file://backend/models/User.js#L24-L28)
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)
- [doctorRoutes.js:13](file://backend/routes/doctorRoutes.js#L13)

### Authentication and Authorization Flow
The authentication system implements a comprehensive JWT-based security model with automatic password hashing and secure credential verification.

```mermaid
sequenceDiagram
participant Client as "Client Application"
participant AuthRoutes as "Auth Routes"
participant AuthController as "Auth Controller"
participant UserModel as "User Model"
participant JWT as "JWT Service"
participant Middleware as "Auth Middleware"
Client->>AuthRoutes : POST /api/auth/register
AuthRoutes->>AuthController : register(userData)
AuthController->>UserModel : User.create(userData)
UserModel->>UserModel : Pre-save hook (bcrypt hash)
UserModel-->>AuthController : Created User
AuthController->>JWT : sign(userId)
JWT-->>AuthController : JWT Token
AuthController-->>Client : {token, user}
Client->>AuthRoutes : POST /api/auth/login
AuthRoutes->>AuthController : login(credentials)
AuthController->>UserModel : findOne(email).select('+password')
UserModel-->>AuthController : User with password
AuthController->>UserModel : matchPassword(input)
UserModel-->>AuthController : boolean result
AuthController->>JWT : sign(userId)
JWT-->>AuthController : JWT Token
AuthController-->>Client : {token, user}
Client->>AuthRoutes : GET /api/auth/me
AuthRoutes->>Middleware : protect()
Middleware->>JWT : verify(token)
JWT-->>Middleware : decoded userId
Middleware->>UserModel : findById(userId)
UserModel-->>Middleware : user object
Middleware-->>Client : Protected user data
```

**Diagram sources**
- [authController.js:15-55](file://backend/controllers/authController.js#L15-L55)
- [authController.js:60-108](file://backend/controllers/authController.js#L60-L108)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [User.js:56-68](file://backend/models/User.js#L56-L68)

**Section sources**
- [authController.js:15-108](file://backend/controllers/authController.js#L15-L108)
- [auth.js:5-29](file://backend/middleware/auth.js#L5-L29)
- [User.js:56-68](file://backend/models/User.js#L56-L68)

## Architecture Overview

### Data Flow Architecture
The User schema participates in a layered architecture that separates concerns between data persistence, business logic, and presentation layers.

```mermaid
graph TB
subgraph "Presentation Layer"
Frontend["React Frontend<br/>Login.jsx<br/>Signup.jsx"]
end
subgraph "Application Layer"
AuthRoutes["Auth Routes<br/>authRoutes.js"]
DoctorRoutes["Doctor Routes<br/>doctorRoutes.js"]
DashboardRoutes["Dashboard Routes<br/>dashboardRoutes.js"]
end
subgraph "Business Logic Layer"
AuthController["Auth Controller<br/>authController.js"]
DoctorController["Doctor Controller<br/>doctorController.js"]
DashboardController["Dashboard Controller<br/>dashboardController.js"]
end
subgraph "Data Access Layer"
AuthMiddleware["Auth Middleware<br/>auth.js"]
UserModel["User Model<br/>User.js"]
end
subgraph "Data Storage"
MongoDB["MongoDB Database"]
end
Frontend --> AuthRoutes
Frontend --> DoctorRoutes
Frontend --> DashboardRoutes
AuthRoutes --> AuthController
DoctorRoutes --> DoctorController
DashboardRoutes --> DashboardController
AuthController --> AuthMiddleware
DoctorController --> AuthMiddleware
DashboardController --> AuthMiddleware
AuthController --> UserModel
DoctorController --> UserModel
DashboardController --> UserModel
UserModel --> MongoDB
```

**Diagram sources**
- [authRoutes.js:1-13](file://backend/routes/authRoutes.js#L1-L13)
- [doctorRoutes.js:1-20](file://backend/routes/doctorRoutes.js#L1-L20)
- [dashboardRoutes.js:1-15](file://backend/routes/dashboardRoutes.js#L1-L15)
- [authController.js:1-125](file://backend/controllers/authController.js#L1-L125)
- [doctorController.js:1-272](file://backend/controllers/doctorController.js#L1-L272)
- [dashboardController.js:1-42](file://backend/controllers/dashboardController.js#L1-L42)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [User.js:1-71](file://backend/models/User.js#L1-L71)

**Section sources**
- [authRoutes.js:1-13](file://backend/routes/authRoutes.js#L1-L13)
- [doctorRoutes.js:1-20](file://backend/routes/doctorRoutes.js#L1-L20)
- [dashboardRoutes.js:1-15](file://backend/routes/dashboardRoutes.js#L1-L15)
- [authController.js:1-125](file://backend/controllers/authController.js#L1-L125)
- [doctorController.js:1-272](file://backend/controllers/doctorController.js#L1-L272)
- [dashboardController.js:1-42](file://backend/controllers/dashboardController.js#L1-L42)
- [auth.js:1-42](file://backend/middleware/auth.js#L1-L42)
- [User.js:1-71](file://backend/models/User.js#L1-L71)

## Detailed Component Analysis

### User Schema Field Analysis

#### Personal Information Fields
The User schema includes comprehensive personal information fields essential for healthcare applications:

```mermaid
classDiagram
class UserSchema {
+String name
+String email
+String password
+String role
+String phone
+Date dateOfBirth
+String gender
+String bloodGroup
+Address address
+String profileImage
+Boolean isActive
+Date createdAt
}
class Address {
+String street
+String city
+String state
+String pincode
}
UserSchema --> Address : "contains"
```

**Diagram sources**
- [User.js:5-54](file://backend/models/User.js#L5-L54)

**Section sources**
- [User.js:5-54](file://backend/models/User.js#L5-L54)

#### Validation Rules Implementation
The schema implements comprehensive validation rules appropriate for a healthcare environment:

**Email Validation:**
- Unique constraint prevents duplicate accounts
- Lowercase normalization ensures consistent matching
- Strict regex pattern validates email format
- Required field enforcement prevents empty identifiers

**Password Security:**
- Minimum length requirement (6 characters) for basic security
- Automatic hashing through pre-save middleware
- Hidden selection prevents accidental exposure
- Required field enforcement for mandatory authentication

**Role Enumeration:**
- Controlled vocabulary limits role values
- Default role assignment for new users
- Explicit role validation prevents invalid assignments

**Section sources**
- [User.js:11-23](file://backend/models/User.js#L11-L23)
- [User.js:24-28](file://backend/models/User.js#L24-L28)

### Password Security Implementation

#### Bcrypt Hashing Mechanism
The password hashing implementation uses bcryptjs with a salt factor of 10, providing robust protection against rainbow table attacks and brute force attempts.

```mermaid
flowchart TD
Start([User Creation/Update]) --> CheckPassword["Check if password is modified"]
CheckPassword --> IsModified{"Password Modified?"}
IsModified --> |No| NextStep["Skip hashing"]
IsModified --> |Yes| GenerateSalt["Generate bcrypt salt (10 rounds)"]
GenerateSalt --> HashPassword["Hash password with salt"]
HashPassword --> StoreHash["Store hashed password"]
StoreHash --> NextStep
NextStep --> End([Save Complete])
```

**Diagram sources**
- [User.js:56-63](file://backend/models/User.js#L56-L63)

**Section sources**
- [User.js:56-63](file://backend/models/User.js#L56-L63)

#### Password Verification Method
The `matchPassword` method provides secure credential verification using bcrypt comparison:

**Authentication Flow:**
1. User submits login credentials
2. Backend retrieves user with password field enabled
3. Password comparison using bcrypt
4. Successful authentication generates JWT token
5. Unsuccessful authentication returns error response

**Section sources**
- [User.js:65-68](file://backend/models/User.js#L65-L68)
- [authController.js:74-91](file://backend/controllers/authController.js#L74-L91)

### Address Object Structure
The address field implements a nested object structure designed for comprehensive mailing and billing information:

**Address Fields:**
- **street**: Primary street address line
- **city**: City or locality information
- **state**: Administrative region
- **pincode**: Postal or ZIP code

This structure supports international address formats while maintaining simplicity for the application's use cases.

**Section sources**
- [User.js:39-44](file://backend/models/User.js#L39-L44)

### Account Management Features

#### isActive Flag Implementation
The `isActive` boolean field provides centralized account management control:

**Account States:**
- **Active (default)**: Full system access permitted
- **Inactive**: Temporary suspension of access
- **Revoked**: Permanent account termination

**Management Scenarios:**
- Administrative account suspension
- Security breach response
- User-requested deactivation
- Compliance requirements

**Section sources**
- [User.js:46-49](file://backend/models/User.js#L46-L49)

#### Timestamp Management
The `createdAt` field provides comprehensive audit trail capabilities:

**Timestamp Features:**
- Automatic timestamp generation
- Immutable creation reference
- Support for compliance requirements
- Historical tracking capabilities

**Section sources**
- [User.js:50-53](file://backend/models/User.js#L50-L53)

### Frontend Integration Patterns

#### Authentication Form Integration
The frontend authentication components demonstrate proper integration with the backend User model:

**Login Component Features:**
- Email normalization (lowercase, trimmed)
- Password masking for security
- Error handling and user feedback
- Local storage token management

**Signup Component Features:**
- Default role assignment (doctor)
- Form validation and sanitization
- Success/error state management
- Redirect handling after successful registration

**Section sources**
- [Login.jsx:13-33](file://backend/frontend/src/pages/Login.jsx#L13-L33)
- [Signup.jsx:24-45](file://backend/frontend/src/pages/Signup.jsx#L24-L45)

### Doctor-Patient Relationship Management
The User model integrates with healthcare workflows through role-based access patterns:

```mermaid
sequenceDiagram
participant Doctor as "Doctor User"
participant Patient as "Patient User"
participant HealthRecord as "Health Record"
participant DoctorController as "Doctor Controller"
Doctor->>DoctorController : Request patient list
DoctorController->>HealthRecord : Aggregate latest records
HealthRecord-->>DoctorController : Latest patient records
DoctorController->>Patient : Query patient details
Patient-->>DoctorController : Patient information
DoctorController-->>Doctor : Dashboard data
Doctor->>DoctorController : Create new patient
DoctorController->>Patient : User.create(patientData)
Patient-->>DoctorController : New patient created
DoctorController-->>Doctor : Success response
```

**Diagram sources**
- [doctorController.js:7-51](file://backend/controllers/doctorController.js#L7-L51)
- [doctorController.js:245-272](file://backend/controllers/doctorController.js#L245-L272)

**Section sources**
- [doctorController.js:7-51](file://backend/controllers/doctorController.js#L7-L51)
- [doctorController.js:245-272](file://backend/controllers/doctorController.js#L245-L272)

## Dependency Analysis

### Component Dependencies
The User schema maintains clear separation of concerns while integrating with multiple system components:

```mermaid
graph TB
subgraph "Core Dependencies"
Mongoose["Mongoose ODM"]
Bcrypt["bcryptjs"]
JWT["jsonwebtoken"]
end
subgraph "Internal Dependencies"
UserModel["User Model"]
AuthController["Auth Controller"]
DoctorController["Doctor Controller"]
AuthMiddleware["Auth Middleware"]
end
subgraph "External Dependencies"
Express["Express Framework"]
MongoDB["MongoDB Database"]
end
UserModel --> Mongoose
UserModel --> Bcrypt
AuthController --> UserModel
AuthController --> JWT
DoctorController --> UserModel
AuthMiddleware --> UserModel
AuthMiddleware --> JWT
AuthController --> Express
DoctorController --> Express
AuthMiddleware --> Express
UserModel --> MongoDB
```

**Diagram sources**
- [User.js:2-3](file://backend/models/User.js#L2-L3)
- [authController.js:2-3](file://backend/controllers/authController.js#L2-L3)
- [auth.js:2-3](file://backend/middleware/auth.js#L2-L3)

**Section sources**
- [User.js:2-3](file://backend/models/User.js#L2-L3)
- [authController.js:2-3](file://backend/controllers/authController.js#L2-L3)
- [auth.js:2-3](file://backend/middleware/auth.js#L2-L3)

### Security Implications Analysis
The User schema implements several security measures that impact system security posture:

**Password Security:**
- bcrypt hashing prevents plaintext password storage
- Salt generation prevents rainbow table attacks
- Pre-save middleware ensures consistent hashing
- Hidden password field prevents accidental exposure

**Authentication Security:**
- JWT tokens provide stateless authentication
- Authorization middleware validates role-based access
- Token-based session management
- Secure token storage in frontend

**Data Integrity:**
- Schema validation prevents malformed data
- Unique email constraint prevents duplicates
- Enumerated roles prevent invalid assignments
- Required field enforcement ensures completeness

**Section sources**
- [User.js:56-68](file://backend/models/User.js#L56-L68)
- [authController.js:74-91](file://backend/controllers/authController.js#L74-L91)
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)

## Performance Considerations

### Database Optimization
The User schema includes several performance considerations:

**Indexing Strategy:**
- Email field should utilize database indexing for frequent lookups
- Role field indexing supports efficient access control queries
- Composite indexes may benefit common query patterns

**Query Optimization:**
- Selective field retrieval reduces bandwidth usage
- Proper use of projections prevents unnecessary data transfer
- Efficient aggregation patterns for dashboard queries

**Memory Management:**
- Password field exclusion prevents memory overhead
- Proper connection pooling for database operations
- Efficient token handling for authentication requests

### Authentication Performance
The authentication system balances security with performance:

**Token Generation:**
- JWT signing operations are CPU-intensive but cached
- Token expiration reduces verification overhead
- Stateless authentication eliminates session storage

**Password Hashing:**
- bcrypt cost factor (10) provides security/performance balance
- Asynchronous hashing prevents blocking operations
- Salt generation occurs only during password changes

## Troubleshooting Guide

### Common Authentication Issues

#### Password Hashing Problems
**Symptoms:** Users unable to log in despite correct credentials
**Causes:** 
- Password not properly hashed during creation
- Database corruption affecting stored passwords
- Incorrect bcrypt configuration

**Solutions:**
- Verify bcrypt installation and configuration
- Check pre-save middleware execution
- Validate password field storage format

#### Email Validation Errors
**Symptoms:** Registration failures with email format errors
**Causes:**
- Invalid email format submitted
- Duplicate email addresses
- Case sensitivity issues

**Solutions:**
- Implement proper email normalization
- Add comprehensive validation feedback
- Check database uniqueness constraints

#### Role-Based Access Issues
**Symptoms:** Unauthorized access attempts or permission denials
**Causes:**
- Incorrect role assignment
- Middleware authorization bypass
- Token tampering attempts

**Solutions:**
- Verify role field values
- Check authorization middleware configuration
- Review JWT token claims

**Section sources**
- [User.js:56-68](file://backend/models/User.js#L56-L68)
- [authController.js:74-108](file://backend/controllers/authController.js#L74-L108)
- [auth.js:31-41](file://backend/middleware/auth.js#L31-L41)

### Database Migration Considerations
When implementing schema changes:

**Field Addition:**
- Ensure backward compatibility
- Add proper validation rules
- Update all related controllers

**Security Updates:**
- Re-hash existing passwords if hashing algorithm changes
- Update validation rules carefully
- Test all authentication flows

**Performance Impact:**
- Monitor query performance after schema changes
- Update indexes as needed
- Test with realistic data volumes

## Conclusion
The User schema model provides a comprehensive foundation for the CardioSentinel AI healthcare platform, implementing robust security measures, clear role-based access control, and healthcare-specific data structures. The schema's design balances security requirements with usability, supporting the complex needs of a medical monitoring system.

Key strengths of the implementation include:
- Comprehensive password security with bcrypt hashing
- Clear role-based access control with explicit authorization
- Healthcare-specific field support for clinical workflows
- Robust validation and data integrity measures
- Integration with modern authentication patterns

The schema provides a solid foundation for future enhancements while maintaining security and performance standards appropriate for healthcare applications. The modular design allows for easy extension and maintenance as the platform evolves.