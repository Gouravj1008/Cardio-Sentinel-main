# CardioSentinel Wearable Mobile App

A React Native Expo app that collects live wearable data from Samsung Galaxy Watch 4 and syncs it to the CardioSentinel backend in real-time.

## Features

- **Live Wearable Data Collection**
  - Heart Rate monitoring
  - SpO2 (Blood Oxygen) tracking
  - Step counting
  - Blood Pressure monitoring
  - Skin Temperature tracking
  - Stress Level analysis
  - Air Quality Index (AQI)

- **Real-Time Sync**
  - Automatic sync every 30 seconds
  - Manual sync capability
  - Backend connection status indicator
  - Offline data caching

- **Data Visualization**
  - Live metrics display with status indicators
  - 24-hour heart rate trend chart
  - Historical data browsing
  - Timestamp tracking

- **Multi-Device Support**
  - Samsung Health integration (Galaxy Watch 4)
  - Google Fit fallback (Android)
  - HealthKit support (iOS)

## Project Structure

```
wearable-mobile-app/
├── App.js                          # Main app entry point
├── app.json                        # Expo configuration
├── package.json                    # Dependencies
├── src/
│   ├── screens/
│   │   ├── DashboardScreen.js     # Main live metrics view
│   │   └── HistoryScreen.js        # Historical data view
│   ├── components/
│   │   ├── MetricCard.js           # Individual metric display
│   │   ├── ConnectionStatus.js     # Backend connection indicator
│   │   └── LineChart.js            # Heart rate trend chart
│   ├── services/
│   │   ├── SamsungHealthService.js # Samsung Health API integration
│   │   ├── GoogleFitService.js     # Google Fit API integration
│   │   └── WearableAPIService.js   # Backend communication
│   ├── context/
│   │   └── WearableContext.js      # Global state management
│   └── utils/
│       └── helpers.js             # Utility functions
└── assets/                         # App icons and images
```

## Prerequisites

- Node.js 16+ and npm
- Expo CLI: `npm install -g expo-cli`
- EAS CLI (for APK building): `npm install -g eas-cli`
- Android Studio (for APK generation)
- A Galaxy Watch 4 or other Wear OS device

## Installation & Setup

### 1. Install Dependencies

```bash
cd wearable-mobile-app
npm install
```

### 2. Configure Backend URL

Edit `app.json` and set your backend API URL:

```json
"extra": {
  "apiUrl": "http://your-backend-url:5000"
}
```

### 3. Run Development Server

```bash
npm start
```

Then:
- Press `a` for Android emulator
- Press `i` for iOS simulator
- Scan QR code with Expo Go app on physical device

## Building APK

### Using EAS (Recommended)

#### First-time setup:
```bash
eas login
eas build:configure
```

#### Build APK:
```bash
eas build --platform android --local
```

### Manual Build with Android Studio

```bash
npm run prebuild    # Generates native Android code
npm run build:android  # Builds APK
```

The APK will be generated in `android/app/build/outputs/apk/`

## Backend Integration

The app expects these backend endpoints:

### Sync Wearable Data
```
POST /api/wearable/sync
Headers: Authorization: Bearer {token}
Body: {
  patientId: string,
  metrics: {
    heartRate: number,
    spo2: number,
    steps: number,
    stress: number,
    aqi: number,
    skinTemp: number,
    bp: { systolic: number, diastolic: number }
  },
  timestamp: ISO8601 string
}
```

### Get History
```
GET /api/wearable/history/{patientId}?limit=100
Headers: Authorization: Bearer {token}
```

### Get Latest Data
```
GET /api/wearable/latest/{patientId}
Headers: Authorization: Bearer {token}
```

### Get Trend (24h)
```
GET /api/wearable/trend/{patientId}
Headers: Authorization: Bearer {token}
```

### Get Anomalies
```
GET /api/wearable/anomalies/{patientId}
Headers: Authorization: Bearer {token}
```

## Data Sync Flow

1. **Initialization**: App requests health permissions and initializes Samsung Health/Google Fit
2. **Polling**: Every 30 seconds, the app fetches latest wearable data
3. **Enrichment**: Calculates stress from heart rate variability and fetches current AQI
4. **Sync**: Sends data to backend via REST API
5. **Display**: Updates UI with live metrics
6. **Cache**: Local caching for offline support

## Live Data Sources

### Samsung Health (Galaxy Watch 4)
- Heart Rate: Real-time sensor data
- Steps: Motion tracking
- Blood Pressure: Manual measurements from health app
- Temperature: Device sensor or connected device
- SpO2: Health monitoring feature (if available)

### Google Fit (Fallback)
- Heart Rate: Connected device data
- Steps: Motion tracking
- Blood Oxygen: Supported devices
- Temperature: Compatible wearables

## Troubleshooting

### "Backend not connected"
- Verify backend is running on the configured URL
- Check network connectivity
- Ensure IP address is correct (not localhost on device)

### No heart rate data
- Ensure Samsung Health app is installed
- Grant all health permissions
- Wear the Galaxy Watch 4 correctly

### APK won't install
- Ensure minimum Android 11
- Clear app data if reinstalling
- Check device storage

### Permissions denied
- Grant all requested permissions manually in Settings
- Reinstall the app if permissions were previously denied

## Advanced Configuration

### Auto-Sync Interval
Edit `WearableContext.js` to change sync frequency:
```javascript
const interval = setInterval(async () => {
  // Change 30000 (30 seconds) to desired interval
}, 30000);
```

### Anomaly Thresholds
Modify `DashboardScreen.js` metric card conditions:
```javascript
status={wearableData.heartRate > 100 ? 'alert' : 'normal'}
```

### Stress Calculation
The app calculates stress using Heart Rate Variability (HRV):
```javascript
const stressScore = Math.max(0, Math.min(100, 100 - hrv * 5));
```

## Performance Optimization

- Data is cached locally for 5 minutes to reduce API calls
- Images and components are optimized for mobile
- Auto-sync runs in the background without blocking UI
- Historical data is paginated (100 records per request)

## Security Considerations

- Store JWT tokens securely in AsyncStorage
- Use HTTPS for production backend
- Validate all user input
- Implement proper authentication
- Encrypt sensitive data at rest

## Contributing

1. Create a feature branch
2. Make your changes
3. Test thoroughly
4. Submit a pull request

## License

MIT

## Support

For issues or questions, please open an issue on the project repository.
