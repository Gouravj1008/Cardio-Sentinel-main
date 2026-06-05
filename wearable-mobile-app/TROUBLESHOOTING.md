# CardioSentinel Wearable App - Troubleshooting Guide

## Common Issues & Solutions

This guide provides solutions for the most common problems encountered during setup, building, and deploying the CardioSentinel Wearable Mobile App.

---

## Installation & Setup Issues

### ❌ Issue: "npm: command not found"

**Symptoms:**
```
bash: npm: command not found
```

**Solutions:**

1. **Install Node.js**
   - Download: https://nodejs.org/ (v14 LTS or later)
   - Windows: Run installer, add to PATH
   - macOS: `brew install node`
   - Linux: `sudo apt-get install nodejs npm`

2. **Verify Installation**
   ```bash
   node --version
   npm --version
   ```

3. **Update npm**
   ```bash
   npm install -g npm@latest
   ```

---

### ❌ Issue: "expo: command not found"

**Symptoms:**
```
bash: expo: command not found
expo: command not found
```

**Solutions:**

1. **Install Expo CLI**
   ```bash
   npm install -g expo-cli
   ```

2. **Verify Installation**
   ```bash
   expo --version
   ```

3. **Fix PATH (if still not found)**
   ```bash
   # macOS/Linux
   echo "export PATH=$PATH:~/.npm/_npx:$(npm bin -g)" >> ~/.bashrc
   source ~/.bashrc
   
   # Windows (PowerShell as Administrator)
   [Environment]::SetEnvironmentVariable("Path", $env:Path + ";$env:APPDATA\npm", "User")
   ```

---

### ❌ Issue: "eas: command not found"

**Symptoms:**
```
bash: eas: command not found
eas: command not found
```

**Solutions:**

1. **Install EAS CLI**
   ```bash
   npm install -g eas-cli
   ```

2. **Verify Installation**
   ```bash
   eas --version
   ```

3. **Login to EAS**
   ```bash
   eas login
   ```

---

### ❌ Issue: "npm install fails with permission error"

**Symptoms:**
```
npm ERR! code EACCES
npm ERR! syscall mkdir
npm ERR! path /usr/local/lib/node_modules
npm ERR! errno -13
```

**Solutions:**

1. **Use sudo (temporary)**
   ```bash
   sudo npm install -g expo-cli
   ```

2. **Fix npm permissions (permanent)**
   ```bash
   mkdir ~/.npm-global
   npm config set prefix '~/.npm-global'
   export PATH=~/.npm-global/bin:$PATH
   echo 'export PATH=~/.npm-global/bin:$PATH' >> ~/.bashrc
   source ~/.bashrc
   ```

3. **Windows: Run as Administrator**
   - Right-click PowerShell/CMD
   - Select "Run as Administrator"

---

### ❌ Issue: "Could not connect to development server"

**Symptoms:**
```
Error: Could not connect to development server
Connection refused
ECONNREFUSED
```

**Solutions:**

1. **Verify Backend is Running**
   ```bash
   # Windows
   netstat -ano | findstr :5000
   
   # macOS/Linux
   lsof -i :5000
   ```

2. **Check Backend Service**
   ```bash
   # Navigate to backend directory
   cd ../backend
   
   # Verify server.js exists
   ls -la server.js
   
   # Start backend
   npm start
   ```

3. **Verify API URL Configuration**
   - File: `app.json`
   - Check: `extra.apiUrl` points to correct backend

4. **Network Connectivity**
   ```bash
   # Ping backend
   ping localhost
   curl http://localhost:5000/api/wearable/health
   ```

---

## Build Issues

### ❌ Issue: "Build script fails with module not found"

**Symptoms:**
```
Module not found: './routes/mobileWearableSync'
Cannot find module 'react-native-health'
```

**Solutions:**

1. **Reinstall Dependencies**
   ```bash
   cd wearable-mobile-app
   rm -rf node_modules package-lock.json
   npm install
   ```

2. **Clear npm Cache**
   ```bash
   npm cache clean --force
   npm install
   ```

3. **Check File Exists**
   ```bash
   # Windows
   dir src\services\
   dir ..\backend\routes\
   
   # macOS/Linux
   ls -la src/services/
   ls -la ../backend/routes/
   ```

---

### ❌ Issue: "Prebuild fails - native code generation error"

