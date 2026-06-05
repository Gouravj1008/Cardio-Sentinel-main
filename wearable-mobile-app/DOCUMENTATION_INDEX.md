# CardioSentinel Wearable Mobile App - Documentation Index

**Quick Navigation Guide for All Project Documentation**

---

## 📋 Documentation Files Overview

### Getting Started (Start Here!)
- **[README.md](./README.md)** - Start here for project overview, features, and basic setup
  - Features list
  - Project structure
  - Installation prerequisites
  - Quick start guide
  - Basic troubleshooting

### Building the APK
- **[APK_BUILD_GUIDE.md](./APK_BUILD_GUIDE.md)** - Complete APK generation guide
  - Prerequisites and software installation
  - EAS cloud build (recommended, easiest)
  - Local build with Android Studio
  - Manual APK signing
  - Version management
  - Distribution options (Google Play, enterprise)

### Automated Build Scripts
- **[build-apk.ps1](./build-apk.ps1)** - PowerShell automation script (Windows)
  - Usage: `.\build-apk.ps1`
  - Methods: EAS (--method eas) or Local (--method local)
  - Handles: npm install, prebuild, gradle build
  - Features: Colored output, progress tracking, error handling

- **[build-apk.sh](./build-apk.sh)** - Bash automation script (macOS/Linux)
  - Usage: `./build-apk.sh`
  - Same features as PowerShell version
  - Interactive prompts and progress reporting

### Deployment & Testing
- **[DEPLOYMENT_TESTING_GUIDE.md](./DEPLOYMENT_TESTING_GUIDE.md)** - Complete testing and deployment
  - Quick start (5 minutes)
  - Development testing on emulator
  - Physical device setup
  - Functional test cases (8 different scenarios)
  - Performance benchmarks
  - Troubleshooting deployment issues
  - Post-deployment checklist
  - Support escalation procedures

### Troubleshooting
- **[TROUBLESHOOTING.md](./TROUBLESHOOTING.md)** - Detailed problem solving guide
  - Installation & setup issues
  - Build issues
  - Runtime issues
  - Data & storage issues
  - Performance optimization
  - Certificate & signing issues
  - Backend integration issues

---

## 🚀 Quick Start Paths

### Path 1: Build APK Immediately (EAS - Recommended)
```
1. Read: README.md (5 min)
2. Read: APK_BUILD_GUIDE.md "Prerequisites" section (5 min)
3. Export apiUrl in app.json to your backend
4. Run: ./build-apk.ps1 (Windows) or ./build-apk.sh (macOS/Linux)
5. Download APK from https://expo.dev/builds
6. Install on Android device
→ Total time: 20-30 minutes
```

### Path 2: Build APK Locally (No Cloud)
```
1. Read: README.md (5 min)
2. Install Android Studio (if not already installed)
3. Read: APK_BUILD_GUIDE.md "Method 2" or "Method 3" (10 min)
4. Run: ./build-apk.ps1 -Method local (Windows)
5. Find APK in android/app/build/outputs/apk/release/
6. Install on Android device
→ Total time: 45-60 minutes (includes Android Studio setup)
```

### Path 3: Test on Emulator First (Safe)
```
1. Read: README.md (5 min)
2. Read: DEPLOYMENT_TESTING_GUIDE.md "Phase 1" (5 min)
3. Setup Android Emulator
4. Run: npm start
5. Press 'a' to launch in emulator
6. Verify dashboard displays
7. Then proceed to APK build
→ Total time: 30-45 minutes
```

### Path 4: Full Testing on Physical Device
```
1. Complete "Path 1" or "Path 2"
2. Read: DEPLOYMENT_TESTING_GUIDE.md (20 min)
3. Setup Samsung Galaxy Watch 4 or compatible device
4. Install APK on device
5. Run through all 8 test cases
6. Verify backend connectivity
7. Monitor battery drain and performance
→ Total time: 90-120 minutes
```

### Path 5: Troubleshoot Problems
```
1. Note exact error message
2. Open: TROUBLESHOOTING.md
3. Search for key terms in error message
4. Follow suggested solution
5. If not found, refer to "Final Troubleshooting Steps"
→ Time: 5-30 minutes (varies by issue)
```

---

## 📁 File Organization

