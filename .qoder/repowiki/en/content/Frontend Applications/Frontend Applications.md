# Frontend Applications

<cite>
**Referenced Files in This Document**
- [frontend/package.json](file://frontend/package.json)
- [backend/frontend/package.json](file://backend/frontend/package.json)
- [frontend/components/CardioSentinelUI.tsx](file://frontend/components/CardioSentinelUI.tsx)
- [frontend/components/HeartModel.tsx](file://frontend/components/HeartModel.tsx)
- [frontend/app/layout.tsx](file://frontend/app/layout.tsx)
- [frontend/app/page.tsx](file://frontend/app/page.tsx)
- [frontend/app/globals.css](file://frontend/app/globals.css)
- [backend/frontend/src/App.jsx](file://backend/frontend/src/App.jsx)
- [backend/frontend/src/main.jsx](file://backend/frontend/src/main.jsx)
- [backend/frontend/src/pages/Dashboard.jsx](file://backend/frontend/src/pages/Dashboard.jsx)
- [backend/frontend/src/pages/LiveHealthInput.jsx](file://backend/frontend/src/pages/LiveHealthInput.jsx)
- [backend/frontend/src/pages/CardioSentinelAI.jsx](file://backend/frontend/src/pages/CardioSentinelAI.jsx)
- [backend/frontend/src/pages/Patient.jsx](file://backend/frontend/src/pages/Patient.jsx)
- [backend/frontend/src/components/Navbar.jsx](file://backend/frontend/src/components/Navbar.jsx)
- [backend/frontend/src/api/api.js](file://backend/frontend/src/api/api.js)
- [backend/frontend/src/index.css](file://backend/frontend/src/index.css)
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
This document describes the frontend architecture and user interface for the Cardio Sentinel system, focusing on the dual-application approach:
- A Next.js-powered immersive 3D healthcare visualization and navigation surface.
- A React-based administrative and clinical dashboard application.

It documents the component library (CardioSentinelUI, HeartModel), reusable UI elements, routing and state management patterns, real-time data visualization, and guidelines for extension, theming, responsiveness, accessibility, cross-browser compatibility, and performance.

## Project Structure
The repository hosts two distinct frontend applications:
- Next.js application under frontend/: a 3D-driven, glass-morphism UI surface with animated health HUD and interactive navigation.
- React/Vite application under backend/frontend/: a clinical dashboard, patient analytics, and AI assistant interface.

```mermaid
graph TB
subgraph "Next.js App (frontend)"
LAYOUT["layout.tsx"]
PAGE["page.tsx"]
UI["CardioSentinelUI.tsx"]
MODEL["HeartModel.tsx"]
CSS["globals.css"]
end
subgraph "React App (backend/frontend)"
APP["App.jsx"]
MAIN["main.jsx"]
DASH["Dashboard.jsx"]
LIVE["LiveHealthInput.jsx"]
AI["CardioSentinelAI.jsx"]
PAT["Patient.jsx"]
NAV["Navbar.jsx"]
API["api.js"]
RCSS["index.css"]
end
LAYOUT --> PAGE
PAGE --> UI
PAGE --> MODEL
APP --> DASH
APP --> LIVE
APP --> AI
APP --> PAT
DASH --> NAV
DASH --> API
LIVE --> API
AI --> API
PAT --> API
NAV --> APP
UI --> CSS
MODEL --> CSS
DASH --> RCSS
LIVE --> RCSS
AI --> RCSS
PAT --> RCSS
```

**Diagram sources**
- [frontend/app/layout.tsx:20-34](file://frontend/app/layout.tsx#L20-L34)
- [frontend/app/page.tsx:78-138](file://frontend/app/page.tsx#L78-L138)
- [frontend/components/CardioSentinelUI.tsx:81-183](file://frontend/components/CardioSentinelUI.tsx#L81-L183)
- [frontend/components/HeartModel.tsx:16-175](file://frontend/components/HeartModel.tsx#L16-L175)
- [backend/frontend/src/App.jsx:12-45](file://backend/frontend/src/App.jsx#L12-L45)
- [backend/frontend/src/main.jsx:6-10](file://backend/frontend/src/main.jsx#L6-L10)
- [backend/frontend/src/pages/Dashboard.jsx:23-337](file://backend/frontend/src/pages/Dashboard.jsx#L23-L337)
- [backend/frontend/src/pages/LiveHealthInput.jsx:346-708](file://backend/frontend/src/pages/LiveHealthInput.jsx#L346-L708)
- [backend/frontend/src/pages/CardioSentinelAI.jsx:391-800](file://backend/frontend/src/pages/CardioSentinelAI.jsx#L391-L800)
- [backend/frontend/src/pages/Patient.jsx:9-199](file://backend/frontend/src/pages/Patient.jsx#L9-L199)
- [backend/frontend/src/components/Navbar.jsx:3-42](file://backend/frontend/src/components/Navbar.jsx#L3-L42)
- [backend/frontend/src/api/api.js:3-15](file://backend/frontend/src/api/api.js#L3-L15)
- [frontend/app/globals.css:3-45](file://frontend/app/globals.css#L3-L45)
- [backend/frontend/src/index.css:3-43](file://backend/frontend/src/index.css#L3-L43)

**Section sources**
- [frontend/package.json:1-34](file://frontend/package.json#L1-L34)
- [backend/frontend/package.json:1-38](file://backend/frontend/package.json#L1-L38)
- [frontend/app/layout.tsx:20-34](file://frontend/app/layout.tsx#L20-L34)
- [backend/frontend/src/App.jsx:12-45](file://backend/frontend/src/App.jsx#L12-L45)

## Core Components
This section documents the reusable UI building blocks and their roles.

- CardioSentinelUI
  - Purpose: Glass-morphism overlay panel system for About, Features, Technology, and How It Works sections; includes live HUD telemetry and animated transitions.
  - Props:
    - section: string | null — controls which section panel to render.
    - onBack: () => void — callback invoked when the back/close action occurs.
  - Behavior: Uses Framer Motion for entrance/exit animations and layoutId for springy transitions between panels. Includes a global instruction banner when no section is selected.
  - Styling: Tailwind-based glass panels, glow effects, and monospace typography; relies on theme variables from globals.css.

- HeartModel
  - Purpose: 3D heart visualization with heartbeat animation, hover effects, and interactive zoom. Generates branching arteries and optional particle systems when zoomed in.
  - Props:
    - isZoomedIn: boolean — toggles visibility of core, wires, and particles.
    - onHeartClick: () => void — invoked on heart click to initiate zoom.
    - setHovered: (state: boolean) => void — updates hover state for glow and pulse.
    - hovered: boolean — current hover state.
  - Behavior: Uses React Three Fiber (@react-three/fiber) and Drei (@react-three/drei) for 3D rendering. GSAP for camera transitions. Instanced meshes for efficient particle rendering.

- Next.js Page Composition
  - page.tsx orchestrates the 3D scene (Canvas, Environment, Stars), the HeartModel, the 2D overlay CardioSentinelUI, and a cursor glow effect. It manages state for zoom, hover, and active section.

- Theming and Styles
  - Next.js app defines brand colors and glass utilities in globals.css; React app defines a separate color palette and glass utilities in index.css. Both leverage Tailwind and CSS variables for consistent theming.

**Section sources**
- [frontend/components/CardioSentinelUI.tsx:7-183](file://frontend/components/CardioSentinelUI.tsx#L7-L183)
- [frontend/components/HeartModel.tsx:9-175](file://frontend/components/HeartModel.tsx#L9-L175)
- [frontend/app/page.tsx:78-138](file://frontend/app/page.tsx#L78-L138)
- [frontend/app/globals.css:3-45](file://frontend/app/globals.css#L3-L45)
- [backend/frontend/src/index.css:3-43](file://backend/frontend/src/index.css#L3-L43)

## Architecture Overview
The frontend architecture comprises two independent apps with shared UI patterns and complementary responsibilities.

```mermaid
graph TB
subgraph "Next.js App"
NEXT_PAGE["page.tsx"]
NEXT_UI["CardioSentinelUI.tsx"]
NEXT_MODEL["HeartModel.tsx"]
NEXT_LAYOUT["layout.tsx"]
NEXT_CSS["globals.css"]
end
subgraph "React App"
REACT_APP["App.jsx"]
REACT_MAIN["main.jsx"]
REACT_DASH["Dashboard.jsx"]
REACT_LIVE["LiveHealthInput.jsx"]
REACT_AI["CardioSentinelAI.jsx"]
REACT_PAT["Patient.jsx"]
REACT_NAV["Navbar.jsx"]
REACT_API["api.js"]
REACT_CSS["index.css"]
end
REACT_APP --> REACT_DASH
REACT_APP --> REACT_LIVE
REACT_APP --> REACT_AI
REACT_APP --> REACT_PAT
REACT_DASH --> REACT_NAV
REACT_DASH --> REACT_API
REACT_LIVE --> REACT_API
REACT_AI --> REACT_API
REACT_PAT --> REACT_API
NEXT_PAGE --> NEXT_UI
NEXT_PAGE --> NEXT_MODEL
NEXT_LAYOUT --> NEXT_PAGE
NEXT_UI --> NEXT_CSS
NEXT_MODEL --> NEXT_CSS
REACT_NAV --> REACT_APP
REACT_DASH --> REACT_CSS
REACT_LIVE --> REACT_CSS
REACT_AI --> REACT_CSS
REACT_PAT --> REACT_CSS
```

**Diagram sources**
- [frontend/app/page.tsx:78-138](file://frontend/app/page.tsx#L78-L138)
- [frontend/components/CardioSentinelUI.tsx:81-183](file://frontend/components/CardioSentinelUI.tsx#L81-L183)
- [frontend/components/HeartModel.tsx:16-175](file://frontend/components/HeartModel.tsx#L16-L175)
- [frontend/app/layout.tsx:20-34](file://frontend/app/layout.tsx#L20-L34)
- [backend/frontend/src/App.jsx:12-45](file://backend/frontend/src/App.jsx#L12-L45)
- [backend/frontend/src/main.jsx:6-10](file://backend/frontend/src/main.jsx#L6-L10)
- [backend/frontend/src/pages/Dashboard.jsx:23-337](file://backend/frontend/src/pages/Dashboard.jsx#L23-L337)
- [backend/frontend/src/pages/LiveHealthInput.jsx:346-708](file://backend/frontend/src/pages/LiveHealthInput.jsx#L346-L708)
- [backend/frontend/src/pages/CardioSentinelAI.jsx:391-800](file://backend/frontend/src/pages/CardioSentinelAI.jsx#L391-L800)
- [backend/frontend/src/pages/Patient.jsx:9-199](file://backend/frontend/src/pages/Patient.jsx#L9-L199)
- [backend/frontend/src/components/Navbar.jsx:3-42](file://backend/frontend/src/components/Navbar.jsx#L3-L42)
- [backend/frontend/src/api/api.js:3-15](file://backend/frontend/src/api/api.js#L3-L15)
- [frontend/app/globals.css:3-45](file://frontend/app/globals.css#L3-L45)
- [backend/frontend/src/index.css:3-43](file://backend/frontend/src/index.css#L3-L43)

## Detailed Component Analysis

### Next.js 3D Visualization Stack
The Next.js app composes a 3D scene with a glass-morphism UI overlay.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "page.tsx"
participant Heart as "HeartModel.tsx"
participant UI as "CardioSentinelUI.tsx"
participant Canvas as "Canvas (R3F)"
User->>Page : Click heart
Page->>Heart : onHeartClick()
Heart-->>Page : isZoomedIn=true
Page->>Canvas : GSAP camera transition
Page->>UI : section=null (zoomed)
UI-->>Page : onBack() called
Page->>Heart : onHeartClick() reset
Heart-->>Page : isZoomedIn=false
Page->>Canvas : GSAP camera reset
```

**Diagram sources**
- [frontend/app/page.tsx:78-138](file://frontend/app/page.tsx#L78-L138)
- [frontend/components/HeartModel.tsx:16-175](file://frontend/components/HeartModel.tsx#L16-L175)
- [frontend/components/CardioSentinelUI.tsx:81-183](file://frontend/components/CardioSentinelUI.tsx#L81-L183)

**Section sources**
- [frontend/app/page.tsx:78-138](file://frontend/app/page.tsx#L78-L138)
- [frontend/components/HeartModel.tsx:16-175](file://frontend/components/HeartModel.tsx#L16-L175)
- [frontend/components/CardioSentinelUI.tsx:81-183](file://frontend/components/CardioSentinelUI.tsx#L81-L183)

### CardioSentinelUI Component
- Props:
  - section: string | null — selects the panel to show.
  - onBack: () => void — closes the panel or resets zoom.
- Rendering:
  - Header with branding and live telemetry (BPM, SpO2).
  - Animated panel with layoutId transitions for content switching.
  - Footer with terminal-style text.
- Interactions:
  - Back button triggers onBack.
  - Global instruction banner appears when no section is selected.

**Section sources**
- [frontend/components/CardioSentinelUI.tsx:7-183](file://frontend/components/CardioSentinelUI.tsx#L7-L183)
- [frontend/app/globals.css:31-45](file://frontend/app/globals.css#L31-L45)

### HeartModel Component
- Props:
  - isZoomedIn: boolean
  - onHeartClick: () => void
  - setHovered: (state: boolean) => void
  - hovered: boolean
- Animation:
  - Heartbeat via frame loop; hover increases pulse intensity.
  - Core emits light proportional to heartbeat.
  - Arteries become visible when zoomed in or hovered.
- Particles:
  - Instanced mesh renders thousands of nodes efficiently.
  - GSAP-driven camera transitions for zoom.

**Section sources**
- [frontend/components/HeartModel.tsx:9-175](file://frontend/components/HeartModel.tsx#L9-L175)

### React Dashboard Application
The React app provides clinical dashboards and real-time telemetry.

```mermaid
sequenceDiagram
participant User as "User"
participant App as "App.jsx"
participant Dash as "Dashboard.jsx"
participant API as "api.js"
participant Socket as "Socket.IO"
User->>App : Navigate to /dashboard
App->>Dash : Render protected route
Dash->>API : GET /doctor/patients
API-->>Dash : Patients list
Dash->>Socket : Connect to ws : //localhost : 5000
Socket-->>Dash : telemetry_update(newPoint)
Dash->>Dash : Update telemetryData (keep last 15)
```

**Diagram sources**
- [backend/frontend/src/App.jsx:12-45](file://backend/frontend/src/App.jsx#L12-L45)
- [backend/frontend/src/pages/Dashboard.jsx:23-64](file://backend/frontend/src/pages/Dashboard.jsx#L23-L64)
- [backend/frontend/src/api/api.js:3-15](file://backend/frontend/src/api/api.js#L3-L15)

**Section sources**
- [backend/frontend/src/App.jsx:12-45](file://backend/frontend/src/App.jsx#L12-L45)
- [backend/frontend/src/pages/Dashboard.jsx:23-337](file://backend/frontend/src/pages/Dashboard.jsx#L23-L337)
- [backend/frontend/src/api/api.js:3-15](file://backend/frontend/src/api/api.js#L3-L15)

### LiveHealthInput: Real-time Risk Engine
- Real-time wearable simulation:
  - Fetches latest vitals from /wearable/latest/:userId.
  - Socket.IO listens for wearable_update events.
  - Updates liveHr, liveSpo2, liveStress with gentle drift when no real data.
- Risk computation:
  - computeRisk(form) evaluates 14 domains (age, vitals, labs, activity, environment).
  - Produces risk score, level, trend projections, and personalized recommendations.
- Results panel:
  - Animated breakdown of risk domains, contributing factors, and recommendations.
  - Save to health records endpoint.

**Section sources**
- [backend/frontend/src/pages/LiveHealthInput.jsx:14-154](file://backend/frontend/src/pages/LiveHealthInput.jsx#L14-L154)
- [backend/frontend/src/pages/LiveHealthInput.jsx:346-708](file://backend/frontend/src/pages/LiveHealthInput.jsx#L346-L708)

### CardioSentinelAI: AI Assistant and Reports
- Authentication:
  - Bootstraps session from localStorage token; supports login/register flows.
- Live metrics:
  - Simulates live HR, SpO2, HRV, stress with periodic updates.
- Visualizations:
  - Radial gauges, sparklines, bar charts, and ECG canvas animation.
- AI chat and report analyzer:
  - Minimal AI chat with predefined responses.
  - Drag-and-drop report analyzer with risk extraction and recommendations.

**Section sources**
- [backend/frontend/src/pages/CardioSentinelAI.jsx:391-800](file://backend/frontend/src/pages/CardioSentinelAI.jsx#L391-L800)

### Patient Analytics
- Loads patient summary and longitudinal timeline.
- Renders risk trajectory area chart and anomaly detection log with icons and timestamps.
- Provides download capability for telemetry.

**Section sources**
- [backend/frontend/src/pages/Patient.jsx:9-199](file://backend/frontend/src/pages/Patient.jsx#L9-L199)

## Dependency Analysis
- Next.js app dependencies include React Three Fiber, Drei, Three.js, GSAP, Framer Motion, and Lucide React.
- React app depends on React Router DOM, Recharts, Socket.IO client, Axios, and Lucide React.
- Theming and styles are centralized via Tailwind and CSS variables in each app’s global CSS.

```mermaid
graph LR
NEXT["frontend/package.json"] --> R3F["@react-three/fiber"]
NEXT --> DREI["@react-three/drei"]
NEXT --> THREE["three"]
NEXT --> GSAP["gsap"]
NEXT --> FRAMER["framer-motion"]
NEXT --> LUCIDE["lucide-react"]
REACT["backend/frontend/package.json"] --> AXIOS["axios"]
REACT --> ROUTER["react-router-dom"]
REACT --> RECHARTS["recharts"]
REACT --> SOCKET["socket.io-client"]
REACT --> LUCIDE2["lucide-react"]
```

**Diagram sources**
- [frontend/package.json:11-22](file://frontend/package.json#L11-L22)
- [backend/frontend/package.json:12-21](file://backend/frontend/package.json#L12-L21)

**Section sources**
- [frontend/package.json:11-22](file://frontend/package.json#L11-L22)
- [backend/frontend/package.json:12-21](file://backend/frontend/package.json#L12-L21)

## Performance Considerations
- 3D rendering
  - Use instanced meshes for particles to minimize draw calls.
  - Limit animation complexity; throttle frame updates when not visible.
  - Prefer geometry reuse and material pooling.
- Real-time updates
  - Debounce or batch telemetry updates; cap history length to reduce memory usage.
  - Use efficient chart libraries with responsive containers.
- Theming and CSS
  - Prefer CSS variables for theme switching; avoid runtime style recalculations.
  - Minimize reflows by using transform-based animations.
- Bundle size
  - Tree-shake unused components; lazy-load heavy 3D scenes.
  - Split vendor and app bundles.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Authentication failures
  - Verify token presence in localStorage and Authorization header injection in api.js.
- Real-time data not updating
  - Confirm Socket.IO connection and event names match backend.
  - Check CORS and base URL configuration in api.js.
- 3D scene not rendering
  - Ensure React Three Fiber Canvas is mounted and camera positions are valid.
  - Verify environment lighting and geometry materials.
- Styling inconsistencies
  - Align Tailwind and CSS variable usage across both apps.
  - Confirm font variables and glass utilities are applied consistently.

**Section sources**
- [backend/frontend/src/api/api.js:3-15](file://backend/frontend/src/api/api.js#L3-L15)
- [backend/frontend/src/App.jsx:25-28](file://backend/frontend/src/App.jsx#L25-L28)
- [frontend/app/page.tsx:100-124](file://frontend/app/page.tsx#L100-L124)

## Conclusion
The frontend architecture combines a visually immersive Next.js 3D experience with a robust React clinical dashboard. The component library (CardioSentinelUI, HeartModel) enables consistent, theme-aligned UI patterns. Real-time data visualization and interactive dashboards are powered by Socket.IO and Recharts. The dual-app design allows specialized experiences for visualization and clinical workflows, with shared theming and compositional strategies.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Component Reference: CardioSentinelUI
- Props
  - section: string | null — panel identifier.
  - onBack: () => void — close/reset handler.
- Events
  - Back button triggers onBack.
- Styling
  - Glass panels, glow text, monospace fonts; relies on theme variables.

**Section sources**
- [frontend/components/CardioSentinelUI.tsx:7-183](file://frontend/components/CardioSentinelUI.tsx#L7-L183)
- [frontend/app/globals.css:31-45](file://frontend/app/globals.css#L31-L45)

### Component Reference: HeartModel
- Props
  - isZoomedIn: boolean
  - onHeartClick: () => void
  - setHovered: (state: boolean) => void
  - hovered: boolean
- Interactions
  - Click to zoom; hover to intensify glow.
- Rendering
  - Core glow, tech shell, arteries, and optional particle system.

**Section sources**
- [frontend/components/HeartModel.tsx:9-175](file://frontend/components/HeartModel.tsx#L9-L175)

### Theming and Customization
- Next.js app
  - Brand colors and glass utilities defined in globals.css.
  - Fonts configured via layout.tsx.
- React app
  - Color tokens and glass utilities in index.css.
  - Extensible via adding new CSS variables and updating Tailwind theme.

**Section sources**
- [frontend/app/globals.css:3-45](file://frontend/app/globals.css#L3-L45)
- [backend/frontend/src/index.css:3-43](file://backend/frontend/src/index.css#L3-L43)
- [frontend/app/layout.tsx:5-13](file://frontend/app/layout.tsx#L5-L13)

### Accessibility and Cross-Browser Compatibility
- Accessibility
  - Prefer semantic HTML and ARIA attributes where custom elements are used.
  - Ensure sufficient color contrast for glass panels and glows.
  - Provide keyboard navigation for interactive elements.
- Cross-browser
  - Test Three.js and WebGL features across browsers.
  - Validate CSS variables and Tailwind variants support.

[No sources needed since this section provides general guidance]

### Extending the UI
- Add new panels to CardioSentinelUI by extending sectionsData and using layoutId transitions.
- Introduce new 3D scenes by composing new Three.js objects with React Three Fiber.
- Extend React dashboard with new pages and routes following existing patterns in App.jsx.

[No sources needed since this section provides general guidance]