**Symptoms:**
```
Prebuild process failed
Error generating native code
pod install failed (iOS)
```

**Solutions:**

1. **Clean and Retry**
   ```bash
   rm -rf android ios
   npm run prebuild
   ```

2. **Update Expo CLI**
   ```bash
   npm install -g expo-cli@latest
   ```

3. **Check Node Version**
   ```bash
   node --version
   # Should be 14.x or later
   ```

---

### ❌ Issue: "EAS login fails"

**Symptoms:**
```
Error: Not authenticated
eas whoami returns error
```

**Solutions:**

1. **Create Expo Account**
   - Visit https://expo.dev
   - Sign up for free account

2. **Login with Credentials**
   ```bash
   eas logout
   eas login
   # Enter email and password when prompted
   ```

3. **Verify Login**
   ```bash
   eas whoami
   ```

4. **Clear Credentials Cache**
   ```bash
   rm ~/.expo/credentials.json
   eas login
   ```

---

### ❌ Issue: "EAS build fails with network error"

**Symptoms:**
```
Error: Network request failed
Timeout waiting for build
Failed to upload build
```

**Solutions:**

1. **Check Internet Connection**
   ```bash
   ping google.com
   # Should respond successfully
   ```

2. **Try Local Build Instead**
   ```bash
   ./build-apk.ps1 -Method local  # Windows
   ./build-apk.sh --method local   # macOS/Linux
   ```

3. **Retry EAS Build**
   ```bash
   eas build --platform android --clear-cache
   ```

4. **Check Network Proxy**
   ```bash
   npm config get proxy
   npm config get https-proxy
   # If set, may need to clear:
   npm config delete proxy
   npm config delete https-proxy
   ```

---

### ❌ Issue: "Gradle build fails - build tools version error"

**Symptoms:**
```
ERROR: Failed to find Build Tools revision XX.0.0
Gradle sync failed
```

**Solutions:**

1. **Install Android SDK Build Tools**
   ```bash
   # Using Android Studio
   - Open Android Studio
   - Tools > SDK Manager
   - SDK Tools tab
   - Install "Android SDK Build-Tools 34"
   ```

2. **Update gradle.properties**
   ```bash
   # File: android/gradle.properties
   com.android.tools.build:gradle=8.0.0
   ```

3. **Clean Gradle**
   ```bash
   cd android
   ./gradlew clean
   ./gradlew assembleRelease
   ```

---

### ❌ Issue: "Gradle build fails - Java version error"

**Symptoms:**
```
ERROR: Unsupported class-file format
Compilation failed: requires Java 11
```

**Solutions:**

1. **Check Java Version**
   ```bash
   java -version
   javac -version
   # Should be 11 or later
   ```

2. **Install Java 11+**
   - Windows: https://adoptopenjdk.net/
   - macOS: `brew install openjdk@11`
   - Linux: `sudo apt-get install openjdk-11-jdk`

3. **Set JAVA_HOME**
   ```bash
   # Windows
   set JAVA_HOME=C:\Program Files\Java\jdk-11
   
   # macOS/Linux
   export JAVA_HOME=$(/usr/libexec/java_home -v 11)
   echo 'export JAVA_HOME=$(/usr/libexec/java_home -v 11)' >> ~/.bashrc
   ```

---

### ❌ Issue: "Out of memory during build"

**Symptoms:**
```
ERROR: Out of memory
Gradle daemon out of memory
java.lang.OutOfMemoryError: Java heap space
```

**Solutions:**

1. **Increase Gradle Memory**
   ```bash
   # File: android/gradle.properties
   org.gradle.jvmargs=-Xmx4096m -XX:MaxPermSize=1024m
   ```

2. **Restart Gradle Daemon**
   ```bash
   cd android
   ./gradlew --stop
   ./gradlew assembleRelease
   ```

3. **Close Other Applications**
   - Free up system RAM
   - Close IDE, browsers, etc.

---

## Runtime Issues

### ❌ Issue: "App crashes on launch"

**Symptoms:**
```
App force closes immediately
No error message
Blank white screen appears then closes
```

**Solutions:**

1. **Check Logcat for Details**
   ```bash
   adb logcat | grep -i "error\|exception\|fatal"
   ```