```
wearable-mobile-app/
├── 📄 Documentation Files
│   ├── README.md                      ← Start here
│   ├── APK_BUILD_GUIDE.md             ← How to build APK
│   ├── DEPLOYMENT_TESTING_GUIDE.md    ← How to test & deploy
│   ├── TROUBLESHOOTING.md             ← Problem solving
│   ├── DOCUMENTATION_INDEX.md         ← This file
│   └── build-apk.ps1 / build-apk.sh   ← Automation scripts
│
├── 📦 Project Configuration
│   ├── app.json                       ← Expo configuration
│   ├── package.json                   ← Dependencies (40+)
│   ├── eas.json                       ← EAS build config
│   └── tsconfig.json                  ← TypeScript config
│
├── 🚀 Main App
│   ├── App.js                         ← Root component
│   └── index.js                       ← Entry point
│
├── 📱 Screens (UI Views)
│   ├── src/screens/
│   │   ├── DashboardScreen.js         ← Live metrics (330 lines)
│   │   └── HistoryScreen.js           ← Past data browser (240 lines)
│   └── src/screens/SplashScreen.js    ← Loading screen
│
├── 🧩 Components (Reusable)
│   ├── src/components/
│   │   ├── MetricCard.js              ← Individual metric display
│   │   ├── ConnectionStatus.js        ← Backend status indicator
│   │   └── LineChart.js               ← 24-hour trend chart
│   └── src/components/Navigation.js   ← App navigation
│
├── 🔧 Services (Data Management)
│   ├── src/services/
│   │   ├── SamsungHealthService.js    ← Galaxy Watch 4 integration (150 lines)
│   │   ├── GoogleFitService.js        ← Google Fit fallback (160 lines)
│   │   └── WearableAPIService.js      ← Backend communication (90 lines)
│   └── src/services/LocationService.js ← GPS & AQI fetch
│
├── 🎯 State Management
│   ├── src/context/
│   │   └── WearableContext.js         ← Global state (200 lines)
│   │       • Auto-sync every 30 seconds
│   │       • Connection monitoring
│   │       • Stress calculation
│   │       • Error handling & retries
│   └── src/context/AuthContext.js     ← User authentication
│
├── 🛠️ Utilities
│   ├── src/utils/
│   │   ├── constants.js               ← App configuration
│   │   ├── helpers.js                 ← Utility functions
│   │   └── validators.js              ← Data validation
│   └── src/utils/theme.js             ← Styling & theme
│
└── 🔌 Backend Integration
    └── ../backend/routes/
        └── mobileWearableSync.js      ← Mobile API endpoints (450+ lines)
            • POST /api/wearable/sync
            • GET /api/wearable/history
            • GET /api/wearable/latest
            • GET /api/wearable/trend
            • GET /api/wearable/anomalies
            • And 3 more endpoints
```

---

## 🎯 Key Features & Where to Find Them

### Feature: "Live Heart Rate from Galaxy Watch 4"
- Implementation: `src/services/SamsungHealthService.js` (lines 45-65)
- Data source: Samsung Health API via react-native-health
- Display: `src/screens/DashboardScreen.js` (MetricCard Heart Rate)
- Backend: `../backend/routes/mobileWearableSync.js` (sync endpoint)

### Feature: "Auto-Sync Every 30 Seconds"
- Implementation: `src/context/WearableContext.js` (lines 85-120)
- Configuration: `SYNC_INTERVAL = 30000` (milliseconds)
- Can be adjusted in WearableContext.js line 15
- Backend: Auto-stores in MongoDB and broadcasts via WebSocket

### Feature: "Stress Level Calculation"
- Algorithm: Heart Rate Variability (HRV) based
- Implementation: `src/context/WearableContext.js` (lines 180-210)
- Data: Uses 7-day historical heart rate baseline
- Display: Green (< 50%), Yellow (50-70%), Red (> 70%)

### Feature: "Air Quality Index (AQI)"
- Data source: WAQI API (real-time external service)
- Implementation: `src/services/LocationService.js` (lines 30-60)
- Requires: GPS location permission
- Updates: With each sync, if location available
- Display: Dashboard bottom-right card

### Feature: "Offline Support with Local Cache"
- Implementation: AsyncStorage (5-minute TTL)
- Location: `src/context/WearableContext.js` (lines 250-280)
- Behavior: Shows cached data if offline, auto-syncs when reconnected
- Cache TTL: 300,000 milliseconds (configurable)

### Feature: "Real-Time Backend Sync"
- WebSocket library: socket.io-client
- Events: 'wearable_data_synced', 'anomaly_alert'
- Backend: `../backend/server.js` (Socket.IO configuration)
- Frontend subscription: Ready for dashboard connection

### Feature: "Historical Data Trending"
- UI: `src/screens/HistoryScreen.js` (240 lines)
- Backend: `/api/wearable/trend` endpoint (24-hour stats)
- Chart: `src/components/LineChart.js` (24-hour visualization)
- Data: 144 readings (~10-minute intervals)

### Feature: "Anomaly Detection"
- Algorithm: Statistical baseline comparison (mean ± 2σ)
- Implementation: `../backend/routes/mobileWearableSync.js` (lines 280-320)
- Action: Creates alerts in MongoDB Alert collection
- Broadcast: WebSocket event to connected dashboards

