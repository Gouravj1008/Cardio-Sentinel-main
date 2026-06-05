# Redis Integration

<cite>
**Referenced Files in This Document**
- [redis.js](file://backend/redis.js)
- [server.js](file://backend/server.js)
- [wearableController.js](file://backend/controllers/wearableController.js)
- [wearableRoutes.js](file://backend/routes/wearableRoutes.js)
- [WEARABLE_INTEGRATION.md](file://WEARABLE_INTEGRATION.md)
- [ARCHITECTURE_VISUAL.md](file://ARCHITECTURE_VISUAL.md)
- [package.json](file://backend/package.json)
- [package-lock.json](file://backend/package-lock.json)
- [auth.js](file://backend/middleware/auth.js)
- [errorHandler.js](file://backend/middleware/errorHandler.js)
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
This document explains Redis integration in the real-time communication system. It covers client configuration, connection establishment, health checks, graceful fallback when Redis is unavailable, and how Redis is used alongside Socket.IO for real-time broadcasting. It also documents caching strategies for frequently accessed health data, user sessions, and telemetry streams, and provides operational guidance for performance, memory, and monitoring.

## Project Structure
Redis is integrated as a lightweight optional cache layer:
- Redis client initialization and lifecycle management are centralized in a dedicated module.
- The server attempts to establish a Redis connection during startup and performs a basic health check.
- Real-time events emitted by the backend are broadcast via Socket.IO; Redis is not currently used for pub/sub messaging in this codebase.

```mermaid
graph TB
subgraph "Backend"
S["Express Server<br/>server.js"]
R["Redis Client Module<br/>redis.js"]
IO["Socket.IO Server<br/>server.js"]
WC["Wearable Controller<br/>wearableController.js"]
WR["Wearable Routes<br/>wearableRoutes.js"]
end
WR --> WC
S --> R
S --> IO
WC --> IO
```

**Diagram sources**
- [server.js:15-109](file://backend/server.js#L15-L109)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [wearableController.js:1-70](file://backend/controllers/wearableController.js#L1-L70)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)

**Section sources**
- [server.js:15-109](file://backend/server.js#L15-L109)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [wearableController.js:1-70](file://backend/controllers/wearableController.js#L1-L70)
- [wearableRoutes.js:1-26](file://backend/routes/wearableRoutes.js#L1-L26)

## Core Components
- Redis client module
  - Creates a Redis client with configurable host/port via environment variables.
  - Provides a singleton-like client instance and guards against redundant connections.
  - Registers an error event handler and returns null on connection failure.
- Server startup and health check
  - On startup, attempts to connect to Redis and performs a simple set/get operation to validate availability.
  - Proceeds without Redis if unavailable, logging appropriate messages.
- Socket.IO integration
  - Socket.IO server is initialized and attached to the HTTP server.
  - Real-time events are emitted directly via Socket.IO; Redis is not used for pub/sub in this codebase.

Key behaviors:
- Connection timeout is configured to fail fast.
- Reconnection strategy is disabled to avoid indefinite retries.
- Redis errors are logged but do not crash the server.

**Section sources**
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [server.js:92-109](file://backend/server.js#L92-L109)

## Architecture Overview
The system uses Redis for optional caching and Socket.IO for real-time broadcasting. Redis is not used for pub/sub messaging in the current implementation.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Server as "Express Server"
participant Redis as "Redis Client"
participant IO as "Socket.IO"
Client->>Server : "POST /api/wearable/ingest"
Server->>Redis : "Optional cache operations"
Redis-->>Server : "OK or skip"
Server->>Server : "Persist to DB"
Server->>IO : "Emit 'wearable_update'"
IO-->>Client : "Real-time update"
```

**Diagram sources**
- [server.js:92-109](file://backend/server.js#L92-L109)
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [wearableController.js:44-55](file://backend/controllers/wearableController.js#L44-L55)

## Detailed Component Analysis

### Redis Client Module
Responsibilities:
- Initialize Redis client with host/port from environment variables.
- Prevent duplicate connections by returning an existing open client.
- Log and propagate connection failures.

Implementation highlights:
- Uses a single client instance exported via getters.
- Configures socket connect timeout and disables automatic reconnection.
- Registers an error event handler to capture connection and runtime errors.

Operational notes:
- If Redis is unreachable, the server continues operating without cache.
- Health check during startup validates connectivity and logs a test value.

**Section sources**
- [redis.js:1-39](file://backend/redis.js#L1-L39)
- [server.js:98-109](file://backend/server.js#L98-L109)

### Server Startup and Health Check
Behavior:
- Loads environment configuration.
- Establishes database connection (required).
- Attempts Redis connection (optional).
- Performs a quick set/get test if Redis is available.
- Starts HTTP and Socket.IO servers.

Fallback strategy:
- If Redis is unavailable, logs a message and proceeds without cache.
- No Redis-dependent features are executed.

**Section sources**
- [server.js:92-114](file://backend/server.js#L92-L114)

### Socket.IO Integration and Real-Time Events
- Socket.IO server is created and configured with CORS.
- A mock telemetry stream emits periodic updates.
- Controllers emit real-time events directly to connected clients.

Room-based messaging enhancement:
- The architecture supports joining sockets to rooms keyed by patient identifiers.
- Broadcasting to a specific room ensures targeted delivery to subscribed clients.

```mermaid
sequenceDiagram
participant Device as "Wearable Device"
participant API as "Wearable Controller"
participant DB as "MongoDB"
participant IO as "Socket.IO"
Device->>API : "POST /api/wearable/ingest"
API->>DB : "Save wearable data"
API->>IO : "io.emit('wearable_update', payload)"
IO-->>Device : "Connected clients receive update"
```

**Diagram sources**
- [wearableController.js:44-55](file://backend/controllers/wearableController.js#L44-L55)
- [ARCHITECTURE_VISUAL.md:126-198](file://ARCHITECTURE_VISUAL.md#L126-L198)

**Section sources**
- [server.js:20-48](file://backend/server.js#L20-L48)
- [wearableController.js:44-55](file://backend/controllers/wearableController.js#L44-L55)
- [WEARABLE_INTEGRATION.md:455-473](file://WEARABLE_INTEGRATION.md#L455-L473)

### Caching Strategies and Usage Patterns
Current usage:
- Redis is used for optional caching and a startup health check.
- No explicit caching of frequently accessed health data, sessions, or telemetry streams is implemented in the current codebase.

Recommended patterns (conceptual):
- Frequently accessed health data:
  - Use short TTL keys for latest readings and summaries.
  - Invalidate on write to maintain consistency.
- User sessions:
  - Store JWT metadata and last activity timestamps.
  - Enforce TTL and periodic cleanup.
- Telemetry streams:
  - Use Redis Streams for high-throughput ingestion.
  - Apply consumer groups for load distribution.

Note: The above patterns are conceptual guidance and not implemented in the current codebase.

**Section sources**
- [server.js:98-109](file://backend/server.js#L98-L109)

### Pub/Sub Messaging Patterns
Current state:
- Redis pub/sub is not used in the codebase.
- Real-time updates are broadcast via Socket.IO.

Enhancement suggestion:
- Use Redis channels for decoupled event distribution.
- Combine with Socket.IO rooms for hybrid delivery to browsers and microservices.

[No sources needed since this section provides conceptual guidance]

### Rate Limiting Integration
- Express rate limiter is applied globally to protect endpoints.
- This reduces load on Redis and database by controlling request volume.

**Section sources**
- [server.js:60-65](file://backend/server.js#L60-L65)

## Dependency Analysis
External dependencies relevant to Redis:
- Redis client library version 5.11.0.
- Peer modules for JSON, search, time-series, and Bloom filter extensions.

```mermaid
graph LR
P["package.json"]
RL["redis@5.11.0"]
RC["@redis/client@5.11.0"]
RJ["@redis/json@5.11.0"]
RS["@redis/search@5.11.0"]
RT["@redis/time-series@5.11.0"]
P --> RL
RL --> RC
RL --> RJ
RL --> RS
RL --> RT
```

**Diagram sources**
- [package.json:22](file://backend/package.json#L22)
- [package-lock.json:1578-1593](file://backend/package-lock.json#L1578-L1593)

**Section sources**
- [package.json:22](file://backend/package.json#L22)
- [package-lock.json:1578-1593](file://backend/package-lock.json#L1578-L1593)

## Performance Considerations
- Connection tuning
  - Fast connect timeout prevents blocking startup.
  - Disabled reconnection avoids resource drift under persistent failures.
- Throughput and latency
  - Keep a single client instance to reduce overhead.
  - Use pipelining for bulk operations when Redis is introduced.
- Memory management
  - Set TTLs on ephemeral keys (e.g., sessions, telemetry windows).
  - Prefer streams and time-series modules for structured historical data.
- Monitoring
  - Track Redis memory usage, command latency, and connection counts.
  - Log slow commands and monitor error rates.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Redis connectivity failures
  - Verify REDIS_HOST and REDIS_PORT environment variables.
  - Confirm network accessibility and firewall rules.
  - Review server logs for Redis error messages.
- Health check failures
  - The server performs a set/get test during startup; failures are logged and startup continues without cache.
- Memory pressure
  - Monitor memory usage and eviction policies.
  - Reduce TTLs for temporary keys and prune stale data.
- Data consistency
  - For cache-aside patterns, invalidate on write to prevent stale reads.
  - Use transactions for atomic updates when Redis is introduced.
- Socket.IO delivery gaps
  - Ensure clients reconnect after transient network issues.
  - Consider enabling acknowledgements for critical updates.

**Section sources**
- [redis.js:21-23](file://backend/redis.js#L21-L23)
- [server.js:98-109](file://backend/server.js#L98-L109)

## Conclusion
Redis is currently used as an optional cache and health-check mechanism, while Socket.IO handles real-time broadcasting. The integration is resilient: the server starts and operates without Redis. For future enhancements, consider adopting Redis Streams for telemetry, implementing cache-aside patterns for health data, and adding pub/sub channels for scalable event distribution. Proper monitoring, TTL management, and graceful fallback strategies will ensure robust performance and reliability.