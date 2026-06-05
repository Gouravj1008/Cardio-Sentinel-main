# CardioSentinel Auto Sync - MacroDroid Setup Guide

## 📱 Automatic Samsung Watch Data Sync (FREE)

### Step 1: Install Required Apps
1. **MacroDroid** - Free from Play Store
   - https://play.google.com/store/apps/details?id=com.arlosoft.macrodroid
   
2. **Health Connect** - Free from Play Store
   - https://play.google.com/store/apps/details?id=com.google.android.healthconnect.controller

3. **Samsung Health** - Should already be on your Samsung phone

### Step 2: Enable Health Connect in Samsung Health
1. Open **Samsung Health** app
2. Tap ⚙️ Settings
3. Scroll to **"Connected services"**
4. Toggle **"Connect with Health Connect"** → ON
5. Grant all permissions when prompted

### Step 3: Create Macro in MacroDroid

#### A. Add Trigger
1. Open **MacroDroid**
2. Tap **"Add Macro"**
3. Under **Triggers**, tap **"+"**
4. Search for **"Time/Date Trigger"**
5. Select **"Regular Interval"**
6. Set interval to **5 minutes**
7. Tap ✓ OK

#### B. Add Actions

**Action 1: Get Heart Rate**
- Category: **Health & Fitness**
- Action: **Read Health Data**
- Data Type: **Heart Rate**
- Store in Variable: `{heart_rate}`
- Time Range: **Last 5 minutes**

**Action 2: Get SpO2**
- Category: **Health & Fitness**  
- Action: **Read Health Data**
- Data Type: **Blood Oxygen**
- Store in Variable: `{spo2}`
- Time Range: **Last 5 minutes**

**Action 3: Get Steps**
- Category: **Health & Fitness**
- Action: **Read Health Data**
- Data Type: **Steps**
- Store in Variable: `{steps}`
- Time Range: **Since midnight**

**Action 4: Send to CardioSentinel**
- Category: **Data**
- Action: **HTTP POST Request**
- URL: `http://YOUR_SERVER_IP:5000/api/devices/ingest`
  - Replace `YOUR_SERVER_IP` with:
    - If same WiFi: `192.168.x.x:5000` (your PC's IP)
    - Or use ngrok: `https://xxxx.ngrok.io`
- Content Type: **application/json**
- Add HTTP Header:
  - Key: `X-Device-Key`
  - Value: `YOUR_DEVICE_API_KEY`
- Body (select "Text" and paste):
```json
{
  "data": {
    "heart_rate": {heart_rate},
    "spo2": {spo2},
    "step_count": {steps}
  }
}
```

**Action 5: Notification (Optional)**
- Category: **Screen**
- Action: **Notification Toast**
- Text: `CardioSentinel synced: HR={heart_rate} | SpO2={spo2}%`

#### C. Name Your Macro
- Enter macro name: **"CardioSentinel Auto Sync"**
- Tap the blue checkmark ✓ to save

### Step 4: Test the Macro
1. In MacroDroid, find your new macro
2. Tap the **Play button** (▶️) to test manually
3. Check your CardioSentinel dashboard for data update
4. You should see a toast notification

### Step 5: Enable Background Operation
1. In MacroDroid settings:
   - Enable **"Run in background"**
   - Disable battery optimization for MacroDroid
   - Allow auto-start permission

---

## 🔧 Server Configuration

### Find Your PC's IP Address
On your Windows PC, run:
```powershell
ipconfig
```
Look for **IPv4 Address** under your WiFi adapter (e.g., `192.168.1.100`)

### Update MacroDroid HTTP POST
Replace `YOUR_SERVER_IP` in the macro with your actual IP:
```
http://192.168.1.100:5000/api/devices/ingest
```

### Alternative: Use ngrok for Public URL
If you want to sync even when not on same WiFi:

1. Download **ngrok** from https://ngrok.com/download
2. Run:
```bash
ngrok http 5000
```
3. Copy the HTTPS URL (e.g., `https://abc123.ngrok.io`)
4. Use that URL in your macro instead of local IP

---

## 📊 What Gets Synced Automatically

Every 5 minutes, these metrics are sent:
- ❤️ **Heart Rate** (from last 5 min)
- 🫁 **Blood Oxygen / SpO2** (if available)
- 👟 **Steps** (daily total)
- 😰 **Stress Level** (if you add this action)
- 🌡️ **Skin Temperature** (if you add this action)

---

## ✅ Verify It's Working

1. Open your CardioSentinel Dashboard
2. Watch the real-time chart
3. Every 5 minutes you should see:
   - New data point appear
   - Risk index update
   - Telemetry graph refresh

---

## 🎯 Optional Enhancements

### Add More Metrics
In MacroDroid, add more **Read Health Data** actions:
- **Stress Level** → Store in `{stress}`
- **Body Temperature** → Store in `{temp}`
- **Blood Pressure** → Store in `{bp_systolic}` and `{bp_diastolic}`

Then update the JSON body:
```json
{
  "data": {
    "heart_rate": {heart_rate},
    "spo2": {spo2},
    "step_count": {steps},
    "stress_level": {stress},
    "skin_temperature": {temp},
    "blood_pressure": {
      "systolic": {bp_systolic},
      "diastolic": {bp_diastolic}
    }
  }
}
```

### Change Sync Frequency
- For faster updates: Set interval to **2 minutes**
- For battery saving: Set interval to **15 minutes**

### Add Error Handling
Add an action after HTTP POST:
- If response contains `"success":false` → Show error toast

---

## 🆘 Troubleshooting

**Macro not triggering?**
- Check MacroDroid is running in background
- Ensure battery optimization is disabled
- Try reducing interval to 2 minutes for testing

**Can't connect to server?**
- Make sure both devices are on same WiFi network
- Check firewall allows port 5000
- Try using ngrok for public URL

**No health data available?**
- Ensure Samsung Health has recent readings
- Wear your watch and let it take measurements
- Manually measure heart rate once to populate data

---

## 📱 Quick Reference

**Your Device API Key:**
```
YOUR_DEVICE_API_KEY
```

**API Endpoint:**
```
POST http://YOUR_IP:5000/api/devices/ingest
Headers: X-Device-Key: YOUR_API_KEY
```

**Example JSON Body:**
```json
{"data": {"heart_rate": 72, "spo2": 98, "step_count": 8500}}
```

---

🎉 **You're all set!** Your Samsung Watch will now automatically send live health data to CardioSentinel every 5 minutes!