---

## 🔄 Data Flow Diagram

```
Samsung Health App (Galaxy Watch 4)
         ↓
SamsungHealthService.js (fetch latest readings)
         ↓
WearableContext.js (every 30 seconds)
├─ Fetch from Samsung Health
├─ Fetch GPS location
├─ Calculate stress (HRV)
├─ Fetch AQI from external API
└─ Package 7 metrics
         ↓
WearableAPIService.js (REST call)
         ↓
Backend: POST /api/wearable/sync
         ├─ Save to MongoDB (WearableData collection)
         ├─ Calculate anomalies (vs 7-day baseline)
         ├─ Create alerts if anomalies detected
         └─ Broadcast WebSocket events
         ↓
Frontend Dashboard (web & mobile)
├─ Display live metrics
├─ Show alerts/anomalies
├─ Update real-time charts
└─ Log history

History data available via:
GET /api/wearable/history (mobile app)
GET /api/wearable/trend (analytics)
```

---

## 📊 Metrics Collected (7 Total)

| # | Metric | Source | Unit | Range | Status Color |
|---|--------|--------|------|-------|--------------|
| 1 | Heart Rate | Samsung Health | bpm | 40-180 | Red > 100 |
| 2 | Blood Oxygen (SpO2) | Health Connect | % | 95-100 | Red < 95 |
| 3 | Steps | Accelerometer | count | 0-50K | Green always |
| 4 | Blood Pressure | Manual/Auto | mmHg | 90/60-180/120 | Red > 140/90 |
| 5 | Skin Temperature | Device Sensor | °C | 35-40 | Red > 38.5 |
| 6 | Stress Level | HRV Calculation | % | 0-100 | Red > 70 |
| 7 | Air Quality (AQI) | WAQI API | index | 0-500 | Red > 150 |

---

## 🔐 Security & Permissions

### Android Permissions Required
```xml
<!-- Health Data -->
<uses-permission android:name="android.permission.HEALTH_CONNECT_READ" />
<uses-permission android:name="android.permission.HEALTH_CONNECT_WRITE" />

<!-- Location (for AQI) -->
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />

<!-- Network -->
<uses-permission android:name="android.permission.INTERNET" />

<!-- Storage (if caching) -->
<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" />
```

### iOS Permissions Required
```xml
<key>NSHealthShareUsageDescription</key>
<string>We need access to your health data to sync vitals</string>

<key>NSHealthUpdateUsageDescription</key>
<string>We need to update your health records</string>

<key>NSLocationWhenInUseUsageDescription</key>
<string>We need your location for air quality data</string>
```

### API Authentication
- JWT tokens: Stored in AsyncStorage
- Authorization header: Injected by WearableAPIService.js
- Patient ID: Sent with each request for data isolation

---

## 🎓 Learning Resources

### For Understanding the Code
1. **React Native Basics**: https://reactnative.dev/docs/getting-started
2. **Expo Documentation**: https://docs.expo.dev
3. **Samsung Health Integration**: [mobileWearableSync.js](./backend/routes/mobileWearableSync.js) (example)
4. **Mobile App Architecture**: Read `src/context/WearableContext.js` first

### For Specific Technologies
- **React Context API**: [WearableContext.js](./src/context/WearableContext.js)
- **Expo Health**: [SamsungHealthService.js](./src/services/SamsungHealthService.js)
- **Socket.IO Real-Time**: [Backend server.js](../backend/server.js)
- **Android Emulator**: DEPLOYMENT_TESTING_GUIDE.md Phase 1

---

## ✅ Pre-Deployment Checklist

Before deploying to production:

- [ ] All 7 metrics displaying correctly
- [ ] Samsung Health data flowing in real-time
- [ ] Backend API responding to all endpoints
- [ ] MongoDB storing wearable data persistently
- [ ] Anomaly detection working (create test case)
- [ ] Auto-sync every 30 seconds confirmed
- [ ] Offline mode caching data locally
- [ ] History screen displaying past data
- [ ] Permission dialogs appearing correctly
- [ ] No error messages in logs
- [ ] App performance acceptable (< 300MB RAM)
- [ ] Battery drain acceptable (< 10%/hour)
- [ ] APK signed with release certificate
- [ ] Version number updated
- [ ] Backend URL correct in app.json
- [ ] All environment variables set
- [ ] Tested on 2+ physical devices
- [ ] Tested on 2+ Android versions (API 24+)

---

## 📞 Support & Escalation

### Level 1: Self-Help (You Start Here)
- Check README.md
- Search TROUBLESHOOTING.md for error
- Review relevant documentation section
- Try: Clear cache and reinstall

