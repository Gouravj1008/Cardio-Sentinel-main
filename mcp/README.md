# CardioSentinel Page Testing MCP Server

## 🎯 What is This?

This is a **Model Context Protocol (MCP) Server** that automatically tests your CardioSentinel frontend pages and backend API. It verifies that:

- ✅ Login page loads and has proper form elements
- ✅ Index page has authentication logic
- ✅ Dashboard page with 3D Heart visualization works
- ✅ Backend API login endpoint responds correctly

## 🚀 Quick Start (30 seconds)

### Windows Users: Just Click!

1. **Double-click** `start-mcp.bat`
2. Choose **"2 - Run Tests"**
3. Watch the tests run ✨

### Terminal Users

```bash
cd e:\cardio-sentinel-main\mcp
npm install
npm start        # Terminal 1: Start MCP server
npm test         # Terminal 2: Run tests
```

## 📊 What You'll Get

After running tests, you'll see:

```
✅ LOGIN PAGE TEST PASSED
   • Page Loads: ✅
   • Has Email Input: ✅
   • Has Password Input: ✅
   • Has Login Button: ✅

✅ INDEX PAGE TEST PASSED
   • Page Loads: ✅
   • Has Auth Logic: ✅
   • Has Redirect: ✅

✅ DASHBOARD PAGE TEST PASSED
   • Page Loads: ✅
   • Has Heart Model: ✅
   • Has React: ✅
   • Has Vite: ✅

✅ BACKEND API TEST PASSED
   • Login Endpoint: ✅ [200]
   • Has Token: ✅
   • Has User: ✅
```

## ⚙️ Prerequisites

Make sure these are running BEFORE testing:

### 1. Frontend (Vite)
```bash
cd e:\cardio-sentinel-main\frontend
npm run dev
# Should show: VITE v8.0.2 ready at http://localhost:3000
```

### 2. Backend API
```bash
cd e:\cardio-sentinel-main\backend
npm start
# Should show: Server running on port 5000
```

### 3. MongoDB
MongoDB should be running and accessible.

## 📁 Files Included

| File | Purpose |
|------|---------|
| `page-testing-server.js` | Main MCP server (handles all tests) |
| `run-tests.js` | Automated test runner script |
| `package.json` | Node dependencies |
| `MCP_SERVER_GUIDE.md` | Detailed documentation |
| `start-mcp.ps1` | PowerShell launcher |
| `start-mcp.bat` | Batch file launcher (Windows) |
| `README.md` | This file |

## 🛠️ Available Commands

```bash
npm start       # Start the MCP server
npm test        # Run all automated tests
npm run dev     # Same as start
```

## 🔧 URL Configuration

The server tests:
- **Frontend:** `http://localhost:3000` (Vite)
- **Backend:** `http://localhost:5000` (API)
- **MCP Server:** `http://localhost:3001` (This server)

If your URLs are different, edit `page-testing-server.js`:

```javascript
const VITE_URL = 'http://localhost:3000';    // Change this
const BACKEND_API = 'http://localhost:5000'; // And this
```

## 📝 Pages Being Tested

### 1. Login Page (`/login`)
- Tests if page loads
- Checks for email input, password input, login button
- Validates form elements exist

### 2. Index Page (`/index`)
- Tests authentication logic
- Checks for localStorage token handling
- Verifies redirect logic
- Confirms loading state

### 3. Dashboard Page (`/`)
- Tests main dashboard loads
- Checks for Heart 3D component
- Verifies React and Vite are loaded
- Confirms styles are applied

### 4. Backend API
- Tests login endpoint: `POST /api/auth/login`
- Verifies token is returned
- Checks user data response
- Validates HTTP status codes

## ❓ Troubleshooting

### "Cannot connect to localhost:3000"
**Problem:** Frontend not running
**Solution:**
```bash
cd e:\cardio-sentinel-main\frontend
npm run dev
```

### "Cannot connect to localhost:5000"
**Problem:** Backend API not running
**Solution:**
```bash
cd e:\cardio-sentinel-main\backend
npm start
```

### "Login endpoint returns 404"
**Problem:** Backend API not started
**Solution:** Start the backend (see above)

### "Tests fail but servers are running"
1. Check the detailed error message
2. Verify page files exist: `frontend/app/login/page.tsx`, `frontend/app/index/page.tsx`, `frontend/app/page.tsx`
3. Verify Vite is serving files correctly

## 🚀 Next Steps

After tests pass:

1. **Test Login:** Go to `http://localhost:3000/login`
   - Enter: `demo@cardio.com` / `demo123`
   - Should redirect to dashboard

2. **View Dashboard:** After login, check the 3D Heart visualization
   - Should display heart model
   - Should update with real-time data (if enabled)

3. **Check Browser Console:** Open DevTools (F12) to see:
   - Network requests to backend API
   - WebSocket connections for real-time data
   - Any JavaScript errors

4. **Monitor Mobile:** Test on mobile devices using the IP address shown in Vite output

## 📞 Help

For detailed information, see: **MCP_SERVER_GUIDE.md**

## 🎯 Key Features

✅ **Automated Testing** - Run all tests with one command  
✅ **MCP Protocol** - Follows VS Code MCP specification  
✅ **Page Validation** - Checks page structure and elements  
✅ **API Testing** - Verifies backend endpoints  
✅ **Real-time Results** - See test results immediately  
✅ **Easy Setup** - Just run `npm install && npm test`  

---

**Version:** 1.0.0  
**Status:** ✅ Ready to use  
**Last Updated:** March 23, 2024
