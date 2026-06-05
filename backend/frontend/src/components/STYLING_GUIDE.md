# Dashboard Styling Documentation

## Overview

The Cardio Sentinel comprehensive prediction dashboard includes professional, responsive styling for both patient-facing and doctor management interfaces. All styles are designed to be:

- **Modern**: Gradient backgrounds, smooth transitions, and clean typography
- **Responsive**: Mobile-friendly on all screen sizes
- **Accessible**: Proper color contrast, semantic HTML structure
- **Performant**: CSS-based animations and minimal dependencies

## Files

1. **ComprehensivePredictionDashboard.css** - Patient dashboard styling (750+ lines)
2. **DoctorDashboard.css** - Doctor management interface styling (650+ lines)

## Color Scheme

### Primary Colors
- **Primary Gradient**: `#667eea` to `#764ba2` (Purple gradient)
- **Secondary**: `#4facfe` to `#00f2fe` (Cyan gradient)
- **Background**: `#f5f7fa` to `#c3cfe2` (Light gradient)

### Risk Level Colors
- **CRITICAL**: `#ff6b6b` (Red) - for immediate attention
- **HIGH**: `#ff922b` (Orange) - for urgent review
- **MODERATE**: `#ffd43b` (Yellow) - for monitoring
- **LOW**: `#51cf66` (Green) - for observation

### Semantic Colors
- **Success**: `#51cf66`
- **Warning**: `#ffd43b`
- **Danger**: `#ff6b6b`
- **Info**: `#4facfe`

## Component Styling Guide

### Patient Dashboard (ComprehensivePredictionDashboard)

#### 1. Dashboard Header
```css
.dashboard-header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  padding: 40px;
  border-radius: 12px;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);
}
```
- Used at the top to welcome the patient
- Contains patient name and prediction timestamp
- Responsive: Reduces padding on mobile

#### 2. Tab Navigation
```css
.tab-navigation {
  display: flex;
  gap: 10px;
  background: white;
  padding: 15px;
  border-radius: 10px;
}

.tab-btn.active {
  background: #667eea;
  color: white;
  border-color: #667eea;
}
```
- 5 tabs: Overview, Vitals, Environmental, Prediction, Recommendations
- Active tab highlighted with gradient
- Responsive: Wraps on mobile

#### 3. Cards
```css
.card {
  background: white;
  border-radius: 12px;
  padding: 25px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  transition: transform 0.3s ease;
}

.card:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.12);
}
```
- Main content containers
- Subtle lift animation on hover
- Shadow increases on interaction

#### 4. Vital Cards (Summary)
```css
.vital-card {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  padding: 20px;
  border-radius: 10px;
}

.vital-value {
  font-size: 2em;
  font-weight: 700;
}
```
- Display HR, BP, O2 saturation, Temperature
- Gradient background for visual impact
- Large font for quick readability
- Responsive: 2 per row on mobile

#### 5. Environmental Cards
```css
.env-card {
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
  color: white;
  padding: 20px;
  border-radius: 10px;
}
```
- Display Temperature, Humidity, AQI, PM2.5
- Pink/red gradient for environmental factors
- Same styling pattern as vital cards

#### 6. Risk Gauge Banner
```css
.risk-banner {
  border-radius: 12px;
  padding: 30px;
  display: flex;
  gap: 20px;
  align-items: center;
}

.risk-banner.critical { background: linear-gradient(135deg, #ff6b6b 0%, #ee5a6f 100%); }
.risk-banner.high { background: linear-gradient(135deg, #ff922b 0%, #fd7e14 100%); }
.risk-banner.moderate { background: linear-gradient(135deg, #ffd43b 0%, #fcc419 100%); }
.risk-banner.low { background: linear-gradient(135deg, #51cf66 0%, #40c057 100%); }
```
- Prominent risk level display
- Changes color based on risk
- Icon + Text layout
- Mobile: Stacks vertically

#### 7. Data Quality Matrix
```css
.data-quality {
  background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
  display: flex;
  gap: 30px;
  align-items: center;
}

.score-circle {
  width: 120px;
  height: 120px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.2);
  border: 4px solid white;
  display: flex;
  align-items: center;
  justify-content: center;
}
```
- Cyan gradient background
- Circular score display
- Progress bars for each source

#### 8. Charts Container
```css
.trends-section {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(500px, 1fr));
  gap: 20px;
}
```
- Responsive chart layout
- 2 columns on desktop, 1 on mobile
- Consistent spacing

#### 9. Recommendation Section
```css
.recommendation-box {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  padding: 25px;
  border-radius: 12px;
}

.action-item {
  background: #f8f9fa;
  padding: 20px;
  margin-bottom: 15px;
  border-left: 4px solid #667eea;
  border-radius: 10px;
}
```
- Recommendation box with gradient
- Action items with left border accent
- Responsive: Full width on mobile

