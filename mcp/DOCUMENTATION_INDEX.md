# CardioSentinel MCP Testing - Documentation Index

## 📋 Quick Navigation

### 🚀 Want to Test NOW? (5 minutes)
1. Read: **README.md** (2 min)
2. Run: `npm install && npm test` (3 min)

### 📚 Want Full Details? (30 minutes)
1. Start: **COMPLETE_SETUP_GUIDE.md**
2. Reference: **MCP_SERVER_GUIDE.md**
3. Code: Review `page-testing-server.js`

---

## 📁 Files in This Directory

### Documentation Files

| File | Size | Purpose | Read Time |
|------|------|---------|-----------|
| **README.md** | 3 KB | Quick start guide | 2 min |
| **COMPLETE_SETUP_GUIDE.md** | 12 KB | Comprehensive setup | 10 min |
| **MCP_SERVER_GUIDE.md** | 8 KB | Technical reference | 8 min |
| **DOCUMENTATION_INDEX.md** | This file | File navigation | 5 min |

### Code Files

| File | Lines | Purpose |
|------|-------|---------|
| **page-testing-server.js** | 350+ | MCP server implementation |
| **run-tests.js** | 200+ | Automated test runner |
| **package.json** | 20 | Dependencies (axios) |

### Launcher Files

| File | OS | Method |
|------|----|----|
| **start-mcp.bat** | Windows | Double-click to launch |
| **start-mcp.ps1** | Windows | PowerShell launcher |
| **start-mcp.sh** | macOS/Linux | Bash launcher |

---

## 🎯 Choose Your Path

### Path 1: "Just Run Tests" (5 min)
```
If you just want to verify your pages work:

1. Open: README.md
2. Run: npm test
3. See results immediately
```

### Path 2: "Understand Everything" (30 min)
```
If you want to understand the MCP setup:

1. Read: COMPLETE_SETUP_GUIDE.md
2. Read: MCP_SERVER_GUIDE.md
3. Review: page-testing-server.js
4. Run: npm test
```

### Path 3: "Integrate with VS Code" (15 min)
```
If you want MCP integration with VS Code:

1. Read: MCP_SERVER_GUIDE.md (section: "Using the MCP Server")
2. Configure VS Code settings
3. Use MCP tools in VS Code
```

### Path 4: "Customize Tests" (20 min)
```
If you want to add custom tests:

1. Review: page-testing-server.js
2. Follow: "Adding New Tests" section in MCP_SERVER_GUIDE.md
3. Create your custom tests
4. Test with: npm test
```

---

## 📖 File Descriptions

### README.md
**Best For:** Getting started quickly  
**Contains:**
- What this is
- 30-second quick start
- Prerequisites
- Troubleshooting
- Next steps

**Start Here** if you're new to this.

---

### COMPLETE_SETUP_GUIDE.md
**Best For:** Understanding the full system  
**Contains:**
- What was created (all 9 files)
- Complete prerequisites
- All 4 tests explained
- MCP server details
- Full troubleshooting guide
- Architecture diagrams
- Next steps after testing

**Read This** for comprehensive understanding.

---

### MCP_SERVER_GUIDE.md
**Best For:** Technical reference  
**Contains:**
- MCP protocol details
- Tool definitions
- API endpoints
- cURL examples
- Advanced usage
- How to add custom tests
- Performance tuning

**Reference This** when implementing features.

---

### page-testing-server.js
**Best For:** Understanding implementation  
**Contains:**
- MCP server code (350+ lines)
- Tool handlers for each test
- Request routing
- Error handling
- HTTP server setup

**Study This** to understand how tests work.

---

### run-tests.js
**Best For:** Understanding test execution  
**Contains:**
- Test runner (200+ lines)
- JSON-RPC client
- Result formatting
- Output presentation

**Study This** to understand test flow.

---

## 🚀 Getting Started by OS

### Windows Users

**Option A: Click and Run (Easiest)**
```
1. Double-click: start-mcp.bat
2. Choose option: 2
3. View test results
```

**Option B: PowerShell**
```powershell
cd e:\cardio-sentinel-main\mcp
npm install
npm test
```

**Option C: Terminal**
```bash
cd e:\cardio-sentinel-main\mcp
npm install
npm test
```

### macOS/Linux Users

**Option A: Bash Script**
```bash
cd e/cardio-sentinel-main/mcp
chmod +x start-mcp.sh
./start-mcp.sh
# Choose option: 2
```

**Option B: Terminal**
```bash
cd e/cardio-sentinel-main/mcp
npm install
npm test
```

---

## 🧪 What Gets Tested

### Test Suite Overview

| # | Test | File | Checks |
|---|------|------|--------|
| 1 | Login Page | `frontend/app/login/page.tsx` | Form elements, validation |
| 2 | Index Page | `frontend/app/index/page.tsx` | Auth logic, redirects |
| 3 | Dashboard | `frontend/app/page.tsx` | 3D component, styles |
| 4 | API | `backend/api/auth/login` | Endpoint, token, user |

---

## ⚙️ System Requirements

### Required (Must be running)

- ✅ Node.js v20+
- ✅ npm v11+
- ✅ MongoDB (for backend)
- ✅ Frontend server (vite): `http://localhost:3000`
- ✅ Backend API server: `http://localhost:5000`

### Optional (Nice to have)

- ⭐ VS Code with MCP extension
- ⭐ Browser DevTools (F12)
- ⭐ Postman for API testing

---