2. **Check Permission Denial**
   ```bash
   adb logcat | grep -i "permission"
   # Grant missing permissions in Settings
   ```

3. **Uninstall and Reinstall**
   ```bash
   adb uninstall com.cardiosentinel.wearable
   adb install -r app-release.apk
   ```

4. **Check App.json Syntax**
   - Open `app.json`
   - Validate JSON format (use online JSON validator)
   - Check all required fields present

---

### ❌ Issue: "Health permissions dialog doesn't appear"

**Symptoms:**
```
App launches but no permission prompt
Metrics show N/A or 0
```

**Solutions:**

1. **Grant Permissions Manually**
   ```
   Settings > Apps > CardioSentinel Wearable
   Permissions > Grant Health Connect, Location
   ```

2. **Reinstall with Permission Reset**
   ```bash
   adb uninstall com.cardiosentinel.wearable
   adb install app-release.apk
   ```

3. **Check Samsung Health Installation**
   ```
   Settings > Apps
   Search "Samsung Health"
   Ensure installed and up-to-date
   ```

4. **Force Permission Prompt**
   ```javascript
   // In WearableContext.js, uncomment:
   // await SamsungHealthService.requestPermissions();
   ```

---

### ❌ Issue: "No health data displaying"

**Symptoms:**
```
All metrics show 0 or N/A
Dashboard displays but no data
```

**Solutions:**

1. **Verify Samsung Health Has Data**
   ```
   Open Samsung Health app
   Check if metrics are collecting
   Record manual data if needed (e.g., walk, HR entry)
   ```

2. **Check Logs for Data Fetch Errors**
   ```bash
   adb logcat | grep -i "health\|wearable\|data"
   ```

3. **Restart Health Services**
   ```bash
   # Force stop and restart Samsung Health
   adb shell am force-stop com.sec.android.app.shealth
   # Wait 5 seconds
   adb shell am start -n com.sec.android.app.shealth/.MainActivity
   ```

4. **Check Device Time Synchronization**
   ```
   Settings > About > System > Date & Time
   Ensure date/time is correct
   ```

---

### ❌ Issue: "Backend connection always fails"

**Symptoms:**
```
Connection status shows "Offline"
Cannot sync data
API requests timeout
```

**Solutions:**

1. **Verify Backend is Running**
   ```bash
   # Check if server listening on port 5000
   netstat -an | grep 5000
   
   # Or check MongoDB
   mongosh
   ```

2. **Check Backend API Health**
   ```bash
   curl http://localhost:5000/api/wearable/health
   # Should return: { "success": true, "status": "ok" }
   ```

3. **Verify API URL in App**
   - File: `app.json`
   - Check: `extra.apiUrl` is correct
   - For emulator: Use `http://10.0.2.2:5000`
   - For physical device: Use actual backend IP

4. **Check Firewall**
   ```bash
   # Windows
   netsh advfirewall show allprofiles
   
   # macOS
   sudo defaults read /Library/Preferences/com.apple.alf plist
   
   # Linux
   sudo ufw status
   ```

5. **Test Network Connectivity**
   ```bash
   ping backend-server-ip
   curl http://backend-server-ip:5000/api/wearable/health
   ```

---

### ❌ Issue: "Sync takes too long or hangs"

**Symptoms:**
```
Sync button shows "Syncing..." indefinitely
Request timeout after 30+ seconds
```

**Solutions:**

1. **Check Backend Response Time**
   ```bash
   time curl http://localhost:5000/api/wearable/health
   # Should complete in < 1 second
   ```

2. **Check MongoDB Connection**
   ```bash
   # Verify MongoDB is running
   mongosh --version
   
   # Check connection
   mongosh "mongodb://localhost:27017"
   ```

3. **Reduce Data Volume**
   - Sync fewer days of history
   - Adjust in `WearableContext.js`:
   ```javascript
   const HISTORY_DAYS = 7; // Reduce to 1 or 3
   ```

4. **Increase Timeout**
   - Edit `WearableAPIService.js`:
   ```javascript
   // axios.defaults.timeout = 5000; // Increase to 10000
   ```

---

### ❌ Issue: "App constantly reconnecting (sync loop)"

**Symptoms:**
```
"Syncing..." indicator never stabilizes
Connection status flickering
Network requests repeating rapidly
```

**Solutions:**

