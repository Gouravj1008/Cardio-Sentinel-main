# CardioSentinel Wearable Mobile App - Deployment & Testing Guide

## Complete Deployment Workflow

This guide covers building, testing, and deploying the CardioSentinel Wearable Mobile App to physical Samsung Galaxy Watch 4 and Android smartphones.

---

## Quick Start (5 minutes)

### For Windows Users
```powershell
# PowerShell (Run as Administrator)
cd e:\cardio-sentinel-main\wearable-mobile-app

# Build APK with EAS (easiest)
.\build-apk.ps1

# Or local build
.\build-apk.ps1 -Method local
```

### For macOS/Linux Users
```bash
cd wearable-mobile-app

# Make script executable
chmod +x build-apk.sh

# Build APK with EAS (easiest)
./build-apk.sh

# Or local build
./build-apk.sh --method local
```

---

## Testing Phase 1: Development Testing

### On Android Emulator

#### Setup Emulator
```bash
# Launch Android Virtual Device
emulator -avd Pixel_5_API_31

# Verify connection
adb devices
```

#### Run Development Build
```bash
cd wearable-mobile-app
npm install
npm start

# In Expo CLI, press 'a' to open in emulator
```

#### Test Checklist
- [ ] App launches without crashes
- [ ] Dashboard displays with all 7 metrics visible
- [ ] "Request Permissions" button visible and clickable
- [ ] Manual Sync button functional

---

## Testing Phase 2: Physical Device Testing

### Prerequisites
- Samsung Galaxy Watch 4 (primary) or Android Watch 3.0+
- Android smartphone (supporting Google Play) with Android 11+
- USB cable
- Developer mode enabled on both devices

### Setup Physical Device

#### Enable Developer Mode (Smartphone)
1. Settings > About phone
2. Scroll to "Build number"
3. Tap "Build number" 7 times rapidly
4. Go back to Settings > Developer options
5. Enable "USB Debugging"
6. Enable "Developer mode"

#### Enable Developer Mode (Watch)
1. Settings > About
2. Scroll to "Build number"
3. Tap "Build number" 5-7 times
4. Go back to Settings > Developer options
5. Enable "Debugging"

#### Connect Devices
```bash
# Connect smartphone via USB
adb devices

# For smartwatch (through phone)
adb connect <watch-ip>:5555

# Verify connections
adb devices
```

### Install Samsung Health App

#### On Watch
1. Play Store app on watch (or paired phone)
2. Search "Samsung Health"
3. Install on watch

#### On Phone
1. Play Store app
2. Search "Samsung Galaxy Wearable"
3. Install and configure
4. Link to watch

### Test Health Permissions

#### On Watch
1. Open Samsung Health app
2. Verify data collection is active:
   - Heart Rate monitor
   - Step counter
   - Other sensors

#### Test Data Collection
```bash
# Monitor device logs
adb logcat | grep -i "health|wearable"

# Check app logs
adb logcat | grep -i "cardisentinel"
```

---

## Testing Phase 3: APK Deployment

### Build Production APK

#### Option A: EAS Cloud Build (Recommended)
```bash
# Setup (one-time)
npm install -g eas-cli
eas login

# Build
cd wearable-mobile-app
eas build --platform android

# Download from https://expo.dev/builds
```

#### Option B: Local Build
```bash
cd wearable-mobile-app
npm run prebuild
npm run build:android

# APK location:
# android/app/build/outputs/apk/release/app-release-unsigned.apk
```

### Install on Device

#### Via ADB
```bash
# Install APK
adb install -r app-release.apk

# Verify installation
adb shell pm list packages | grep cardisentinel

# Launch app
adb shell am start -n com.cardiosentinel.wearable/.MainActivity
```

#### Via File Transfer
1. Connect phone via USB
2. Transfer APK to phone storage
3. Open file manager
4. Tap APK file
5. Tap "Install"
6. Grant permissions

#### Via Android Studio
1. Connect phone
2. Android Studio > Run > Run 'app'
3. Select device from list
4. Click OK

---

## Testing Phase 4: Functional Testing

