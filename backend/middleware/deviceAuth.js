// backend/middleware/deviceAuth.js
const crypto = require('crypto');
const Device = require('../models/Device');

/**
 * Device API Key authentication middleware
 * Used for device-to-backend communication
 * Header: X-Device-Key: [api-key]
 */
exports.deviceAuth = async (req, res, next) => {
  try {
    const apiKey = req.headers['x-device-key'] || req.body.apiKey;

    if (!apiKey) {
      return res.status(401).json({
        success: false,
        message: 'Device API key required in X-Device-Key header'
      });
    }

    // Hash the provided key to compare with stored hashed key
    const hashedKey = crypto.createHash('sha256').update(apiKey).digest('hex');

    // Find device by hashed API key
    const device = await Device.findOne({ apiKey: hashedKey }).populate('patient');

    if (!device) {
      return res.status(401).json({
        success: false,
        message: 'Invalid device API key'
      });
    }

    if (!device.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Device is not active'
      });
    }

    // Update last seen timestamp
    device.lastSeen = new Date();
    await device.save();

    // Attach device and patient to request
    req.device = device;
    req.patient = device.patient;
    req.patientId = device.patient._id.toString();

    // Log device activity
    console.log(`[Device Auth] ${device.name} (${device.deviceId}) - ${req.method} ${req.path}`);

    next();
  } catch (error) {
    console.error('Device auth error:', error);
    res.status(500).json({
      success: false,
      message: 'Device authentication failed'
    });
  }
};

/**
 * Optional device authentication (for mixed requests)
 * If API key provided, authenticate. If not, allow other auth methods
 */
exports.deviceAuthOptional = async (req, res, next) => {
  try {
    const apiKey = req.headers['x-device-key'];

    if (!apiKey) {
      // Not a device request, continue to next middleware
      return next();
    }

    // Hash and validate
    const hashedKey = crypto.createHash('sha256').update(apiKey).digest('hex');
    const device = await Device.findOne({ apiKey: hashedKey }).populate('patient');

    if (!device) {
      return res.status(401).json({
        success: false,
        message: 'Invalid device API key'
      });
    }

    // Attach to request
    req.device = device;
    req.patient = device.patient;
    req.patientId = device.patient._id.toString();
    req.isDeviceAuth = true;

    next();
  } catch (error) {
    console.error('Optional device auth error:', error);
    next(); // Continue without device auth
  }
};

/**
 * Device metrics validation
 * Ensures incoming data matches device's supported metrics
 */
exports.validateDeviceMetrics = (req, res, next) => {
  const device = req.device;
  if (!device) {
    return res.status(400).json({
      success: false,
      message: 'Device context required'
    });
  }

  const providedMetrics = Object.keys(req.body || {});
  const unsupported = providedMetrics.filter(m => !device.supportedMetrics.includes(m));

  if (unsupported.length > 0) {
    console.warn(`[Device Warn] Unsupported metrics: ${unsupported.join(', ')}`);
    // Don't reject, just warn - devices may add new metrics over time
  }

  next();
};
