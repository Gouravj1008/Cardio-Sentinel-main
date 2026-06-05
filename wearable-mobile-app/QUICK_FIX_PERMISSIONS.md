# APK BUILD - Quick Fix for Permission Issues

## Issue
E: drive has permission restrictions preventing npm operations.

## Solution 1: Copy to C: Drive and Build There (Fastest)

```powershell
# Copy mobile app to C: drive (better permissions)
Copy-Item -Path "e:\cardio-sentinel-main\wearable-mobile-app" -Destination "C:\cardio-mobile-app" -Recurse

# Navigate to C: drive
cd C:\cardio-mobile-app

# Install dependencies
npm install

# Start build (choose one):
# Option A: EAS Cloud Build (recommended)
eas login
eas build --platform android

# Option B: Local Gradle Build
npm run prebuild
npm run build:android

# Your APK will be at:
# android/app/build/outputs/apk/release/app-release-unsigned.apk
```

## Solution 2: Use Administrator PowerShell

```powershell
# Right-click PowerShell → Run as Administrator

cd e:\cardio-sentinel-main\wearable-mobile-app

npm install

# Then proceed with build commands
```

## Solution 3: Bypass npm with Pre-built Approach

If npm continues to fail, use the manual method:

```powershell
cd e:\cardio-sentinel-main\wearable-mobile-app

# Install Expo CLI globally
npm install -g expo-cli@latest

# Or install EAS CLI directly
npm install -g eas-cli@latest

# Then try build (these might work if globals are accessible)
expo prebuild --clean
expo build:android
```

## Solution 4: React Native CLI Direct Build

```powershell
npx react-native init cardio-mobile
cd cardio-mobile

# Copy our source files into it
copy src\* .\
copy App.js .\
copy app.json .\

# Build directly
npx react-native build-android
```

## Next Steps

**Recommended**: Try Solution 1 first (copy to C: drive) as it's the most reliable.

After building, you'll get an APK file that can be installed with:

```powershell
adb install -r app-release.apk
```

For detailed build instructions, see:
- [APK_BUILD_GUIDE.md](./APK_BUILD_GUIDE.md) - Complete guide
- [DEPLOYMENT_TESTING_GUIDE.md](./DEPLOYMENT_TESTING_GUIDE.md) - Testing guide

## Questions?

Check TROUBLESHOOTING.md for solutions to common build issues.