### Level 2: Follow Build Script
- Use `build-apk.ps1` (Windows) or `build-apk.sh` (Unix)
- Scripts handle common issues automatically
- Clear error messages in colored output

### Level 3: Debug with Logs
```bash
# Capture detailed logs
adb logcat > logcat.txt
npm start 2>&1 | tee build.log
```

### Level 4: Consult Detailed Guides
- DEPLOYMENT_TESTING_GUIDE.md for test procedures
- TROUBLESHOOTING.md for specific error
- Review backend logs in MongoDB

### Level 5: Development Support
- Contact dev team with:
  - Exact error message + stack trace
  - Device model + Android version
  - Node/npm versions
  - Steps to reproduce
  - Log files (logcat.txt, build.log)

---

## 🔗 Related Documentation in Project

### Backend Documentation
- `../backend/routes/mobileWearableSync.js` - API endpoint definitions
- `../backend/schemas/WearableData.js` - MongoDB model definition
- `../API_REFERENCE.md` - General API documentation

### Frontend Dashboard Documentation
- `../ARCHITECTURE_DIAGRAMS.md` - System architecture
- `../DIGITAL_TWIN_FRONTEND_GUIDE.md` - Web dashboard
- `../ADMIN_DASHBOARD_GUIDE.md` - Admin features

### Deployment Documentation
- `../DEPLOYMENT_CHECKLIST.md` - Full deployment steps
- `../MASTER_SETUP_GUIDE.md` - Complete system setup
- `../docker-compose.yml` - Containerized deployment

---

## 📈 Performance Benchmarks

### Build Times
- EAS Cloud Build: 5-10 minutes
- Local Prebuild: 3-5 minutes
- Gradle Build: 2-5 minutes (depends on cache)
- Total with EAS: 10-15 minutes
- Total locally: 15-20 minutes

### App Performance
- Launch Time: 2-5 seconds
- Sync Time: 3-5 seconds
- Memory Usage: 150-250 MB
- Battery Impact: 5-10% per hour with sync

### Data Throughput
- Metrics per sync: 7 values
- Sync frequency: Every 30 seconds (configurable)
- Data per day: ~20 KB (compressed)
- Backend response time: 200-500ms

---

## 🎯 Next Steps After Building

1. **Install APK** - Follow DEPLOYMENT_TESTING_GUIDE.md
2. **Test Locally** - Run all 8 test cases
3. **Monitor Logs** - `adb logcat` for errors
4. **Check Backend** - Verify MongoDB has data
5. **Test Sync** - Confirm data reaches backend
6. **Deploy Dashboard** - Link to web dashboard
7. **Enable WebSocket** - Real-time updates on web

---

## 🚩 Common Mistakes to Avoid

1. ❌ Using `http://localhost:5000` on physical device
   - ✅ Use actual backend IP address instead

2. ❌ Not granting health permissions
   - ✅ Check Settings > Apps > Permissions after install

3. ❌ Assuming mock data works
   - ✅ Only real Samsung Health data will sync

4. ❌ Building without npm install
   - ✅ Always run `npm install` first

5. ❌ Using old Android API level
   - ✅ Minimum API 24 (Android 7.0) required

6. ❌ Forgetting to update app.json with real backend URL
   - ✅ Edit api_url in app.json extras before building

7. ❌ Not testing on physical device before production
   - ✅ Emulator ≠ Physical device behavior

8. ❌ Ignoring backend configuration
   - ✅ Verify MongoDB, Express, and Socket.IO running

---

## 📝 Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | Apr 2026 | Initial mobile app release with 7 metrics |
| 1.1.0 | TBD | Enhanced anomaly detection |
| 2.0.0 | TBD | Advanced prediction models |

---

## 📄 Document Meta

- **Created**: April 2026
- **Last Updated**: Current Date
- **Maintained By**: CardioSentinel Development Team
- **Status**: Active Development
- **Total Documentation Pages**: 16
- **Total Code Files**: 1,500+ lines
- **APIs Implemented**: 8 endpoints
- **Metrics Collected**: 7 types

---

### Quick Reference Links

| Need | Document | Section |
|------|----------|---------|
| Get started | README.md | Top |
| Build APK | APK_BUILD_GUIDE.md | Method 1, 2, or 3 |
| Test on device | DEPLOYMENT_TESTING_GUIDE.md | Phase 2-4 |
| Fix errors | TROUBLESHOOTING.md | Search error |
| Configure app | app.json | extra.apiUrl |
| Backend API | mobileWearableSync.js | Endpoints |
| Data format | WearableContext.js | State shape |
| UI components | DashboardScreen.js | Render |

---

**Happy Building! 🚀**

For questions, refer to the document that matches your need from the table above.

