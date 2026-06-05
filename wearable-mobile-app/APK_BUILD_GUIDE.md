# CardioSentinel Wearable Mobile App - APK Build & Deployment Guide

## Complete APK Generation Guide

This guide provides step-by-step instructions to build and deploy the CardioSentinel Wearable Mobile App as a standalone Android APK.

---

## Prerequisites

### System Requirements
- **OS**: Windows, macOS, or Linux
- **RAM**: 8GB minimum (16GB recommended)
- **Storage**: 20GB free space for Android SDK and build tools
- **Java**: JDK 11+ installed

### Software Installation

#### 1. Node.js & npm
```bash
# Download from https://nodejs.org/ (LTS version recommended)
# Verify installation
node --version
npm --version
```

#### 2. Expo CLI
```bash
npm install -g expo-cli
expo --version
```

#### 3. EAS CLI (for managed builds)
```bash
npm install -g eas-cli
eas --version
```

#### 4. Android Studio (Optional, for local builds)
- Download: https://developer.android.com/studio
- Install Android SDK API 32+
- Create Android Virtual Device (AVD) or use physical device

---

## Method 1: Cloud Build with EAS (Recommended - Easiest)

### Step 1: Setup EAS Account

```bash
# Create free EAS account
eas login

# Verify login
eas whoami
```

### Step 2: Initialize EAS Project

```bash
cd wearable-mobile-app
eas build:configure
```

When prompted, select:
- Platform: Android
- Profile: Choose default settings

### Step 3: Build APK

For first-time build:
```bash
# Generate and submit APK to EAS cloud
eas build --platform android

# Follow the prompts and wait for build completion
```

For faster local builds:
```bash
eas build --platform android --local
```

### Step 4: Download APK

- Visit https://expo.dev/builds
- Find your build in the list
- Click "Download" to get the APK file

### Advantages
- No Android SDK installation needed
- Automatic signing and optimization
- Build on Expo's servers (faster)

---

## Method 2: Local Build with Prebuild

### Step 1: Install Dependencies

```bash
cd wearable-mobile-app
npm install
```

### Step 2: Generate Native Android Project

```bash
npm run prebuild
```

This creates the `android/` folder with native code.

### Step 3: Build APK Locally

```bash
cd android
# Build release APK
./gradlew assembleRelease

# Or debug APK
./gradlew assembleDebug
```

### Step 4: Find APK File

```
android/app/build/outputs/apk/release/app-release.apk
android/app/build/outputs/apk/debug/app-debug.apk
```

---

## Method 3: Android Studio GUI Build

### Step 1: Open in Android Studio

```bash
cd wearable-mobile-app
npm run prebuild
```

Then open `android/` folder in Android Studio

### Step 2: Configure Build Settings

- Select: "Build > Generate Signed Bundle / APK"
- Choose: APK
- Click Next

### Step 3: Create Keystore (for signed release)

- Select "Create new..." keystore
- Fill in details:
  - Key store path: `~/cardio-sentinel.keystore`
  - Password: (secure password)
  - Key alias: cardio-sentinel (or your choice)
  - Key password: (same as keystore or different)
  - Validity: 25 years

### Step 4: Choose Build Variants

- Module: `app`
- Flavor: None
- Build type: `release`

### Step 5: Build APK

Click "Finish" and wait for build completion.

APK location: `app/release/app-release.apk`

---

## Installation on Physical Device

### Prerequisites
- Android device with API 24+ (Android 7.0+)
- USB cable
- Developer mode enabled on device

### Enable Developer Mode (Android Device)

1. Settings > About phone
2. Tap "Build number" 7 times
3. Go back to Settings > Developer options
4. Enable "USB Debugging"

### Install APK via ADB

```bash
# Connect device via USB
# Verify connection
adb devices

# Install APK
adb install path/to/app-release.apk

# Or for upgrade
adb install -r path/to/app-release.apk
```

### Install via Android Studio

1. Connect device
2. Android Studio > Run > Run 'app'
3. Select your device
4. Click OK

### Install via File Transfer

1. Transfer APK to device
2. Open file manager
3. Tap APK file
4. Tap "Install"
5. Grant permissions

---

## Configuration Before Build

### Edit Backend URL

**File:** `app.json`

```json
{
  "expo": {
    "extra": {
      "apiUrl": "http://your-production-backend.com:5000"
    }
  }
}
```

### Samsung Health Permissions

