# CardioSentinel Page Testing MCP Server Guide

## 🎯 Overview

This MCP (Model Context Protocol) server provides automated testing for CardioSentinel frontend pages and backend API endpoints. It verifies:

- ✅ **Login Page** (`/login`) - Form functionality and validation
- ✅ **Index Page** (`/index`) - Authentication redirect logic
- ✅ **Dashboard Page** (`/`) - 3D Heart component rendering
- ✅ **Backend API** - Login endpoint and token response

---

## 📋 Quick Start

### Step 1: Install Dependencies

```bash
cd e:\cardio-sentinel-main\mcp
npm install
```

### Step 2: Start the MCP Server

```bash
npm start
```

Expected output:
```
✅ CardioSentinel Page Testing MCP Server
📡 Listening on http://localhost:3001
🎯 Testing URLs:
   Frontend: http://localhost:3000
   Backend:  http://localhost:5000
```

### Step 3: Run Tests (in a separate terminal)

```bash
cd e:\cardio-sentinel-main\mcp
npm test
```

---

## 🔧 Prerequisites

Make sure these are running before testing:

### 1. Frontend (Vite Server)
```bash
cd e:\cardio-sentinel-main\frontend
npm run dev
```
Should be running on: `http://localhost:3000`

### 2. Backend API Server
```bash
cd e:\cardio-sentinel-main\backend
npm start
```
Should be running on: `http://localhost:5000`

### 3. MongoDB
Ensure MongoDB is running and accessible.

---

## 📝 Test Details

### Test 1: Login Page

**File:** `/frontend/app/login/page.tsx`

**Tests:**
- ✅ Page loads (HTTP 200)
- ✅ Contains email input field
- ✅ Contains password input field
- ✅ Contains login button
- ✅ Contains validation logic

**Demo Credentials:**
```
Email: demo@cardio.com
Password: demo123
```

**Expected Behavior:**
1. User navigates to `http://localhost:3000/login`
2. Login form displays with email and password fields
3. Form validates required fields
4. On submit, sends credentials to backend API
5. Backend returns token (stored in localStorage)
6. Page redirects to dashboard

---

### Test 2: Index Page (Auth Redirect)

**File:** `/frontend/app/index/page.tsx`

**Tests:**
- ✅ Page loads
- ✅ Contains authentication logic (localStorage check)
- ✅ Contains redirect functionality
- ✅ Contains loading state

**Expected Behavior:**
1. User navigates to `http://localhost:3000/index`
2. Component checks for authentication token in localStorage
3. If token exists → Redirects to dashboard (`/`)
4. If no token → Redirects to login (`/login`)
5. Shows loading state during authentication check

---

### Test 3: Dashboard Page

**File:** `/frontend/app/page.tsx`

**Tests:**
- ✅ Page loads (HTTP 200)
- ✅ Contains Heart Model 3D component
- ✅ React is properly loaded
- ✅ Styles are applied
- ✅ Vite build is complete

**Expected Behavior:**
1. User is authenticated and has valid token
2. Dashboard loads with 3D Heart visualization
3. Real-time data streams from backend
4. Heart visualization updates with patient vitals

---

### Test 4: Backend API

**File:** Backend `/api/auth/login`

**Tests:**
- ✅ Login endpoint responds
- ✅ Returns authentication token
- ✅ Returns user information
- ✅ Proper HTTP status code

**Expected Request:**
```json
{
  "email": "demo@cardio.com",
  "password": "demo123"
}
```

**Expected Response:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "...",
    "email": "demo@cardio.com",
    "name": "Demo User"
  }
}
```

---

## 🛠️ Using the MCP Server

### Option 1: Using npm test (Recommended)

```bash
npm test
```

This runs the automated test suite with formatted output.

### Option 2: Using curl or Postman

#### Call a specific tool:

```bash
curl -X POST http://localhost:3001/ \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "method": "tools/call",
    "params": {
      "name": "test_login_page",
      "arguments": {}
    },
    "id": 1
  }'
```

#### Get all test results:

```bash
curl -X POST http://localhost:3001/ \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "method": "tools/call",
    "params": {
      "name": "get_test_results",
      "arguments": {}
    },
    "id": 1
  }'