### Test Case 1: App Launch & Permissions
```
STEPS:
1. Tap CardioSentinel app icon
2. App should launch
3. Permission dialog should appear
4. Tap "Allow" for Health permissions

EXPECTED:
✓ App loads without crashes
✓ Permission prompts appear
✓ No popup errors
✓ All permissions granted
```

### Test Case 2: Dashboard Metrics Display
```
STEPS:
1. Wait 10 seconds after launch
2. View Dashboard screen
3. Check all 7 metric cards are visible

EXPECTED:
✓ Heart Rate: shows beats/min (50-120 typical)
✓ SpO2: shows percentage (95-100 typical)
✓ Steps: shows number (0 or more from today)
✓ Stress: shows percentage (0-100)
✓ Skin Temperature: shows °C (30-37 typical)
✓ AQI: shows index (varies by location)
✓ Blood Pressure: shows Systolic/Diastolic (110/70 typical)
```

### Test Case 3: Manual Sync
```
STEPS:
1. Tap "Sync Now" button on dashboard
2. Wait 3-5 seconds
3. Check if metrics have been updated

EXPECTED:
✓ Button shows "Syncing..." during operation
✓ Connection indicator shows connected/syncing
✓ No error messages appear
✓ Metrics display updated timestamp
✓ "Synced just now" message appears
```

### Test Case 4: Backend Connection
```
STEPS:
1. Open Dashboard
2. Check connection status indicator (top right)
3. Verify timestamp is recent (< 30 seconds)

EXPECTED:
✓ Green dot indicates connected
✓ Status text shows "Connected" or "Syncing"
✓ No "Offline" state unless network is disabled
✓ Attempts reconnect automatically
```

### Test Case 5: History Screen
```
STEPS:
1. Tap "View History" button
2. Scroll through historical data
3. Check timestamps and metric values

EXPECTED:
✓ Historical data displays with timestamps
✓ Multiple readings visible (if data exists)
✓ Values are sensible (within expected ranges)
✓ No scroll lag or performance issues
```

### Test Case 6: Network Resilience
```
STEPS:
1. Enable airplane mode
2. Tap "Sync Now" - should fail gracefully
3. Disable airplane mode
4. App should auto-reconnect within 30 seconds

EXPECTED:
✓ Error message appears (but no crash)
✓ Connection status shows "Offline"
✓ App auto-retries connection
✓ Once connected, metrics resume updating
```

### Test Case 7: Samsung Health Integration
```
STEPS:
1. Open Samsung Health app (on watch or phone
2. Record some activity (walk, manual HR entry)
3. Return to CardioSentinel
4. Wait 30 seconds
5. Check Dashboard for updated values

EXPECTED:
✓ New data from Samsung Health appears
✓ Timestamp is current
✓ Values match Samsung Health accuracy
```

### Test Case 8: Google Fit Fallback
```
STEPS (Only if Samsung Health unavailable):
1. Force-close Samsung Health app
2. Return to CardioSentinel
3. App should switch to Google Fit
4. Metrics should still display (if Google Fit has data)

EXPECTED:
✓ App detects Samsung Health unavailable
✓ Auto-switches to Google Fit
✓ Displays fallback message or continues normally
✓ No crash on provider switch
```

---

## Performance Metrics

### Expected Performance

**App Launch Time**: 2-5 seconds
- First: Cold start ~5s
- Subsequent: Warm start ~2s

**Data Sync Time**: 3-5 seconds
- Local data fetch: 1-2s
- Backend sync: 2-3s
- Total: 3-5s

**Memory Usage**: 150-250 MB
- Baseline: ~150 MB
- With charts loaded: ~200-250 MB

**Battery Impact**: 
- With sync every 30s: ~5-8% per hour
- With sync every 5 min: ~1-2% per hour

### Monitor Performance

```bash
# Check memory usage
adb shell dumpsys meminfo com.cardiosentinel.wearable

# Monitor CPU usage
adb shell dumpsys cpuinfo

# Check battery drain
adb shell dumpsys batterystats | grep -A 30 "App UID"

# View real-time performance
adb shell perfprofd
```

---

