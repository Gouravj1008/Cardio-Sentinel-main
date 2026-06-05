# Real-time Data Visualization

<cite>
**Referenced Files in This Document**
- [CardioSentinelAI.jsx](file://backend/frontend/src/pages/CardioSentinelAI.jsx)
- [LiveHealthInput.jsx](file://backend/frontend/src/pages/LiveHealthInput.jsx)
- [AIAgentWidget.jsx](file://backend/frontend/src/components/AIAgentWidget.jsx)
- [ECGAnimations.css](file://backend/frontend/src/ECGAnimations.css)
- [App.jsx](file://backend/frontend/src/App.jsx)
- [api.js](file://backend/frontend/src/api/api.js)
- [Navbar.jsx](file://backend/frontend/src/components/Navbar.jsx)
- [index.css](file://backend/frontend/src/index.css)
- [Dashboard.jsx](file://backend/frontend/src/pages/Dashboard.jsx)
- [server.js](file://backend/server.js)
- [redis.js](file://backend/redis.js)
- [package.json](file://backend/frontend/package.json)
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
This document provides comprehensive documentation for the real-time health data visualization components in the CardioSentinelAI platform. It focuses on three primary areas:
- The CardioSentinelAI page implementation, including live health metrics, charts, and ECG animation
- The LiveHealthInput interface for real-time health data capture and risk prediction
- The AIAgentWidget component for AI-powered insights and interactive chat

It also covers CSS animations and visual effects for ECG waveform rendering, the data streaming pipeline using WebSocket connections, and the integration with visualization libraries. Performance optimization strategies, memory management, and troubleshooting guidance are included for smooth real-time updates and animation rendering.

## Project Structure
The frontend is a React application built with Vite, styled with TailwindCSS and custom CSS. The key visualization components reside under the frontend/src directory, with routing managed by React Router. The backend exposes REST APIs and WebSocket endpoints for real-time telemetry.

```mermaid
graph TB
subgraph "Frontend"
App["App.jsx"]
Router["React Router"]
Pages["Pages<br/>CardioSentinelAI.jsx<br/>LiveHealthInput.jsx<br/>Dashboard.jsx"]
Widgets["Components<br/>AIAgentWidget.jsx<br/>Navbar.jsx"]
Styles["Styles<br/>index.css<br/>ECGAnimations.css"]
API["API Client<br/>api.js"]
end
subgraph "Backend"
Server["Express Server<br/>server.js"]
WS["Socket.IO Server"]
Redis["Redis Client<br/>redis.js"]
Routes["REST Routes"]
end
App --> Router
Router --> Pages
Router --> Widgets
Pages --> API
Widgets --> API
API --> Server
Server --> WS
Server --> Redis
Server --> Routes
```

**Diagram sources**
- [App.jsx:30-42](file://backend/frontend/src/App.jsx#L30-L42)
- [server.js:17-33](file://backend/server.js#L17-L33)
- [redis.js:5-34](file://backend/redis.js#L5-L34)

**Section sources**
- [App.jsx:12-42](file://backend/frontend/src/App.jsx#L12-L42)
- [package.json:12-21](file://backend/frontend/package.json#L12-L21)

## Core Components
This section outlines the primary components involved in real-time health data visualization and interaction.

- CardioSentinelAI page: Central dashboard displaying live metrics, charts, radial gauges, and an animated ECG line. Includes simulated live data updates and interactive tabs.
- LiveHealthInput interface: Real-time health input capture with sliders and toggles, live wearable data synchronization via WebSocket, and a risk prediction engine.
- AIAgentWidget: Interactive AI chat widget with animated typing, suggestions, and context-aware responses based on health records.

Key technologies:
- React hooks for state and lifecycle management
- Framer Motion for smooth animations and transitions
- Recharts for responsive chart rendering
- Socket.IO client for real-time data streaming
- Axios for REST API communication

**Section sources**
- [CardioSentinelAI.jsx:391-520](file://backend/frontend/src/pages/CardioSentinelAI.jsx#L391-L520)
- [LiveHealthInput.jsx:346-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L346-L458)
- [AIAgentWidget.jsx:169-440](file://backend/frontend/src/components/AIAgentWidget.jsx#L169-L440)

## Architecture Overview
The system integrates a React frontend with a WebSocket-enabled backend. The backend streams telemetry updates to connected clients, while the frontend renders live metrics and visualizations. The AIAgentWidget connects to health records to provide AI-driven insights.

```mermaid
sequenceDiagram
participant Browser as "Browser"
participant Frontend as "React App"
participant API as "Axios API"
participant Backend as "Express Server"
participant Socket as "Socket.IO Client"
participant WS as "Socket.IO Server"
Browser->>Frontend : Load page
Frontend->>API : GET /auth/me
API->>Backend : HTTP Request
Backend-->>API : Authenticated user
API-->>Frontend : User data
Frontend->>Socket : Connect to WS
Socket->>WS : Join stream
WS-->>Socket : Emit telemetry_update
Socket-->>Frontend : Receive telemetry data
Frontend->>Frontend : Update charts and gauges
```

**Diagram sources**
- [api.js:3-15](file://backend/frontend/src/api/api.js#L3-L15)
- [server.js:20-48](file://backend/server.js#L20-L48)
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)

**Section sources**
- [Dashboard.jsx:42-64](file://backend/frontend/src/pages/Dashboard.jsx#L42-L64)
- [server.js:20-48](file://backend/server.js#L20-L48)

## Detailed Component Analysis

### CardioSentinelAI Page Implementation
The CardioSentinelAI page serves as the central hub for real-time health visualization. It includes:
- Color palette and theme constants for consistent visuals
- Simulated data generators for heart rate, weekly activity, and SpO2
- Reusable chart components: Sparkline, BarChart, and RadialGauge
- Animated ECG line using Canvas API
- Interactive AI chat and report analyzer panels
- Live metrics display with periodic updates

```mermaid
flowchart TD
Start(["Render CardioSentinelAI"]) --> AuthCheck["Check Authentication"]
AuthCheck --> |Authenticated| Tabs["Render Navigation Tabs"]
AuthCheck --> |Not Authenticated| AuthScreen["Render Auth UI"]
Tabs --> LiveMetrics["Update Live Metrics (every 2s)"]
LiveMetrics --> Charts["Render Charts and Gauges"]
Charts --> ECG["Render Animated ECG Line"]
ECG --> AI["Render AI Chat and Analyzer"]
AuthScreen --> AuthActions["Handle Login/Register"]
AuthActions --> AuthCheck
```

**Diagram sources**
- [CardioSentinelAI.jsx:391-520](file://backend/frontend/src/pages/CardioSentinelAI.jsx#L391-L520)
- [CardioSentinelAI.jsx:119-154](file://backend/frontend/src/pages/CardioSentinelAI.jsx#L119-L154)

Key implementation details:
- Canvas-based ECG animation with requestAnimationFrame for smooth rendering
- SVG-based radial gauges and sparklines for lightweight chart rendering
- Simulated live data updates using setInterval to mimic real-time changes
- CSS keyframe animations for heartbeat and UI micro-interactions

**Section sources**
- [CardioSentinelAI.jsx:5-21](file://backend/frontend/src/pages/CardioSentinelAI.jsx#L5-L21)
- [CardioSentinelAI.jsx:24-46](file://backend/frontend/src/pages/CardioSentinelAI.jsx#L24-L46)
- [CardioSentinelAI.jsx:49-94](file://backend/frontend/src/pages/CardioSentinelAI.jsx#L49-L94)
- [CardioSentinelAI.jsx:97-116](file://backend/frontend/src/pages/CardioSentinelAI.jsx#L97-L116)
- [CardioSentinelAI.jsx:119-154](file://backend/frontend/src/pages/CardioSentinelAI.jsx#L119-L154)
- [CardioSentinelAI.jsx:509-520](file://backend/frontend/src/pages/CardioSentinelAI.jsx#L509-L520)

### ECG Animation System
The ECG animation uses a Canvas element to render a continuously scrolling waveform. The animation loop:
- Clears the canvas buffer each frame
- Computes waveform points using a predefined pattern
- Maintains a sliding window of points to limit memory usage
- Renders lines between consecutive points with shadow effects for glow

```mermaid
flowchart TD
Init["Canvas Setup"] --> Loop["requestAnimationFrame Loop"]
Loop --> Clear["Clear Canvas Buffer"]
Clear --> Compute["Compute Next Point"]
Compute --> Buffer["Add to Point Buffer"]
Buffer --> Trim["Trim Buffer if Overflow"]
Trim --> Draw["Draw Lines Between Points"]
Draw --> Loop
```

**Diagram sources**
- [CardioSentinelAI.jsx:119-154](file://backend/frontend/src/pages/CardioSentinelAI.jsx#L119-L154)

CSS animations complement the ECG visualization:
- Heartbeat animation for UI elements
- ECG line animation using stroke-dasharray and stroke-dashoffset

**Section sources**
- [ECGAnimations.css:1-44](file://backend/frontend/src/ECGAnimations.css#L1-L44)
- [CardioSentinelAI.jsx:119-154](file://backend/frontend/src/pages/CardioSentinelAI.jsx#L119-L154)

### Live Health Input Interface
The LiveHealthInput interface captures real-time health inputs and computes cardiovascular risk:
- 14-domain risk engine covering personal, vitals, body/lab values, wearable, and environmental factors
- Real-time wearable data synchronization via Socket.IO
- Live metrics display with severity indicators
- Results panel with domain breakdown, risk projections, and personalized recommendations

```mermaid
sequenceDiagram
participant User as "User"
participant UI as "LiveHealthInput"
participant Socket as "Socket.IO Client"
participant Backend as "Backend Server"
participant API as "REST API"
User->>UI : Adjust sliders/toggles
UI->>UI : Update form state
UI->>Socket : Connect to wearable stream
Socket->>Backend : Subscribe to updates
Backend-->>Socket : Emit wearable_update
Socket-->>UI : Receive latest vitals
UI->>UI : Update live metrics
User->>UI : Click Analyse Heart Risk
UI->>UI : Compute risk (14 domains)
UI->>API : POST /health/records
API-->>UI : Save confirmation
UI-->>User : Display results panel
```

**Diagram sources**
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)
- [LiveHealthInput.jsx:468-529](file://backend/frontend/src/pages/LiveHealthInput.jsx#L468-L529)
- [server.js:20-48](file://backend/server.js#L20-L48)

Key implementation details:
- Socket.IO client configured with reconnection strategies
- Real-time updates processed and merged into form state
- Risk computation engine with domain-specific scoring and recommendations
- Results panel with animated progress bars and severity indicators

**Section sources**
- [LiveHealthInput.jsx:15-154](file://backend/frontend/src/pages/LiveHealthInput.jsx#L15-L154)
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)
- [LiveHealthInput.jsx:468-529](file://backend/frontend/src/pages/LiveHealthInput.jsx#L468-L529)

### AIAgentWidget Component
The AIAgentWidget provides an interactive AI assistant for cardiovascular insights:
- Floating trigger button with animated pulsing effect
- Chat panel with message history, typing indicators, and suggestions
- Context-aware responses based on health records
- Smooth animations using Framer Motion and CSS keyframes

```mermaid
classDiagram
class AIAgentWidget {
+useState(open)
+useState(minimized)
+useState(messages)
+useState(input)
+useState(thinking)
+useEffect(fetchContext)
+useEffect(scrollToBottom)
+sendMessage()
}
class AIMessage {
+useTypewriter()
+RichText()
}
class ThinkingDots {
+animate()
}
AIAgentWidget --> AIMessage : "renders"
AIAgentWidget --> ThinkingDots : "renders"
```

**Diagram sources**
- [AIAgentWidget.jsx:169-440](file://backend/frontend/src/components/AIAgentWidget.jsx#L169-L440)
- [AIAgentWidget.jsx:100-126](file://backend/frontend/src/components/AIAgentWidget.jsx#L100-L126)
- [AIAgentWidget.jsx:140-158](file://backend/frontend/src/components/AIAgentWidget.jsx#L140-L158)

Implementation highlights:
- Typewriter effect for natural message delivery
- Context fetching from health records based on route
- Animated suggestions and input area with gradient styling
- Status indicators and neural-core scanning effects

**Section sources**
- [AIAgentWidget.jsx:169-440](file://backend/frontend/src/components/AIAgentWidget.jsx#L169-L440)

### CSS Animations and Visual Effects
The frontend leverages a combination of Tailwind utilities and custom CSS for animations:
- Keyframe animations for heartbeat, ECG line, scanning effects, and floating backgrounds
- Glass morphism styles for modern UI elements
- Gradient backgrounds and neon accents for a high-tech aesthetic
- Responsive chart styling with Recharts integration

**Section sources**
- [index.css:135-217](file://backend/frontend/src/index.css#L135-L217)
- [ECGAnimations.css:1-44](file://backend/frontend/src/ECGAnimations.css#L1-L44)

## Dependency Analysis
The frontend depends on several libraries for real-time visualization and interaction:
- React and React Router for component routing
- Framer Motion for animations
- Recharts for chart rendering
- Socket.IO client for WebSocket connectivity
- Axios for HTTP requests
- TailwindCSS for styling utilities

```mermaid
graph LR
React["React"] --> Router["React Router"]
React --> Motion["Framer Motion"]
React --> Recharts["Recharts"]
React --> SocketIO["Socket.IO Client"]
React --> Axios["Axios"]
Tailwind["TailwindCSS"] --> Styles["Custom CSS"]
Router --> Pages["Pages"]
Motion --> Pages
Recharts --> Pages
SocketIO --> Pages
Axios --> API["API Client"]
API --> Backend["Backend Server"]
```

**Diagram sources**
- [package.json:12-21](file://backend/frontend/package.json#L12-L21)
- [App.jsx:1-11](file://backend/frontend/src/App.jsx#L1-L11)

**Section sources**
- [package.json:12-21](file://backend/frontend/package.json#L12-L21)
- [App.jsx:1-11](file://backend/frontend/src/App.jsx#L1-L11)

## Performance Considerations
To maintain smooth real-time updates and animation rendering:
- Limit DOM updates by batching state changes and using efficient chart libraries
- Use requestAnimationFrame for Canvas-based animations to synchronize with the display refresh
- Implement buffer trimming in ECG animation to prevent memory accumulation
- Optimize WebSocket reconnection strategies to avoid excessive retries
- Leverage CSS transforms and GPU acceleration for smoother animations
- Use lazy loading and virtualization for large datasets in charts and tables
- Minimize unnecessary re-renders by using memoization and stable references

## Troubleshooting Guide
Common issues and resolutions:
- WebSocket connection failures: Verify backend availability and CORS configuration; ensure proper reconnection settings
- Chart rendering lag: Reduce data granularity or switch to lighter chart types; optimize animation durations
- ECG animation stutter: Lower the frame rate or simplify the waveform pattern; ensure requestAnimationFrame usage
- Memory leaks: Implement cleanup functions for intervals and event listeners; trim buffers appropriately
- Authentication errors: Check token storage and interceptor configuration; validate API endpoints
- Browser compatibility: Test animations and WebGL features across supported browsers; provide fallbacks for unsupported features

**Section sources**
- [server.js:20-48](file://backend/server.js#L20-L48)
- [LiveHealthInput.jsx:421-458](file://backend/frontend/src/pages/LiveHealthInput.jsx#L421-L458)
- [CardioSentinelAI.jsx:119-154](file://backend/frontend/src/pages/CardioSentinelAI.jsx#L119-L154)

## Conclusion
The CardioSentinelAI platform delivers a comprehensive real-time health data visualization experience through integrated React components, WebSocket streaming, and modern animation techniques. The CardioSentinelAI page, LiveHealthInput interface, and AIAgentWidget collectively provide actionable insights, interactive controls, and visually engaging feedback. By following the performance and troubleshooting guidelines, developers can maintain smooth operation and reliable data flow across diverse environments.