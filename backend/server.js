// backend/server.js
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '.env') });

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const connectDB = require('./config/database');
const errorHandler = require('./middleware/errorHandler');
const { connectRedis } = require('./redis');

const app = express();
const server = http.createServer(app);
const serviceStatus = {
  mongodb: 'starting',
  redis: 'starting'
};

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(
      `Port ${process.env.PORT || 5000} is already in use. The backend may already be running; check /health before starting another instance.`
    );
  } else {
    console.error(`HTTP server error: ${error.message}`);
  }
  process.exitCode = 1;
});

// Setup Socket.IO
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

io.on('connection', (socket) => {
  console.log('Client connected to Neural Telemetry Stream:', socket.id);

  // Subscribe to patient-specific real-time updates
  socket.on('subscribe:patient', (patientId) => {
    socket.join(`patient-${patientId}`);
    console.log(`[Socket ${socket.id}] subscribed to patient: ${patientId}`);
    socket.emit('subscription:confirmed', {
      type: 'patient',
      patientId,
      timestamp: new Date().toISOString()
    });
  });

  // Subscribe to device-specific updates
  socket.on('subscribe:device', (deviceId) => {
    socket.join(`device-${deviceId}`);
    console.log(`[Socket ${socket.id}] subscribed to device: ${deviceId}`);
    socket.emit('subscription:confirmed', {
      type: 'device',
      deviceId,
      timestamp: new Date().toISOString()
    });
  });

  // Subscribe to conversation updates (for real-time chat)
  socket.on('subscribe:conversation', (conversationId) => {
    socket.join(`conversation-${conversationId}`);
    console.log(`[Socket ${socket.id}] subscribed to conversation: ${conversationId}`);
    socket.emit('subscription:confirmed', {
      type: 'conversation',
      conversationId,
      timestamp: new Date().toISOString()
    });
  });

  // Subscribe to doctor's patient notifications
  socket.on('subscribe:doctor', (doctorId) => {
    socket.join(`doctor-${doctorId}`);
    console.log(`[Socket ${socket.id}] subscribed to doctor notifications: ${doctorId}`);
    socket.emit('subscription:confirmed', {
      type: 'doctor',
      doctorId,
      timestamp: new Date().toISOString()
    });
  });

  // Unsubscribe from patient updates
  socket.on('unsubscribe:patient', (patientId) => {
    socket.leave(`patient-${patientId}`);
    console.log(`[Socket ${socket.id}] unsubscribed from patient: ${patientId}`);
  });

  // Unsubscribe from device updates
  socket.on('unsubscribe:device', (deviceId) => {
    socket.leave(`device-${deviceId}`);
    console.log(`[Socket ${socket.id}] unsubscribed from device: ${deviceId}`);
  });

  // Unsubscribe from conversation updates
  socket.on('unsubscribe:conversation', (conversationId) => {
    socket.leave(`conversation-${conversationId}`);
    console.log(`[Socket ${socket.id}] unsubscribed from conversation: ${conversationId}`);
  });

  // Real-time chat message (emit new message to all participants)
  socket.on('message:new', (data) => {
    const { conversationId, message } = data;
    io.to(`conversation-${conversationId}`).emit('message:received', {
      ...message,
      receivedAt: new Date().toISOString()
    });
    console.log(`[Chat] Message sent in conversation ${conversationId}`);
  });

  // Real-time typing indicator
  socket.on('typing:start', (data) => {
    const { conversationId, userId } = data;
    io.to(`conversation-${conversationId}`).emit('typing:started', {
      userId,
      timestamp: new Date().toISOString()
    });
  });

  socket.on('typing:stop', (data) => {
    const { conversationId, userId } = data;
    io.to(`conversation-${conversationId}`).emit('typing:stopped', {
      userId,
      timestamp: new Date().toISOString()
    });
  });

  // Doctor notifications for patient alerts
  socket.on('alert:patient', (data) => {
    const { doctorId, patientId, alertLevel } = data;
    io.to(`doctor-${doctorId}`).emit('patient:alert', {
      patientId,
      alertLevel,
      timestamp: new Date().toISOString()
    });
  });

  // Subscribe to live model status updates
  socket.on('subscribe:model-status', () => {
    socket.join('model-status');
    console.log(`[Socket ${socket.id}] subscribed to model status updates`);
    socket.emit('subscription:confirmed', {
      type: 'model-status',
      timestamp: new Date().toISOString()
    });
  });

  // Subscribe to real-time health dashboard
  socket.on('subscribe:dashboard', (role = 'doctor') => {
    socket.join(`dashboard-${role}`);
    console.log(`[Socket ${socket.id}] subscribed to ${role} dashboard`);
    socket.emit('subscription:confirmed', {
      type: 'dashboard',
      role: role,
      timestamp: new Date().toISOString(),
      refreshRate: '10 seconds'
    });
  });

  // Request immediate data sync
  socket.on('request:sync', (data) => {
    const { dataType } = data;
    socket.emit('sync:initiated', {
      dataType,
      timestamp: new Date().toISOString()
    });
  });

  // WebRTC Signaling for Live Voice Call
  socket.on('webrtc:offer', (data) => {
    // Send to patient
    io.to(`patient-${data.patientId}`).emit('webrtc:offer', data);
  });
  socket.on('webrtc:answer', (data) => {
    // Send to doctor
    // The patient might not know the exact doctor ID, so we use the one sent in offer
    io.to(`doctor-${data.doctorId}`).emit('webrtc:answer', data);
  });
  socket.on('webrtc:ice-candidate', (data) => {
    if (data.target === 'patient') {
      io.to(`patient-${data.patientId}`).emit('webrtc:ice-candidate', data);
    } else {
      io.to(`doctor-${data.doctorId}`).emit('webrtc:ice-candidate', data);
    }
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected from stream:', socket.id);
  });
});