**File:** `app.json`

Required permissions are already configured for:
- Health Connect
- Heart rate monitoring
- Steps tracking
- Blood pressure
- Temperature
- Blood oxygen

---

## Signing & Release Configuration

### Generate Release Keystore

```bash
# Generate keystore (one-time only)
keytool -genkey -v -keystore ~/cardio-sentinel.keystore \
  -keyalg RSA -keysize 2048 -validity 9125 \
  -alias cardio-sentinel

# Store password safely!
```

### Sign APK Manually

```bash
# Sign the APK
jarsigner -verbose -sigalg SHA1withRSA \
  -digestalg SHA1 \
  -keystore ~/cardio-sentinel.keystore \
  app-release-unsigned.apk cardio-sentinel

# Verify alignment
zipalign -v 4 app-release-unsigned.apk app-release-signed.apk
```

---

## Troubleshooting

### "Cannot find Android SDK"
```bash
# Set ANDROID_HOME environment variable
export ANDROID_HOME=~/Android/Sdk  # macOS/Linux
set ANDROID_HOME=%USERPROFILE%\AppData\Local\Android\Sdk  # Windows
```

### "Gradle build failed"
```bash
cd android
./gradlew clean
./gradlew assembleRelease
```

### "Insufficient permissions"
- Restart Android Studio as administrator (Windows)
- Check folder permissions
- Ensure gradle has write access

### "Health Connect API unavailable"
- Ensure Android 11+
- Install Health Connect app from Play Store
- Grant app permissions in Settings

### "Build stuck or timeout"
```bash
# Increase Gradle memory
export GRADLE_OPTS="-Xmx2048m -XX:MaxPermSize=512m"

# Or set in gradle.properties
org.gradle.jvmargs=-Xmx2048m
```

### "APK won't install on device"
- Check minimum API level (24+)
- Ensure device has enough storage
- Try uninstalling previous version: `adb uninstall com.cardiosentinel.wearable`
- Use `adb logcat` to see error details

---

## Distribution

### Publish to Google Play Store

1. Create Google Play Developer account ($25 one-time)
2. Prepare store listing (screenshots, description)
3. Upload APK to Play Store Console
4. Submit for review (2-3 hours)

### Direct APK Distribution

1. Host APK on secure server
2. Share download link with users
3. Users must enable "Install from unknown sources" in Settings

### Enterprise Distribution

For internal organization use:
- Host APK on company server
- Use Mobile Device Management (MDM) solution
- Distribute through enterprise app store

---

## APK File Details

**After successful build:**

- **File size**: ~150-250 MB
- **Minimum Android**: API 24 (Android 7.0)
- **Target Android**: API 34 (Android 14)
- **Architecture**: arm64-v8a (64-bit)
- **Signature**: Release-signed with keystore

---

## Version Management

### Update Version Number

**File:** `package.json` and `app.json`

```json
{
  "version": "1.0.1",
  "expo": {
    "version": "1.0.1"
  }
}
```

### Build New Version

```bash
# Increment version in both files, then:
eas build --platform android
```

---

## Performance Optimization

### Reduce APK Size

```bash
# Enable Proguard in android/app/build.gradle
android {
  buildTypes {
    release {
      minifyEnabled true
      shrinkResources true
    }
  }
}
```

### Monitor App Size

```bash
# Check APK contents
aapt dump badging app-release.apk
```

---

## Post-Deployment Checklist

- [ ] Backend URL configured correctly
- [ ] Samsung Health/Google Fit permissions working
- [ ] APK signed with release keystone
- [ ] Version number incremented
- [ ] Tested on physical device and emulator
- [ ] All features tested (data sync, history, etc.)
- [ ] Error handling working
- [ ] Offline mode working (local cache)
- [ ] APK uploaded to distribution platform
- [ ] Users notified of new version

---

## Support & Troubleshooting

For issues:
1. Check Android Studio logs
2. Run `adb logcat` to see device logs
3. Verify backend is running and accessible
4. Check network connectivity
5. Ensure all permissions are granted on device

---

## Additional Resources

- [Expo Documentation](https://docs.expo.dev)
- [Android Developer Guide](https://developer.android.com/docs)
- [EAS Build Documentation](https://docs.expo.dev/build/introduction/)
- [React Native Documentation](https://reactnative.dev/docs/getting-started)

---

Generated: April 2026
Version: 1.0.0
