# Watch Simulator Setup Guide

## Overview

The Cardio Sentinel backend includes an authenticated watch simulator that sends realistic wearable data without hitting rate limits.

## Prerequisites

1. Backend server running: `node E:\cardio-sentinel-main\backend\server.js`
2. Database seeded with demo patient: `npm run seed`
3. MongoDB connection working (check backend logs)

## Default Demo Credentials

These are created by the seed script:
- **Email**: `patient@demo.com`
- **Password**: `password123`
- **Role**: Patient

## Step-by-Step Setup

### 1. Seed the Database (creates demo patient)

```bash
cd backend
npm run seed
```

**Expected output:**
```
✅ Seed data created successfully
```

This creates:
- Demo patient (patient@demo.com / password123)
- Test doctor (doctor@test.com / Doctor@123)
- Test admin (admin@test.com / Admin@123)

### 2. Start the Backend Server

```bash
cd backend
node server.js
# Or use the npm script:
npm start
```

**Expected output:**
```
Server & WebSocket running in development mode on port 5000
```

### 3. Run the Authenticated Simulator

In a new terminal:

```bash
cd backend
node scripts/watchSimulatorAuth.js
```

This uses defaults:
- Email: `patient@demo.com`
- Password: `password123`
- Device ID: `watch-authenticated-001`
- Interval: 5 seconds

**Expected output:**
```
═══════════════════════════════════════════════════════════
  Cardio Sentinel - Watch Simulator (authenticated)
═══════════════════════════════════════════════════════════
API Server: http://localhost:5000
Patient Email: patient@demo.com
Device ID: watch-authenticated-001
Update Interval: 5000ms
───────────────────────────────────────────────────────────

► Authenticating...
✓ Authentication successful
  Token: eyJhbGciOiJIUzI1NiIsI...
  Patient ID: 65a1b2c3d4e5f6a7b8c9...

▶ Simulator starting (sending every 5000ms)...

[13:45:22] ✓ Data sent (1)
[13:45:27] ✓ Data sent (2)
[13:45:32] ✓ Data sent (3)
```

## Custom Configuration

### Run with Different Credentials

```bash
# With specific patient email and password
node scripts/watchSimulatorAuth.js patient@test.com password deviceid interval

# Example:
node scripts/watchSimulatorAuth.js rahul@test.com Test@123 watch-01 3000
```

### Use Environment Variables

Add to `.env` file in backend directory:

```env
# Watch Simulator Demo Credentials
DEMO_PATIENT_EMAIL=patient@demo.com
DEMO_PATIENT_PASSWORD=password123
```

Then run without arguments:
```bash
node scripts/watchSimulatorAuth.js
```

### Enable Verbose Logging

```bash
VERBOSE=true node scripts/watchSimulatorAuth.js
```

This prints detailed vital signs for each update.

## Troubleshooting

### Error: "Cannot connect to http://localhost:5000"

**Solution**: Backend is not running. Start it first:
```bash
cd backend
node server.js
```

### Error: "Invalid credentials" (401)

**Solution**: Demo patient doesn't exist. Seed the database:
```bash
npm run seed
```

### Error: "Request failed with status code 429"

**Solution**: Rate limit exceeded. This shouldn't happen with the new simulator. If it does:
1. Wait 15 minutes (rate limit window)
2. Or check that authenticated simulator is being used (not old watch-simulator.js)

### Database Error on Seed

**Solution**: Check MongoDB connection. Verify `.env` has correct MONGODB_URI:
```env
MONGODB_URI=mongodb://localhost:27017/cardio-sentinel
# Or MongoDB Atlas:
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/cardio-sentinel
```

## Integration with Frontend

Once simulator is running, the frontend can receive live data in **Live Mode**:

1. Open frontend: `npm run dev` (from frontend directory)
2. Click heart → FUTURE_RISK_AI node
3. Click "Live Mode" button
4. Enter patient ID: `65a1b2c3d4e5f6a7b8c9...` (from simulator output)
5. Watch predictions update in real-time as data streams in

## Architecture

```
Watch Device (Simulator)
    ↓
    POST /api/wearable/ingest (with JWT token)
    ↓
    Backend validates token, saves data
    ↓
    Socket.IO broadcast: global_wearable_update
    ↓
    Frontend receives live data
    ↓
    Risk prediction updated automatically
```

## Rate Limiting Info

After the improvements, new limits are:

- **Global limit**: 500 requests per 15 minutes (applies to all endpoints)
- **Login limit**: 10 failed attempts per 15 minutes (successful logins don't count)
- **Registration limit**: 5 attempts per hour

The authenticated simulator respects these limits and will not trigger 429 errors.

## Next Steps

1. Frontend live mode tracking watch data in real-time
2. Add doctor dashboard to see patient wearable trends
3. Configure alerts when risk threshold exceeded
4. Export risk reports

## See Also

- [WEBSOCKET_WATCH_INTEGRATION.md](../WEBSOCKET_WATCH_INTEGRATION.md) - WebSocket architecture
- [backend/scripts/watchSimulatorAuth.js](./scripts/watchSimulatorAuth.js) - Simulator source
- [backend/utils/seed.js](./utils/seed.js) - Seed script source