### Doctor Dashboard (DoctorDashboard)

#### 1. Dashboard Header with Stats
```css
.header-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 15px;
}

.stat-card {
  background: rgba(255, 255, 255, 0.1);
  padding: 15px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.2);
}
```
- Summary statistics in header
- Semi-transparent cards
- Displays count by risk level

#### 2. Two-Panel Layout
```css
.dashboard-container {
  display: grid;
  grid-template-columns: 400px 1fr;
  gap: 30px;
}
```
- Left panel: 400px fixed (patient list)
- Right panel: Flexible (patient details)
- Responsive: Single column on mobile

#### 3. Patient List
```css
.patient-list {
  flex: 1;
  overflow-y: auto;
  max-height: 700px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.patient-card {
  border-left: 4px solid transparent;
  transition: all 0.3s ease;
}

.patient-card.critical { border-left-color: #ff6b6b; background: #fff5f5; }
.patient-card.high { border-left-color: #ff922b; background: #fff3e0; }
```
- Scrollable list of patients
- Color-coded by risk level
- Left border accent
- Hover animation

#### 4. Patient Selection
```css
.patient-card.selected {
  box-shadow: 0 4px 15px rgba(102, 126, 234, 0.3);
  border: 2px solid #667eea;
}
```
- Adds shadow and border when selected
- Clear visual feedback to user

#### 5. Risk Badge
```css
.risk-badge {
  padding: 4px 12px;
  border-radius: 20px;
  font-size: 0.8em;
  font-weight: 600;
  color: white;
}
```
- Displays CRITICAL, HIGH, MODERATE, LOW
- Pill-shaped design
- Color matches risk level

#### 6. Patient Details Tabs
```css
.details-tabs {
  display: flex;
  gap: 10px;
  background: white;
  border-radius: 12px;
  overflow: hidden;
}

.tab-button.active {
  border-bottom-color: #667eea;
  color: #667eea;
}
```
- 4 tabs: Overview, Vitals, Trends, Recommendations
- Underline indicator for active tab
- Responsive: Wraps on mobile

#### 7. Vitals Grid
```css
.vitals-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 15px;
}

.vital-card {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  padding: 20px;
  border-radius: 10px;
  text-align: center;
}
```
- 2x2 grid of vital measurements
- Gradient cards
- Responsive: Single column on mobile

#### 8. Action Buttons
```css
.action-buttons {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 15px;
  margin-top: 25px;
}

.action-btn.primary {
  background: #667eea;
  color: white;
}
```
- Send Assessment, Print, Schedule Follow-up
- Primary (blue) and Secondary (gray) styles
- 3 columns on desktop, 1 on mobile

#### 9. Analytics Section
```css
.analytics-section {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(500px, 1fr));
  gap: 30px;
}

.chart-container {
  width: 100%;
  height: 300px;
  position: relative;
}
```
- Pie chart (risk distribution) + Line chart (30-day trend)
- Responsive: 2 columns on large, 1 on medium/small
- Fixed height for charts

#### 10. Recommendations
```css
.recommendation-item {
  padding: 20px;
  border-left: 4px solid #667eea;
  background: #f8f9fa;
  border-radius: 8px;
}

.rec-priority.urgent { background: #ff6b6b; }
.rec-priority.important { background: #ff922b; }
.rec-priority.routine { background: #667eea; }
```
- List of actionable recommendations
- Color-coded priority levels
- Left border accent

## States and Animations

### Hover Effects
```css
.card:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.12);
}

.patient-card:hover {
  transform: translateX(5px);
}
```
- Cards lift slightly on hover
- Patient cards slide right
- Smooth 0.3s transitions

### Loading State
```css
.spinner {
  width: 50px;
  height: 50px;
  border: 4px solid #ddd;
  border-top-color: #667eea;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
```
- Spinning loader animation
- 1 second rotation cycle
- Purple top color

### Error State
```css
.dashboard-error {
  background: #fff5f5;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px;
}
```
- Light red background
- Centered error message
- Retry button available

## Responsive Design

### Breakpoints

**Desktop (> 1200px)**
- Full 2-column layout (doctor dashboard)
- All charts displayed
- Maximum spacing

**Tablet (768px - 1200px)**
- Adjusted grid columns
- Smaller font sizes
- Reduced padding

**Mobile (< 768px)**
- Single column layout
- Stacked components
- Full width cards
- Smaller font sizes
- Reduced padding and gaps

### Key Mobile Changes

```css
@media (max-width: 768px) {
  .dashboard-container {
    grid-template-columns: 1fr; /* From 400px 1fr */
  }

  .vitals-grid {
    grid-template-columns: repeat(2, 1fr); /* From 4 columns */
  }

  .action-buttons {
    grid-template-columns: 1fr; /* From 3 columns */
  }

  .risk-banner {
    flex-direction: column;
    text-align: center;
  }
}
```