1. **Increase Sync Interval**
   - Edit `WearableContext.js`:
   ```javascript
   const SYNC_INTERVAL = 30000; // Increase to 60000
   ```

2. **Reduce Sync Retries**
   ```javascript
   const MAX_RETRIES = 3; // Reduce from 5
   ```

3. **Check Network Stability**
   ```bash
   ping -c 10 8.8.8.8
   # Should have 0% packet loss
   ```

4. **Disable Auto-Retry Temporarily**
   - Comment out retry logic in `WearableContext.js`
   - Test manual sync instead

---

## Data & Storage Issues

### ❌ Issue: "Insufficient storage space"

**Symptoms:**
```
Cannot install APK
Build fails with storage error
```

**Solutions:**

1. **Check Device Storage**
   ```bash
   adb shell df -h
   # Check free space, need at least 500MB
   ```

2. **Free Up Space**
   ```bash
   # Clear app cache
   adb shell pm clear com.cardiosentinel.wearable
   
   # Clear old files
   adb shell rm -r /sdcard/Download/*.apk
   ```

3. **Reduce APK Size**
   - Enable ProGuard in `android/app/build.gradle`
   - Build release APK instead of debug

---

### ❌ Issue: "Data not persisting (cache empty)"

**Symptoms:**
```
App closes, reopens with empty data
History shows no past readings
```

**Solutions:**

1. **Check AsyncStorage Permissions**
   ```
   Permissions > Storage - must be granted
   ```

2. **Verify Backend is Saving**
   ```bash
   # Check MongoDB for data
   mongosh
   > use cardioDB
   > db.wearableData.find().limit(5)
   ```

3. **Check Local Cache TTL**
   - Edit `WearableContext.js`
   - Look for: `CACHE_TTL = 300000` (5 minutes)
   - Cache may have expired

---

## Performance Issues

### ❌ Issue: "App is slow or freezes"

**Symptoms:**
```
High memory usage (> 300MB)
Scroll lag in History screen
Buttons unresponsive
```

**Solutions:**

1. **Monitor Memory Usage**
   ```bash
   adb shell dumpsys meminfo com.cardiosentinel.wearable
   ```

2. **Reduce Chart Data Points**
   - Edit `LineChart.js`
   - Limit data array to 24 points (not 144)

3. **Disable Animations**
   - Edit component files
   - Remove `Animated` components if not essential

4. **Optimize Image Assets**
   - Ensure all images are < 100KB
   - Use appropriate formats (PNG/WebP)

---

## Certificate & Signing Issues

### ❌ Issue: "APK is unsigned or invalid signature"

**Symptoms:**
```
Cannot install: "App not installed - invalid signature"
Build tools rejected APK
```

**Solutions:**

1. **Create Debug Keystore (for testing)**
   ```bash
   # Already created by Expo, but if needed:
   keytool -genkey -v -keystore debug.keystore \
     -keyalg RSA -keysize 2048 -validity 10000 \
     -alias androiddebugkey
   ```

2. **Create Release Keystore (for production)**
   ```bash
   keytool -genkey -v -keystore release.keystore \
     -keyalg RSA -keysize 2048 -validity 9125 \
     -alias cardio-sentinel
   ```

3. **Sign APK Manually**
   ```bash
   jarsigner -verbose -sigalg SHA1withRSA \
     -digestalg SHA1 \
     -keystore release.keystore \
     app-release.apk cardio-sentinel
   
   zipalign -v 4 app-release.apk app-release-aligned.apk
   ```

---

## Development vs Production Issues

### ❌ Issue: "Works in emulator but fails on physical device"

**Symptoms:**
```
Emulator runs fine
Real device crashes or has no data
```

**Solutions:**

1. **Check API URL for Production**
   - Emulator: `http://10.0.2.2:5000`
   - Device: Use actual IP/hostname of backend server

2. **Verify Permissions on Device**
   ```
   Settings > Apps > CardioSentinel
   Permissions > Grant all needed permissions
   ```

3. **Check Samsung Health on Device**
   ```
   Play Store > Galaxy Wearable
   Install and configure for your watch
   ```

4. **Test Network Connectivity**
   ```
   WiFi > Settings > Forget & Reconnect
   Or use mobile data if on different network
   ```

---

### ❌ Issue: "Works on device but fails on second device"

