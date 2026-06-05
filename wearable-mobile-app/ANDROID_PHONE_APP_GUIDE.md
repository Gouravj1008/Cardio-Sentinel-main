# CardioSentinel Android Phone App

This app is a real Android companion for your existing backend. It logs in as a patient, reads that patient's latest wearable records from MongoDB through the backend, listens for Socket.IO live updates, calculates a live heart-risk score, and can upload manual/test readings to prove database and app changes in real time.

## What It Connects To

- Backend health check: `GET /health`
- Login: `POST /api/auth/login`
- Latest wearable data: `GET /api/wearable/latest/:patientId`
- History: `GET /api/wearable/history/:patientId`
- Upload reading: `POST /api/wearable/sync`
- Live updates: Socket.IO events `wearable_update` and `telemetry_update`

Any watch company can be shown in this app if its data is written into your backend `wearabledatas` collection through the same wearable API shape. The phone app is backend-first: Samsung, Garmin, Apple, Fitbit, Amazfit, Noise, Boat, Fire-Boltt, or any custom device can appear as long as the backend receives the readings.

## Start Backend

From project root:

```powershell
cd backend
npm start
```

Check that this opens:

```text
http://localhost:5000/health
```

For a real Android phone, use your computer's LAN IPv4 address, not `localhost`.

Find it:

```powershell
ipconfig
```

Use the IPv4 address from your Wi-Fi adapter, for example:

```text
http://192.168.1.25:5000
```

Your phone and computer must be on the same Wi-Fi network.

## Run On Android Phone With Expo

```powershell
cd E:\cardio-sentinel-main\wearable-mobile-app
npm start
```

Then:

1. Install **Expo Go** from Play Store.
2. Scan the QR code.
3. In the app login screen, set Backend URL to your computer LAN URL, for example `http://192.168.1.25:5000`.
4. Login with a patient account, for example `patient@demo.com` / `password123` if seeded in the backend.

## Build APK

Use Node 20 LTS for Expo SDK 50. Node 24 caused a Windows Expo Metro shim error during production export on this machine.

```powershell
cd E:\cardio-sentinel-main\wearable-mobile-app\android
.\gradlew.bat assembleDebug
```

Expected APK path:

```text
E:\cardio-sentinel-main\wearable-mobile-app\android\app\build\outputs\apk\debug\app-debug.apk
```

Install on phone:

```powershell
adb install -r app\build\outputs\apk\debug\app-debug.apk
```

If `adb` is unavailable, copy the APK to your phone, open it, and allow install from unknown sources.

## Verify Real-Time Risk Changes

1. Open the app and login.
2. Confirm both status pills show:
   - `Backend: Connected`
   - `Live socket: Connected`
3. Tap **Sync Reading to Database**.
4. Open **View Database History** and confirm the new row appears.
5. Tap **Send High-Risk Test Reading**.
6. The risk card should move to a higher score and the latest vitals should update.

## Real Watch Data

For actual watch data, connect the watch vendor pipeline to your backend. The app will display it once the backend receives it.

Recommended backend payload:

```json
{
  "patientId": "USER_ID_FROM_LOGIN",
  "timestamp": "2026-06-04T18:00:00.000Z",
  "source": "garmin-watch",
  "metrics": {
    "heartRate": 88,
    "spo2": 97,
    "steps": 6500,
    "stress": 42,
    "skinTemp": 36.7,
    "bp": {
      "systolic": 124,
      "diastolic": 80
    }
  }
}
```

Send it to:

```text
POST /api/wearable/sync
```

with the patient's Bearer token.

## Accuracy Note

The app shows a live clinical-risk index from real-time vitals. It is not a medical diagnosis. Accuracy improves when the backend receives more real signals: heart rate, SpO2, blood pressure, stress/HRV, temperature, activity, historical baseline, age, gender, and known conditions.