## Font Sizes and Typography

- **H1**: 2.5em (desktop), 1.8em (mobile) - Page titles
- **H2**: 1.5em - Section headers
- **H3**: 1.3em (small sections), 1.05em (tabs)
- **H4**: 1.05em - Subsection titles
- **Body**: 1em - Regular text
- **Small**: 0.9em, 0.85em - Labels, secondary info

Font Family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif

## Spacing System

- **Very Small**: 5px (internal gaps)
- **Small**: 10px - 15px (between elements)
- **Medium**: 20px - 25px (padding in cards)
- **Large**: 30px - 40px (header, section padding)

## Shadow System

- **Subtle**: `0 2px 4px rgba(0, 0, 0, 0.05)` - Small containers
- **Standard**: `0 4px 12px rgba(0, 0, 0, 0.08)` - Cards
- **Elevated**: `0 6px 20px rgba(0, 0, 0, 0.12)` - Hover state
- **Deep**: `0 4px 15px rgba(0, 0, 0, 0.1)` - Headers

## Accessibility Features

1. **Color Contrast**: All text meets WCAG AA standards
2. **Focus States**: Input elements have visible focus rings
3. **Semantic HTML**: Proper heading hierarchy
4. **Alt Text**: Icons with appropriate descriptions
5. **Keyboard Navigation**: All interactive elements are keyboard accessible

## Customization Guide

### Changing Primary Color

Update the primary gradient throughout:
```css
/* From: gradient(135deg, #667eea 0%, #764ba2 100%) */
/* To: Your custom colors */
background: linear-gradient(135deg, #YourColor1 0%, #YourColor2 100%);
```

### Adjusting Spacing

Modify the --spacing variables or direct pixel values:
```css
padding: 25px; /* Reduce to 20px for tighter layout */
gap: 30px;     /* Reduce to 20px for less separation */
```

### Changing Border Radius

Update all border radii for softer/sharper design:
```css
border-radius: 12px; /* Change to 8px for sharper or 20px for rounder */
```

### Dark Mode Support

Add dark mode class to implement dark theme:
```css
.dark-mode .card {
  background: #1a1a1a;
  color: #fff;
}
```

## Performance Notes

1. **CSS-only animations**: No JavaScript animations for better performance
2. **GPU acceleration**: `transform` and `opacity` used for smooth animations
3. **Minimal transitions**: Only on hover/active states
4. **No heavy shadows**: Shadows optimized for rendering speed

## Browser Support

- **Chrome**: Full support
- **Firefox**: Full support
- **Safari**: Full support
- **Edge**: Full support
- **IE11**: Not supported (CSS Grid, Gradients)

## Testing Checklist

- [ ] Verify all cards display correctly
- [ ] Check hover states on all interactive elements
- [ ] Test responsive layouts at 1440px, 1024px, 768px, 480px
- [ ] Verify tab switching works smoothly
- [ ] Check chart containers render properly
- [ ] Test all color states (critical, high, moderate, low)
- [ ] Verify animations don't stutter
- [ ] Check mobile scrolling is smooth
- [ ] Test touch interactions on mobile
- [ ] Verify loading and error states display

## Common Modifications

### Making Cards Smaller
```css
.card {
  padding: 15px; /* Was 25px */
  margin-bottom: 15px; /* Was 20px */
}
```

### Making Text Larger
```css
.vital-value {
  font-size: 2.5em; /* Was 2em */
}
```

### Changing Risk Colors
```css
.risk-banner.critical {
  background: linear-gradient(135deg, #Your-Color1 0%, #Your-Color2 100%);
}
```

### Adjusting Grid Layout
```css
.vitals-grid {
  grid-template-columns: repeat(3, 1fr); /* Change from 2 to 3 columns */
}
```

## Troubleshooting

### Charts Not Appearing
- Ensure chart height is set (300px minimum)
- Check ResponsiveContainer is rendering
- Verify data structure matches Recharts format

### Layout Breaking on Mobile
- Add mobile media queries
- Use `flex-wrap: wrap` for flex containers
- Reduce padding/margin on small screens

### Text Overlapping
- Increase container height
- Reduce font size
- Add line-height

### Performance Issues
- Check for excessive shadow layers
- Remove unused CSS
- Use CSS variables for dynamic values
- Minimize animation count

## Future Enhancements

1. **Dark Mode**: Full dark theme support
2. **Custom Themes**: Allow users to choose color schemes
3. **Print Styles**: Optimize for PDF printing
4. **Animation Options**: Reduce motion for accessibility
5. **Theme Variables**: CSS custom properties for easier customization