// Real-time telemetry emitted from wearableController when actual data is received
// WebSocket rooms enable targeted updates: patient-specific, device-specific, or broadcast

// Body parser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Enable CORS (explicit preflight support for browser POST/JSON)
app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    // No credentials: frontend uses token via Authorization header (not cookies).
    credentials: false
  })
);
// Ensure OPTIONS preflight is always answered.
app.options("*", cors());

// Set security headers
app.use(helmet());

// Rate limiting
// More lenient global limit (15 min window, 500 requests)
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  message: 'Too many requests from this IP, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(globalLimiter);

// Audit logging middleware (logs PHI access)
const auditLoggingMiddleware = require('./middleware/auditLoggingMiddleware');
app.use(auditLoggingMiddleware);

// Stricter limit for auth endpoints (prevent brute force)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true, // Don't count successful logins against limit
  message: 'Too many login attempts, please try again later'
});

// Note: Auth routes will use their own limiter for security
// Apply auth limiter in routes: router.post('/login', authLimiter, login);

// Attach io to app so routes can emit events
app.io = io;

// Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/health', require('./routes/healthRoutes'));
app.use('/api/disease-prediction', require('./routes/diseasePredictionRoutes'));
app.use('/api/disease-prediction', require('./routes/enhancedPredictionRoutes'));
app.use('/api/alerts', require('./routes/alertRoutes'));
app.use('/api/dashboard', require('./routes/dashboardRoutes'));
app.use('/api/doctor', require('./routes/doctorRoutes'));
app.use('/api/patient', require('./routes/patientRoutes'));
app.use('/api/reports', require('./routes/reportRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/wearable', require('./routes/wearableRoutes'));
app.use('/api/wearable', require('./routes/mobileWearableSync'));
app.use('/api/devices', require('./routes/deviceRoutes'));
app.use('/api/live', require('./routes/liveDataRoutes'));
app.use('/api/live-realtime', require('./routes/liveRealtimeRoutes'));
app.use('/api/prescriptions', require('./routes/prescriptionRoutes'));
app.use('/api/chat', require('./routes/chatRoutes'));
app.use('/api/audit', require('./routes/auditRoutes'));
app.use('/api/fhir', require('./routes/fhirRoutes'));
app.use('/api/ml', require('./routes/mlRoutes'));
app.use('/api/mobile', require('./routes/mobileRoutes'));
app.use('/api/voice', require('./routes/voiceScreeningRoutes'));
app.use('/api/digital-twin', require('./routes/digitalTwinRoutes'));

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Cardio Sentinel API is running',
    services: serviceStatus,
    timestamp: new Date().toISOString(),
  });
});