**Symptoms:**
```
First device works perfectly
Second device crashes or shows different errors
```

**Solutions:**

1. **Check Backend Data Model Compatibility**
   ```bash
   # Ensure backend handles multiple patients
   mongosh
   > db.wearableData.findOne({})
   # Should have patientId field
   ```

2. **Verify Unique Patient IDs**
   ```javascript
   // Check WearableContext.js
   // Ensure each device sends unique patientId
   ```

3. **Check Permissions on Second Device**
   - Grant all required permissions
   - Install Samsung Health / Google Fit

4. **Backend Configuration**
   - Verify MongoDB is not filtering by single user
   - Check mobileWearableSync.js for multi-user support

---

## Backend Integration Issues

### ❌ Issue: "Backend route not found (404 error)"

**Symptoms:**
```
Error: 404 Not Found on /api/wearable/sync
Backend returns 404 for all wearable endpoints
```

**Solutions:**

1. **Verify Route Registration**
   - File: `backend/server.js`
   - Check: `app.use('/api/wearable', require('./routes/mobileWearableSync'));`
   - Must be present

2. **Check Route File Exists**
   ```bash
   ls -la backend/routes/mobileWearableSync.js
   # Should exist and have content
   ```

3. **Restart Backend Server**
   ```bash
   # Stop server (Ctrl+C)
   npm start
   # Should see: "Wearable routes registered"
   ```

4. **Check Server Logs**
   ```bash
   npm start 2>&1 | grep -i "wearable\|error\|route"
   ```

---

### ❌ Issue: "MongoDB connection fails"

**Symptoms:**
```
Backend cannot connect to MongoDB
Data not saved to database
Connection refused error
```

**Solutions:**

1. **Verify MongoDB is Running**
   ```bash
   mongosh --version
   mongosh "mongodb://localhost:27017"
   # Should connect successfully
   ```

2. **Start MongoDB**
   ```bash
   # macOS
   brew services start mongodb-community
   
   # Linux
   sudo systemctl start mongod
   
   # Windows
   net start MongoDB
   ```

3. **Check Connection String**
   - File: `backend/server.js` or `.env`
   - Default: `mongodb://localhost:27017`
   - Verify IP/port/credentials if using remote DB

4. **Create Database**
   ```bash
   mongosh
   > db.createCollection("wearableData")
   ```

---

## Final Troubleshooting Steps

If none of the above solutions work:

1. **Collect Full Logs**
   ```bash
   # App logs
   adb logcat > app-crash.log 2>&1
   
   # Build logs
   npm start 2>&1 > build.log
   
   # Backend logs
   tail -200f backend/logs/error.log > backend.log
   ```

2. **Check System Requirements**
   ```bash
   node --version        # Should be 14+
   npm --version         # Should be 6+
   expo --version        # Should be latest
   java -version         # Should be 11+
   ```

3. **Try Clean Installation**
   ```bash
   # Backup any important files
   rm -rf node_modules package-lock.json android ios
   npm cache clean --force
   npm install
   npm run prebuild
   ```

4. **Consult Documentation**
   - [README.md](./README.md)
   - [APK_BUILD_GUIDE.md](./APK_BUILD_GUIDE.md)
   - [DEPLOYMENT_TESTING_GUIDE.md](./DEPLOYMENT_TESTING_GUIDE.md)

---

## Getting Help

If issues persist:

1. **Check Existing Issues**
   - GitHub Issues (if repository is public)
   - Stack Overflow (search error message)

2. **Provide Details**
   - Full error message and stack trace
   - Device model and Android version
   - Steps to reproduce
   - Relevant log files

3. **Contact Support**
   - Include `app-crash.log` and `build.log`
   - Specify: OS, Node version, Android version
   - Describe: Expected vs actual behavior

---

## Prevention Tips

✓ **Always keep dependencies updated**
```bash
npm update
```

✓ **Test on multiple devices**
- Different Android versions
- Different device types (phone, watch, tablet)

✓ **Monitor logs regularly**
```bash
adb logcat | grep -i "error\|warning"
```

✓ **Use version control**
```bash
git commit -m "Working build version X.Y.Z"
```

✓ **Backup working configurations**
```bash
cp app.json app.json.backup
cp package.json package.json.backup
```

---

Generated: April 2026
Version: 1.0.0
Last Updated: Current