## 🔧 Configuration

### Default URLs
```javascript
Frontend (Vite):   http://localhost:3000
Backend API:       http://localhost:5000
MCP Server:        http://localhost:3001
```

### Changing URLs

Edit `page-testing-server.js`:
```javascript
// Line 7-9:
const VITE_URL = 'http://localhost:3000';    // Change this
const BACKEND_API = 'http://localhost:5000'; // Change this
const SERVER_PORT = 3001;                    // Or this
```

---

## 📊 Expected Results

### Success Output
```
✅ LOGIN PAGE TEST PASSED
✅ INDEX PAGE TEST PASSED
✅ DASHBOARD PAGE TEST PASSED
✅ BACKEND API TEST PASSED

✨ All tests completed!
```

### What Each Check Tests

**Login Page:**
- Page loads (HTTP 200)
- Email input exists
- Password input exists
- Login button exists
- Validation logic present

**Index Page:**
- Page loads (HTTP 200)
- Authentication check present
- Redirect logic present
- Loading state present

**Dashboard:**
- Page loads (HTTP 200)
- Heart 3D component present
- React loaded
- Styles applied
- Vite build complete

**Backend API:**
- Login endpoint responds
- Returns auth token
- Returns user data
- Status code is 200

---

## 🛠️ Common Tasks

### Task: Run Tests Once
```bash
npm test
```

### Task: Run Server Only
```bash
npm start
```

### Task: Run Server + Tests
```bash
npm start        # Terminal 1
npm test         # Terminal 2
```

### Task: Change Test URLs
1. Edit `page-testing-server.js` (lines 7-9)
2. Change `VITE_URL` and `BACKEND_API`
3. Run: `npm test`

### Task: Add Custom Test
1. Open `page-testing-server.js`
2. Add new handler function (see examples)
3. Add tool to `TOOLS` object
4. Add case in `handleRequest()`
5. Run: `npm test`

### Task: Debug a Test
1. Run: `npm test`
2. Look at failed test output
3. Check error message
4. Verify prerequisites are running
5. Check troubleshooting section

---

## 📞 Troubleshooting Map

### Problem | Solution
---|---
Can't connect to 3000 | Start frontend: `npm run dev` in frontend/
Can't connect to 5000 | Start backend: `npm start` in backend/
Port 3001 in use | Edit SERVER_PORT in page-testing-server.js
Pages return 404 | Check files exist in frontend/app/
Login test fails | Verify backend has /api/auth/login endpoint
Tests timeout | Increase timeout in run-tests.js or check servers

See **COMPLETE_SETUP_GUIDE.md** for detailed troubleshooting.

---

## 🎯 Next Steps

**After tests pass** ✅

1. **Manual Testing:** Go to http://localhost:3000/login
2. **Login:** Use demo@cardio.com / demo123
3. **Explore:** Check dashboard with 3D Heart
4. **Debug:** Open DevTools (F12) to monitor requests
5. **Integrate:** Connect real wearable data

---

## 📚 Additional Commands

```bash
# Install dependencies (first time only)
npm install

# Run all tests
npm test

# Start MCP server (for manual testing)
npm start

# Run in dev mode
npm run dev
```

---

## 📝 File Structure

```
e:\cardio-sentinel-main\mcp\
├── Documentation
│   ├── README.md                    ← Quick start
│   ├── COMPLETE_SETUP_GUIDE.md     ← Full setup
│   ├── MCP_SERVER_GUIDE.md         ← Technical reference
│   └── DOCUMENTATION_INDEX.md       ← This file
├── Server & Tests
│   ├── page-testing-server.js       ← MCP server
│   ├── run-tests.js                 ← Test runner
│   └── package.json                 ← Dependencies
└── Launchers
    ├── start-mcp.bat                ← Windows batch
    ├── start-mcp.ps1                ← Windows PowerShell
    └── start-mcp.sh                 ← macOS/Linux
```

---

## ✨ Features

✅ **Easy Setup** - Single command: `npm install && npm test`  
✅ **Multiple Launchers** - Works on Windows, Mac, Linux  
✅ **MCP Compliant** - Follows VS Code MCP standard  
✅ **Comprehensive Tests** - Tests login, auth, UI, and API  
✅ **Clear Output** - Easy-to-read test results  
✅ **Well Documented** - 4 documentation files  
✅ **Production Ready** - Error handling, timeouts, validation  

---

## 🎓 Learning Path

**Beginner:** README.md (2 min)  
**Intermediate:** COMPLETE_SETUP_GUIDE.md (10 min)  
**Advanced:** MCP_SERVER_GUIDE.md + page-testing-server.js (30 min)  

---

## 📞 Support

### Quick Help
- Check **Troubleshooting** sections
- Run health check: `curl http://localhost:3001/health`
- Check server logs: `npm start` shows all output

### Detailed Help
- See **MCP_SERVER_GUIDE.md** for technical details
- Read **COMPLETE_SETUP_GUIDE.md** for comprehensive guide
- Review comments in `page-testing-server.js`

---

## 🔐 Security Notes

⚠️ **Demo Credentials** (Testing Only)
```
Email: demo@cardio.com
Password: demo123
```
These are for local testing only. Change in production!

⚠️ **MCP Server** (Localhost Only)
Currently runs on localhost:3001. For production, add authentication.

---

**Version:** 1.0.0  
**Last Updated:** March 23, 2024  
**Status:** ✅ Complete and tested  
**Maintainer:** CardioSentinel Team