## Troubleshooting Deployment Issues

### Issue: "App crashes on launch"
**Solution:**
```bash
# Check logs
adb logcat | grep "cardisentinel"

# Look for:
# - Permission denied errors
# - Native library not found
# - Activity not found

# Fix: Uninstall and reinstall
adb uninstall com.cardiosentinel.wearable
adb install -r app-release.apk
```

### Issue: "Health permissions denied"
**Solution:**
1. Settings > Apps > CardioSentinel > Permissions
2. Enable: Health Connect, Location
3. Restart app
4. Grant permissions again

### Issue: "No metrics displaying (showing 0 or N/A)"
**Solution:**
```bash
# Check Samsung Health data availability
adb shell dumpsys health_connect

# Check if health data exists
adb shell am start -n com.sec.android.app.shealth/.MainActivity

# Ensure watch is synced and has data

# Restart health services
adb shell am force-stop com.sec.android.app.shealth
adb shell am start -n com.sec.android.app.shealth/.MainActivity
```

### Issue: "Cannot connect to backend"
**Solution:**
1. Verify backend is running: `curl http://localhost:5000/api/wearable/health`
2. Check backend URL in `app.json`
3. Verify network connectivity: `ping 8.8.8.8`
4. Check firewall settings
5. On emulator: Use `http://10.0.2.2:5000` instead of localhost

### Issue: "App keeps crashing on sync"
**Solution:**
```bash
# View detailed crash logs
adb logcat *:E | grep -i "java"

# Check backend logs for API errors
tail -f backend/logs/error.log

# Verify MongoDB connection
mongosh "mongodb://localhost:27017/cardioDB"
```

### Issue: "APK installation fails"
**Solution:**
```bash
# Check device storage
adb shell df -h

# Force uninstall previous version
adb uninstall com.cardiosentinel.wearable

# Install with forced override
adb install -r -d app-release.apk
```

---

## Post-Deployment Checklist

- [ ] APK successfully built without errors
- [ ] App installs on target Android device
- [ ] App launches without crashes
- [ ] All 7 metrics display with valid data
- [ ] Manual sync to backend works
- [ ] Auto-sync every 30 seconds confirmed
- [ ] History screen displays past data
- [ ] Device offline mode handled gracefully
- [ ] Connection status indicator accurate
- [ ] Samsung Health integration confirmed
- [ ] Backend API receiving data (check MongoDB)
- [ ] Dashboard shows real-time updates via WebSocket
- [ ] No error messages in logs
- [ ] Battery drain is acceptable
- [ ] Performance is smooth (no lag)

---

## Deployment Statistics

**Build Sizes:**
- Debug APK: 180-200 MB
- Release APK: 150-170 MB
- After proguard optimization: 120-140 MB

**Installation Size:**
- On device: 200-250 MB (unpacked)

**Supported Android Versions:**
- Minimum: API 24 (Android 7.0)
- Target: API 34 (Android 14)
- Tested: API 31-34

**Device Compatibility:**
- Primary: Samsung Galaxy Watch 4+
- Secondary: Any Android watch with Google Fit
- Phones: Any device API 24+

---

## Rollback Procedure

If issues arise after deployment:

```bash
# Stop the app
adb shell am force-stop com.cardiosentinel.wearable

# Uninstall APK
adb uninstall com.cardiosentinel.wearable

# Install previous working version
adb install -r app-release-backup.apk
```

---

## Support & Escalation

**Level 1: Self-Help**
1. Check logs: `adb logcat`
2. Restart app
3. Try on different device
4. Check internet connection

**Level 2: Diagnostics**
1. Share crash logs
2. Device specifications
3. Steps to reproduce
4. Backend logs

**Level 3: Development**
- Debug on emulator
- Rebuild from source
- Check git history for changes

---

## Documentation References

- [APK Build Guide](./APK_BUILD_GUIDE.md) - Detailed build instructions
- [README.md](./README.md) - Project overview and features
- [Backend API](../backend/routes/mobileWearableSync.js) - API endpoint documentation

---

Generated: April 2026
Version: 1.0.0
Last Updated: Current