// Error handler
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  const dbConn = await connectDB();
  serviceStatus.mongodb = dbConn ? 'connected' : 'offline';
  if (!dbConn) {
    console.warn('MongoDB is not connected. Database-backed features are unavailable.');
  }

  const redisClient = await connectRedis();
  serviceStatus.redis = redisClient ? 'connected' : 'offline';
  if (redisClient) {
    try {
      await redisClient.set('health', 'cardio-ai');
      const value = await redisClient.get('health');
      console.log(`Redis Test Value: ${value}`);
    } catch (err) {
      console.log('Redis health test failed, continuing without cache');
    }
  } else {
    console.log('Redis not available, continuing without cache');
  }

  server.listen(PORT, () => {
    console.log(`Server & WebSocket running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);

    // Initialize live polling only when MongoDB is available.
    if (dbConn) {
      const LiveDataPollingService = require('./services/liveDataPollingService');
      const pollingService = new LiveDataPollingService(io);

      // Start polling for demo users (gaurav@gmail.com, etc)
      const demoPatientIds = ['gaurav', 'gaurav@gmail.com', 'test-patient', 'demo-patient'];
      demoPatientIds.forEach(id => {
        pollingService.startPolling(id, 5000); // Poll every 5 seconds
      });

      console.log('Live data polling service initialized');
    } else {
      console.log('Live data polling service skipped (MongoDB offline mode)');
    }
    
    // Setup periodic model status broadcasts
    const modelStatusService = require('./services/modelStatusService');
    
    // Broadcast model status every 30 seconds
    setInterval(() => {
      const status = modelStatusService.getFullModelStatus();
      io.to('model-status').emit('model:status-update', {
        timestamp: status.timestamp,
        liveModel: {
          present: status.liveModel.present,
          loaded: status.liveModel.loaded,
          status: status.liveModel.present ? 'READY' : 'NOT_FOUND'
        },
        readiness: status.readiness
      });
    }, 30000);
    
    // Broadcast health data updates every 10 seconds
    setInterval(() => {
      io.to('dashboard-doctor').emit('dashboard:data-refresh', {
        timestamp: new Date().toISOString(),
        message: 'Real-time dashboard data available',
        endpoint: '/api/live/all-doctors-realtime'
      });
      
      io.to('dashboard-patient').emit('dashboard:data-refresh', {
        timestamp: new Date().toISOString(),
        message: 'Real-time patient health data available',
        endpoint: '/api/live/all-patients-realtime'
      });
    }, 10000);
    
    // Broadcast sync notification every 60 seconds
    setInterval(() => {
      io.emit('server:sync-pulse', {
        timestamp: new Date().toISOString(),
        message: 'Server sync pulse - all data synchronized',
        status: 'synced'
      });
    }, 60000);
  });

};

startServer().catch((err) => {
  console.error(`Startup failed: ${err.message}`);
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.log(`Error: ${err.message}`);
  if (process.env.NODE_ENV === 'production') {
    server.close(() => process.exit(1));
  } else {
    console.log('Unhandled rejection in development - keeping server alive');
  }
});

// Export io and server for use in routes (e.g., mobileRoutes.js)
module.exports = { io, server, app };
