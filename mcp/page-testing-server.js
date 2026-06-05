#!/usr/bin/env node

/**
 * CardioSentinel Page Testing MCP Server
 * Tests frontend pages: login, index (auth check), and main dashboard
 */

const http = require('http');
const axios = require('axios');

// MCP Server Configuration
const MCP_VERSION = '2024-11-05';
const SERVER_PORT = 3001;
const VITE_URL = 'http://localhost:3000';
const BACKEND_API = 'http://localhost:5000';

// Test Results Storage
let testResults = {
  login: null,
  index: null,
  dashboard: null,
  api: null
};

// ===================== MCP Protocol Functions =====================

function createJsonRpcResponse(id, result) {
  return {
    jsonrpc: '2.0',
    id,
    result
  };
}

function createJsonRpcError(id, code, message) {
  return {
    jsonrpc: '2.0',
    id,
    error: {
      code,
      message
    }
  };
}

// ===================== Tool Handlers =====================

async function handleTestLoginPage(args) {
  try {
    const response = await axios.get(`${VITE_URL}/login`, {
      headers: { 'User-Agent': 'MCP-PageTestingServer/1.0' }
    });

    testResults.login = {
      status: 'success',
      statusCode: response.status,
      contentType: response.headers['content-type'],
      hasContent: response.data.length > 0,
      timestamp: new Date().toISOString(),
      checks: {
        pageLoads: response.status === 200,
        hasEmailInput: response.data.includes('type="email"') || response.data.includes('email'),
        hasPasswordInput: response.data.includes('type="password"') || response.data.includes('password'),
        hasLoginButton: response.data.includes('Login') || response.data.includes('Sign in'),
        hasValidation: response.data.includes('validation') || response.data.includes('required')
      }
    };

    return {
      success: true,
      page: 'login',
      result: testResults.login
    };
  } catch (error) {
    testResults.login = {
      status: 'error',
      message: error.message,
      code: error.code,
      timestamp: new Date().toISOString()
    };
    return {
      success: false,
      page: 'login',
      error: error.message,
      result: testResults.login
    };
  }
}

async function handleTestIndexPage(args) {
  try {
    const response = await axios.get(`${VITE_URL}/index`, {
      headers: { 'User-Agent': 'MCP-PageTestingServer/1.0' }
    });

    testResults.index = {
      status: 'success',
      statusCode: response.status,
      contentType: response.headers['content-type'],
      hasContent: response.data.length > 0,
      timestamp: new Date().toISOString(),
      checks: {
        pageLoads: response.status === 200,
        hasAuthLogic: response.data.includes('localStorage') || response.data.includes('token') || response.data.includes('auth'),
        hasRedirect: response.data.includes('redirect') || response.data.includes('navigate') || response.data.includes('href'),
        hasLoadingState: response.data.includes('loading') || response.data.includes('Loading')
      }
    };

    return {
      success: true,
      page: 'index',
      result: testResults.index
    };
  } catch (error) {
    testResults.index = {
      status: 'error',
      message: error.message,
      code: error.code,
      timestamp: new Date().toISOString()
    };
    return {
      success: false,
      page: 'index',
      error: error.message,
      result: testResults.index
    };
  }
}

async function handleTestDashboardPage(args) {
  try {
    const response = await axios.get(`${VITE_URL}/`, {
      headers: { 'User-Agent': 'MCP-PageTestingServer/1.0' }
    });

    testResults.dashboard = {
      status: 'success',
      statusCode: response.status,
      contentType: response.headers['content-type'],
      hasContent: response.data.length > 0,
      timestamp: new Date().toISOString(),
      checks: {
        pageLoads: response.status === 200,
        hasHeartModel: response.data.includes('Heart') || response.data.includes('3D') || response.data.includes('canvas'),
        hasReact: response.data.includes('React') || response.data.includes('root'),
        hasStyles: response.data.includes('css') || response.data.includes('style'),
        hasVite: response.data.includes('vite') || response.data.includes('__vite')
      }
    };

    return {
      success: true,
      page: 'dashboard',
      result: testResults.dashboard
    };
  } catch (error) {
    testResults.dashboard = {
      status: 'error',
      message: error.message,
      code: error.code,
      timestamp: new Date().toISOString()
    };
    return {
      success: false,
      page: 'dashboard',
      error: error.message,
      result: testResults.dashboard
    };
  }
}

async function handleTestBackendAPI(args) {
  try {
    // Test login endpoint
    const loginTest = await axios.post(
      `${BACKEND_API}/api/auth/login`,
      {
        email: 'demo@cardio.com',
        password: 'demo123'
      },
      { validateStatus: () => true }
    );

    testResults.api = {
      status: 'success',
      timestamp: new Date().toISOString(),
      endpoints: {
        login: {
          url: `${BACKEND_API}/api/auth/login`,
          method: 'POST',
          statusCode: loginTest.status,
          hasToken: !!loginTest.data?.token,
          hasUser: !!loginTest.data?.user,
          responseTime: loginTest.headers['x-response-time'] || 'N/A'
        }
      }
    };

    return {
      success: true,
      result: testResults.api
    };
  } catch (error) {
    testResults.api = {
      status: 'error',
      message: error.message,
      timestamp: new Date().toISOString()
    };
    return {
      success: false,
      error: error.message,
      result: testResults.api
    };
  }
}