```

#### Health check:

```bash
curl http://localhost:3001/health
```

### Option 3: Using VS Code MCP Client

If you have VS Code MCP extension installed, you can:

1. Configure MCP in VS Code settings:
```json
{
  "mcp.servers": {
    "cardio-page-testing": {
      "command": "node",
      "args": ["e:/cardio-sentinel-main/mcp/page-testing-server.js"]
    }
  }
}
```

2. Use the MCP tools panel in VS Code

---

## 📊 Understanding Test Results

### Success Response Example

```json
{
  "success": true,
  "page": "login",
  "result": {
    "status": "success",
    "statusCode": 200,
    "contentType": "text/html",
    "hasContent": true,
    "timestamp": "2024-03-23T10:30:00.000Z",
    "checks": {
      "pageLoads": true,
      "hasEmailInput": true,
      "hasPasswordInput": true,
      "hasLoginButton": true,
      "hasValidation": true
    }
  }
}
```

### Failure Response Example

```json
{
  "success": false,
  "page": "login",
  "error": "ECONNREFUSED - Frontend server not running on localhost:3000",
  "result": {
    "status": "error",
    "message": "ECONNREFUSED",
    "code": "ECONNREFUSED",
    "timestamp": "2024-03-23T10:30:00.000Z"
  }
}
```

---

## 🔍 Troubleshooting

### Error: ECONNREFUSED on Frontend

**Problem:** Cannot connect to `http://localhost:3000`

**Solution:**
```bash
cd e:\cardio-sentinel-main\frontend
npm run dev
# Should show: "✅ VITE v8.0.2 ready in XXX ms"
```

### Error: ECONNREFUSED on Backend

**Problem:** Cannot connect to `http://localhost:5000`

**Solution:**
```bash
cd e:\cardio-sentinel-main\backend
npm start
# Should show: "✅ Server running on port 5000"
```

### Error: 404 on Pages

**Problem:** Pages not found (404 response)

**Possible causes:**
1. Vite not running from correct directory
2. Page files don't exist
3. Vite configuration incorrect

**Check:**
```bash
ls e:\cardio-sentinel-main\frontend\app\login\page.tsx
ls e:\cardio-sentinel-main\frontend\app\index\page.tsx
ls e:\cardio-sentinel-main\frontend\app\page.tsx
```

### Error: Content-Type Mismatch

**Problem:** Page returns non-HTML content

**Solution:**
Ensure Vite is serving HTML files correctly. Check:
- `vite.config.ts` configuration
- `index.html` exists in frontend root
- Page components are properly formatted

---

## 📁 File Structure

```
mcp/
├── page-testing-server.js    # Main MCP server
├── run-tests.js              # Automated test runner
├── package.json              # Dependencies
└── MCP_SERVER_GUIDE.md       # This file
```

---

## 🚀 Advanced Usage

### Custom Test Configuration

Modify `page-testing-server.js` to change:

```javascript
const VITE_URL = 'http://localhost:3000';    // Change frontend URL
const BACKEND_API = 'http://localhost:5000'; // Change backend URL
const SERVER_PORT = 3001;                     // Change MCP server port
```

### Adding New Tests

To add a new test, follow this pattern:

```javascript
async function handleTestNewFeature(args) {
  try {
    // Your test logic here
    return {
      success: true,
      result: { /* test results */ }
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

// Add to TOOLS object:
'test_new_feature': {
  description: 'Test description',
  inputSchema: { /* parameters */ }
}

// Add case in handleRequest:
case 'test_new_feature':
  result = await handleTestNewFeature(args || {});
  break;
```

---

## 📊 Test Checklist

| Component | Page | Status | Notes |
|-----------|------|--------|-------|
| Login Form | `/login` | ✅ | Email/password validation |
| Auth Redirect | `/index` | ✅ | localStorage token check |
| Dashboard 3D | `/` | ✅ | Heart visualization |
| Login API | POST `/api/auth/login` | ✅ | Returns token |
| User Data | Backend | ✅ | 19 microservices ready |

---

## 📞 Support

For issues or questions:

1. Check logs: `npm start` shows server output
2. Test health: `curl http://localhost:3001/health`
3. Verify URLs: Frontend `http://localhost:3000`, Backend `http://localhost:5000`
4. Check port availability: `netstat -ano | findstr LISTENING` (Windows)

---

## 🎯 Next Steps

After successful tests:

1. **Submit Login:** Test actual login with demo credentials
2. **Check Dashboard:** Verify 3D Heart loads correctly
3. **Monitor API:** Watch network requests in browser DevTools
4. **Add Real Data:** Connect to actual patient data sources
5. **Mobile Testing:** Test pages on mobile/tablet devices

---

**Version:** 1.0.0  
**Last Updated:** March 23, 2024  
**Maintainer:** CardioSentinel Team
