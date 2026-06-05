# Next.js Healthcare UI Components

<cite>
**Referenced Files in This Document**
- [layout.tsx](file://frontend/app/layout.tsx)
- [page.tsx](file://frontend/app/page.tsx)
- [globals.css](file://frontend/app/globals.css)
- [CardioSentinelUI.tsx](file://frontend/components/CardioSentinelUI.tsx)
- [HeartModel.tsx](file://frontend/components/HeartModel.tsx)
- [next.config.ts](file://frontend/next.config.ts)
- [package.json](file://frontend/package.json)
- [tsconfig.json](file://frontend/tsconfig.json)
- [README.md](file://frontend/README.md)
- [API_REFERENCE.md](file://API_REFERENCE.md)
- [ARCHITECTURE_VISUAL.md](file://ARCHITECTURE_VISUAL.md)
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
This document provides comprehensive documentation for the Next.js healthcare user interface components powering the Cardio Sentinel AI experience. It covers the app directory structure, layout configuration, page components, and the integration of immersive 3D visualization with a modern, accessible, and responsive UI. It also explains the CardioSentinelUI component’s props, styling, and composition patterns, details the HeartModel 3D visualization pipeline and interactivity, and outlines the Next.js app router implementation, SSR/SSG characteristics, and practical guidance for theming, responsiveness, accessibility, SEO, and performance.

## Project Structure
The frontend is a Next.js 16 application using the app directory with TypeScript and Tailwind CSS v4. The UI is composed of:
- App shell and global styles in the app directory
- Reusable UI components under components/
- A single-page immersive experience orchestrated in the root page

Key highlights:
- App shell defines fonts, metadata, and root HTML wrapper
- Global CSS establishes theme tokens, glassmorphism panels, and glow effects
- Page orchestrates 3D scene, camera controls, lighting, and 2D UI overlay
- Components encapsulate the interactive 3D heart model and the information panel

```mermaid
graph TB
subgraph "App Shell"
L["app/layout.tsx"]
G["app/globals.css"]
end
subgraph "Pages"
P["app/page.tsx"]
end
subgraph "Components"
CUI["components/CardioSentinelUI.tsx"]
HM["components/HeartModel.tsx"]
end
subgraph "Configs"
N["next.config.ts"]
PKG["package.json"]
TS["tsconfig.json"]
end
L --> P
G --> P
P --> HM
P --> CUI
N --> P
PKG --> P
TS --> P
```

**Diagram sources**
- [layout.tsx:1-35](file://frontend/app/layout.tsx#L1-L35)
- [globals.css:1-45](file://frontend/app/globals.css#L1-L45)
- [page.tsx:1-139](file://frontend/app/page.tsx#L1-L139)
- [CardioSentinelUI.tsx:1-184](file://frontend/components/CardioSentinelUI.tsx#L1-L184)
- [HeartModel.tsx:1-175](file://frontend/components/HeartModel.tsx#L1-L175)
- [next.config.ts:1-11](file://frontend/next.config.ts#L1-L11)
- [package.json:1-34](file://frontend/package.json#L1-L34)
- [tsconfig.json:1-35](file://frontend/tsconfig.json#L1-L35)

**Section sources**
- [layout.tsx:1-35](file://frontend/app/layout.tsx#L1-L35)
- [globals.css:1-45](file://frontend/app/globals.css#L1-L45)
- [page.tsx:1-139](file://frontend/app/page.tsx#L1-L139)
- [CardioSentinelUI.tsx:1-184](file://frontend/components/CardioSentinelUI.tsx#L1-L184)
- [HeartModel.tsx:1-175](file://frontend/components/HeartModel.tsx#L1-L175)
- [next.config.ts:1-11](file://frontend/next.config.ts#L1-L11)
- [package.json:1-34](file://frontend/package.json#L1-L34)
- [tsconfig.json:1-35](file://frontend/tsconfig.json#L1-L35)

## Core Components
This section documents the two primary UI components and their roles in the immersive experience.

### CardioSentinelUI
- Purpose: Provides an immersive, glass-morphism driven information panel overlay for the 3D heart visualization. Presents contextual sections (About, Features, Core Technology, Workflow Protocol) with animated transitions and live telemetry indicators.
- Props:
  - section: string | null — Controls which section to display; null shows global instructions
  - onBack: () => void — Callback invoked when the back/close action is triggered
- Behavior:
  - Uses framer-motion for entrance/exit animations and layout animations
  - Renders a dynamic content block keyed by section ID
  - Displays live telemetry (e.g., BPM, SpO2) with subtle glow effects
  - Includes decorative scanlines and corner accents for a high-tech aesthetic
- Styling:
  - Built with Tailwind utilities and CSS variables defined in globals.css
  - Uses brand-specific tokens for red/blue/pink accents and glass-like panels
  - Implements text glow utilities for UI emphasis

**Section sources**
- [CardioSentinelUI.tsx:1-184](file://frontend/components/CardioSentinelUI.tsx#L1-L184)
- [globals.css:1-45](file://frontend/app/globals.css#L1-L45)

### HeartModel
- Purpose: A Three.js-powered 3D heart visualization with heartbeat animation, interactive hover/click behavior, and optional deep-view mode with artery visualization and particle effects.
- Props:
  - isZoomedIn: boolean — Toggles between normal and deep inspection modes
  - onHeartClick: () => void — Triggered when the invisible interactive sphere around the heart is clicked
  - setHovered: (state: boolean) => void — Updates hover state for visual feedback
  - hovered: boolean — Current hover state
- Rendering pipeline:
  - Uses @react-three/fiber for declarative scene construction
  - Heart core uses a distorted material with emissive pulses synchronized to a heartbeat function
  - Arterial branches are generated procedurally and controlled by isZoomedIn and wireframe visibility
  - Particles inside the heart use instanced meshes for efficient rendering of hundreds of animated points
- Interactivity:
  - Click detection on an invisible sphere triggers zoom-in
  - Hover state increases emissive intensity and adds a subtle glow effect
  - Camera controller smoothly animates to a close-up position using GSAP

**Section sources**
- [HeartModel.tsx:1-175](file://frontend/components/HeartModel.tsx#L1-L175)
- [page.tsx:1-139](file://frontend/app/page.tsx#L1-L139)

## Architecture Overview
The page composes the 3D scene and 2D UI overlay. The 3D scene includes lighting, stars, environment, and the HeartModel. The CardioSentinelUI overlays contextual information and live telemetry. The page manages state for zoom level, hover state, and active section, coordinating the 3D camera and UI transitions.

```mermaid
graph TB
P["app/page.tsx"]
CC["CameraController (page.tsx)"]
AL["ambientLight (page.tsx)"]
PL1["pointLight (page.tsx)"]
PL2["pointLight (page.tsx)"]
STARS["Stars (page.tsx)"]
HM["HeartModel (components/HeartModel.tsx)"]
ARTERY["ArteryNodes (page.tsx)"]
ENV["Environment (page.tsx)"]
CUI["CardioSentinelUI (components/CardioSentinelUI.tsx)"]
P --> CC
P --> AL
P --> PL1
P --> PL2
P --> STARS
P --> HM
P --> ARTERY
P --> ENV
P --> CUI
```

**Diagram sources**
- [page.tsx:1-139](file://frontend/app/page.tsx#L1-L139)
- [HeartModel.tsx:1-175](file://frontend/components/HeartModel.tsx#L1-L175)
- [CardioSentinelUI.tsx:1-184](file://frontend/components/CardioSentinelUI.tsx#L1-L184)

**Section sources**
- [page.tsx:1-139](file://frontend/app/page.tsx#L1-L139)

## Detailed Component Analysis

### CardioSentinelUI Component Analysis
- Composition:
  - Header with branding, status indicator, and live telemetry HUD
  - Main content area with animated section panel using layoutId for smooth transitions
  - Footer with location and security text
  - Conditional instruction overlay when no section is selected
- Animation and UX:
  - Entrance animations for header/footer
  - Spring-based modal entrance/exit for section panels
  - Animated progress bar for technology section
  - Subtle scanline and corner accents for a high-tech feel
- Theming and styling:
  - Uses CSS variables for background, foreground, brand colors, and glass effects
  - Applies glow utilities for text emphasis
  - Responsive typography and spacing via Tailwind utilities

```mermaid
classDiagram
class CardioSentinelUI {
+props section : string | null
+props onBack : () => void
+render() JSX.Element
}
class SectionsData {
+about
+features
+technology
+howitworks
}
CardioSentinelUI --> SectionsData : "renders content for"
```

**Diagram sources**
- [CardioSentinelUI.tsx:1-184](file://frontend/components/CardioSentinelUI.tsx#L1-L184)

**Section sources**
- [CardioSentinelUI.tsx:1-184](file://frontend/components/CardioSentinelUI.tsx#L1-L184)
- [globals.css:1-45](file://frontend/app/globals.css#L1-L45)

### HeartModel Component Analysis
- Rendering pipeline:
  - Heart core with pulsating emissive material
  - Outer wireframe shell for tech aesthetic
  - Procedurally generated arterial branches
  - Particle system for neural network visualization when zoomed in
- Interactions:
  - Invisible sphere for click-to-zoom detection
  - Hover state increases emissive intensity and scale
  - Camera controller adjusts position when zoomed in
- Performance:
  - Instanced meshes for efficient particle rendering
  - Conditional visibility and wireframe toggles reduce draw calls in deep mode

```mermaid
classDiagram
class HeartModel {
+props isZoomedIn : boolean
+props onHeartClick : () => void
+props setHovered : (state) => void
+props hovered : boolean
+render() JSX.Element
}
class Particles {
+ref mesh
+useFrame() void
+render() JSX.Element
}
HeartModel --> Particles : "renders when zoomed in"
```

**Diagram sources**
- [HeartModel.tsx:1-175](file://frontend/components/HeartModel.tsx#L1-L175)

**Section sources**
- [HeartModel.tsx:1-175](file://frontend/components/HeartModel.tsx#L1-L175)
- [page.tsx:1-139](file://frontend/app/page.tsx#L1-L139)

### 3D Scene Orchestration Sequence
This sequence illustrates how the page coordinates the 3D scene and UI overlay.

```mermaid
sequenceDiagram
participant U as "User"
participant P as "page.tsx"
participant HM as "HeartModel.tsx"
participant CC as "CameraController (page.tsx)"
participant CUI as "CardioSentinelUI.tsx"
U->>P : Click heart
P->>P : setIsZoomedIn(true)
P->>CC : isZoomedIn=true
CC->>CC : GSAP animate camera to close-up
P->>HM : isZoomedIn=true, hovered=false
HM->>HM : Increase emissive intensity
P->>CUI : section=null (instruction overlay)
U->>P : Select navigation node
P->>CUI : section="features" (or others)
CUI->>CUI : Animate section panel with layoutId
U->>CUI : Click back
P->>CUI : onBack handler
P->>P : setActiveSection(null), setIsZoomedIn(false)
```

**Diagram sources**
- [page.tsx:1-139](file://frontend/app/page.tsx#L1-L139)
- [HeartModel.tsx:1-175](file://frontend/components/HeartModel.tsx#L1-L175)
- [CardioSentinelUI.tsx:1-184](file://frontend/components/CardioSentinelUI.tsx#L1-L184)

## Dependency Analysis
- Runtime dependencies (selected):
  - @react-three/fiber and three for 3D rendering
  - @react-three/drei for helpers (Environment, Stars, Html)
  - gsap for camera animations
  - framer-motion for UI animations
  - lucide-react for icons
- Build and toolchain:
  - Next.js 16 with app directory
  - TypeScript with bundler module resolution
  - Tailwind CSS v4 with CSS imports and theme overrides
  - Turbopack root isolation configured

```mermaid
graph LR
P["page.tsx"] --> HM["HeartModel.tsx"]
P --> CUI["CardioSentinelUI.tsx"]
HM --> THREE["@react-three/fiber / three"]
HM --> DREI["@react-three/drei"]
HM --> GSAP["gsap"]
CUI --> MOTION["framer-motion"]
CUI --> ICONS["lucide-react"]
P --> NEXT["next"]
P --> REACT["react / react-dom"]
P --> TYPES["@types/three"]
P --> TSCFG["tsconfig.json"]
P --> NCFG["next.config.ts"]
```

**Diagram sources**
- [page.tsx:1-139](file://frontend/app/page.tsx#L1-L139)
- [HeartModel.tsx:1-175](file://frontend/components/HeartModel.tsx#L1-L175)
- [CardioSentinelUI.tsx:1-184](file://frontend/components/CardioSentinelUI.tsx#L1-L184)
- [package.json:1-34](file://frontend/package.json#L1-L34)
- [tsconfig.json:1-35](file://frontend/tsconfig.json#L1-L35)
- [next.config.ts:1-11](file://frontend/next.config.ts#L1-L11)

**Section sources**
- [package.json:1-34](file://frontend/package.json#L1-L34)
- [tsconfig.json:1-35](file://frontend/tsconfig.json#L1-L35)
- [next.config.ts:1-11](file://frontend/next.config.ts#L1-L11)

## Performance Considerations
- 3D rendering:
  - Use instanced meshes for particle systems to minimize draw calls
  - Toggle wireframe and opacity in deep mode to balance fidelity and performance
  - Keep geometry detail reasonable; adjust FOV and camera distance to avoid unnecessary overhead
- Animations:
  - Prefer GSAP for smooth camera transitions; throttle frame updates in useFrame where possible
  - Defer heavy computations to requestAnimationFrame boundaries
- UI:
  - Use layoutId for smooth layout animations to avoid forced synchronous layouts
  - Avoid excessive re-renders by memoizing data and using shallow prop comparisons
- Fonts and assets:
  - Next/font preloads fonts; ensure minimal font subsets for production
  - Preload critical images and assets; defer non-critical ones
- Build and runtime:
  - Enable production builds and minification
  - Use Turbopack for fast incremental builds during development

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- 3D scene not rendering:
  - Verify @react-three/fiber and three are installed and compatible
  - Ensure Canvas is present and camera position/FOV are valid
- Heart does not respond to clicks:
  - Confirm the invisible interactive sphere is visible and sized appropriately
  - Check event propagation and ensure stopPropagation is used on child meshes
- UI overlay not appearing:
  - Ensure the page component renders the overlay and state transitions are wired correctly
  - Verify CSS variables and glass-panel styles are applied
- Animation jank:
  - Reduce particle count or simplify materials
  - Use simpler easing curves for camera animations
- Build errors:
  - Align TypeScript paths with @/* alias
  - Ensure Tailwind CSS v4 is properly imported and configured

**Section sources**
- [HeartModel.tsx:1-175](file://frontend/components/HeartModel.tsx#L1-L175)
- [page.tsx:1-139](file://frontend/app/page.tsx#L1-L139)
- [globals.css:1-45](file://frontend/app/globals.css#L1-L45)
- [tsconfig.json:1-35](file://frontend/tsconfig.json#L1-L35)

## Conclusion
The Cardio Sentinel AI UI combines a modern Next.js app shell with immersive 3D visualization and a high-tech, accessible information overlay. The components are structured for maintainability, performance, and scalability, with clear separation of concerns between the 3D orchestration and UI presentation. By following the customization, theming, and performance guidelines herein, teams can extend the UI while maintaining a consistent, secure, and responsive healthcare experience.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Theming and Customization Guidelines
- Theme tokens:
  - Define brand colors and glass effects in CSS variables for consistent usage across components
  - Use Tailwind utilities to apply brand accents and glow effects
- Component customization:
  - Extend CardioSentinelUI by adding new sections to the sections data registry
  - Adjust HeartModel materials and geometry to reflect different visualization modes
- Responsive patterns:
  - Use Tailwind’s responsive modifiers to adapt layout and typography for various screen sizes
  - Ensure interactive targets meet minimum touch sizes for mobile devices

**Section sources**
- [globals.css:1-45](file://frontend/app/globals.css#L1-L45)
- [CardioSentinelUI.tsx:1-184](file://frontend/components/CardioSentinelUI.tsx#L1-L184)
- [HeartModel.tsx:1-175](file://frontend/components/HeartModel.tsx#L1-L175)

### Accessibility and SEO Best Practices
- Accessibility:
  - Provide meaningful alt text for 3D scenes and imagery
  - Ensure keyboard navigability for UI controls and focus management
  - Use sufficient color contrast for text and interactive elements
  - Offer reduced motion preferences and aria-live regions for dynamic telemetry
- SEO:
  - Set descriptive metadata in the root layout
  - Use semantic HTML and structured headings in UI overlays
  - Ensure canonical URLs and robots.txt are configured for production

**Section sources**
- [layout.tsx:1-35](file://frontend/app/layout.tsx#L1-L35)
- [globals.css:1-45](file://frontend/app/globals.css#L1-L45)

### Data Fetching and Integration Patterns
- Live telemetry:
  - Use polling or WebSocket/SSE for real-time updates; combine both for resilience
  - Cache recent values to reduce redundant renders
- Backend integration:
  - Follow the wearable API reference for ingestion, retrieval, and history queries
  - Implement robust error handling and retry logic for device and network failures
- Cross-platform compatibility:
  - Test on iOS Safari, Chrome, Firefox, and Edge; account for WebGL support differences
  - Provide fallbacks for environments without 3D acceleration

**Section sources**
- [API_REFERENCE.md:1-588](file://API_REFERENCE.md#L1-L588)
- [ARCHITECTURE_VISUAL.md:1-529](file://ARCHITECTURE_VISUAL.md#L1-L529)

### Next.js App Router, SSR, and SSG
- App directory:
  - Use app routing for server components, streaming, and concurrent rendering
  - Optimize static generation for content-heavy pages; use dynamic routes for personalized views
- SSR/SSG:
  - For static content, pre-render pages at build time
  - For dynamic data, use server actions or server components to fetch securely
- Development and deployment:
  - Use the provided README instructions to run and deploy the Next.js app
  - Configure environment variables and runtime settings as needed

**Section sources**
- [README.md:1-37](file://frontend/README.md#L1-L37)
- [next.config.ts:1-11](file://frontend/next.config.ts#L1-L11)