function handleGetTestResults(args) {
  return {
    success: true,
    summary: {
      timestamp: new Date().toISOString(),
      viteUrl: VITE_URL,
      backendApi: BACKEND_API,
      results: testResults
    }
  };
}

function handleInitialize(args) {
  return {
    protocolVersion: MCP_VERSION,
    capabilities: {
      tools: true
    },
    serverInfo: {
      name: 'CardioSentinel Page Testing Server',
      version: '1.0.0'
    }
  };
}

// ===================== Tool Definitions =====================

const TOOLS = {
  'test_login_page': {
    description: 'Test the login page (/login) - checks if page loads and contains login form elements',
    inputSchema: {
      type: 'object',
      properties: {
        verbose: {
          type: 'boolean',
          description: 'Show detailed output'
        }
      }
    }
  },
  'test_index_page': {
    description: 'Test the index page (/index) - checks authentication redirect logic',
    inputSchema: {
      type: 'object',
      properties: {
        verbose: {
          type: 'boolean',
          description: 'Show detailed output'
        }
      }
    }
  },
  'test_dashboard_page': {
    description: 'Test the main dashboard page (/) - checks if 3D Heart component loads',
    inputSchema: {
      type: 'object',
      properties: {
        verbose: {
          type: 'boolean',
          description: 'Show detailed output'
        }
      }
    }
  },
  'test_backend_api': {
    description: 'Test backend API endpoints - verifies login endpoint and token response',
    inputSchema: {
      type: 'object',
      properties: {
        email: {
          type: 'string',
          description: 'Email to test login with',
          default: 'demo@cardio.com'
        },
        password: {
          type: 'string',
          description: 'Password to test login with',
          default: 'demo123'
        }
      }
    }
  },
  'get_test_results': {
    description: 'Get all test results from this session',
    inputSchema: {
      type: 'object',
      properties: {}
    }
  }
};

// ===================== MCP Request Handler =====================

async function handleRequest(body) {
  const { method, params, id } = body;

  try {
    switch (method) {
      case 'initialize':
        return createJsonRpcResponse(id, handleInitialize(params || {}));

      case 'tools/list':
        return createJsonRpcResponse(id, {
          tools: Object.entries(TOOLS).map(([name, details]) => ({
            name,
            ...details
          }))
        });

      case 'tools/call':
        const { name, arguments: args } = params;
        let result;

        switch (name) {
          case 'test_login_page':
            result = await handleTestLoginPage(args || {});
            break;
          case 'test_index_page':
            result = await handleTestIndexPage(args || {});
            break;
          case 'test_dashboard_page':
            result = await handleTestDashboardPage(args || {});
            break;
          case 'test_backend_api':
            result = await handleTestBackendAPI(args || {});
            break;
          case 'get_test_results':
            result = handleGetTestResults(args || {});
            break;
          default:
            return createJsonRpcError(id, -32601, `Unknown tool: ${name}`);
        }

        return createJsonRpcResponse(id, result);

      default:
        return createJsonRpcError(id, -32601, `Unknown method: ${method}`);
    }
  } catch (error) {
    return createJsonRpcError(id, -32603, error.message);
  }
}

// ===================== HTTP Server =====================

const server = http.createServer(async (req, res) => {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  if (req.method === 'POST' && req.url === '/') {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });

    req.on('end', async () => {
      try {
        const request = JSON.parse(body);
        const response = await handleRequest(request);
        res.writeHead(200);
        res.end(JSON.stringify(response));
      } catch (error) {
        res.writeHead(400);
        res.end(JSON.stringify({
          jsonrpc: '2.0',
          error: { code: -32700, message: 'Parse error' }
        }));
      }
    });
  } else if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200);
    res.end(JSON.stringify({ status: 'ok', timestamp: new Date().toISOString() }));
  } else {
    res.writeHead(404);
    res.end(JSON.stringify({ error: 'Not found' }));
  }
});

server.listen(SERVER_PORT, () => {
  console.log(`\n✅ CardioSentinel Page Testing MCP Server`);
  console.log(`📡 Listening on http://localhost:${SERVER_PORT}`);
  console.log(`🎯 Testing URLs:`);
  console.log(`   Frontend: ${VITE_URL}`);
  console.log(`   Backend:  ${BACKEND_API}`);
  console.log(`\n📋 Available Tools:`);
  Object.keys(TOOLS).forEach(tool => {
    console.log(`   - ${tool}`);
  });
  console.log(`\n💡 Health Check: GET http://localhost:${SERVER_PORT}/health\n`);
});

process.on('SIGINT', () => {
  console.log('\n✋ Shutting down MCP server...');
  server.close(() => {
    console.log('✅ Server closed');
    process.exit(0);
  });
});
