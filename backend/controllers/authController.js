// backend/controllers/authController.js
const User = require('../models/User');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const RESET_OTP_TTL_MS = 5 * 60 * 1000;
const RESET_OTP_MAX_ATTEMPTS = 5;
const resetOtpSessions = new Map();

const normalizePhone = (value) => String(value || '').replace(/\D/g, '');

const hashOtp = (otp) => crypto.createHash('sha256').update(String(otp)).digest('hex');

const maskPhone = (phone) => {
  const digits = normalizePhone(phone);
  if (digits.length <= 4) return '***';
  return `${'*'.repeat(Math.max(2, digits.length - 4))}${digits.slice(-4)}`;
};

const findUserByMobile = async (mobileNumber) => {
  const raw = String(mobileNumber || '').trim();
  const digits = normalizePhone(raw);
  if (!digits) return null;

  const last10 = digits.slice(-10);
  const patterns = [
    raw,
    digits,
    `+${digits}`,
    ...(last10 ? [new RegExp(`${last10}$`)] : [])
  ];

  return User.findOne({
    phone: { $in: patterns }
  }).select('+password');
};

// Generate JWT Token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE
  });
};

const getLoginDestination = (user) => {
  if (!user) return '/login';

  if (user.role === 'doctor') {
    return user.isApproved === true ? '/dashboard' : '/login?doctorPending=1';
  }

  if (user.role === 'admin') {
    return '/admin';
  }

  if (user.profileCompleted) {
    return '/patient-portal';
  }

  return '/patient-portal/profile';
};

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public
exports.register = async (req, res, next) => {
  try {
    const { name, email, password, role, phone, dateOfBirth, gender, adminAccessCode } = req.body;
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const normalizedRole = String(role || 'patient').trim().toLowerCase();

    if (!['patient', 'doctor', 'admin'].includes(normalizedRole)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role'
      });
    }

    if (normalizedRole === 'admin') {
      const expectedAdminCode = String(process.env.ADMIN_SIGNUP_SECRET || '').trim();
      if (!expectedAdminCode) {
        return res.status(403).json({
          success: false,
          message: 'Admin signup is disabled'
        });
      }

      if (String(adminAccessCode || '').trim() !== expectedAdminCode) {
        return res.status(403).json({
          success: false,
          message: 'Invalid admin access code'
        });
      }
    }

    // Check if user exists
    const userExists = await User.findOne({ email: normalizedEmail });
    if (userExists) {
      return res.status(400).json({
        success: false,
        message: 'User already exists'
      });
    }

    // Create user
    const user = await User.create({
      name,
      email: normalizedEmail,
      password,
      role: normalizedRole,
      phone,
      dateOfBirth,
      gender,
      isApproved: normalizedRole === 'doctor' ? false : true,
      profileCompleted: normalizedRole === 'patient' ? false : true
    });

    const token = generateToken(user._id);

    res.status(201).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = String(email || "").trim().toLowerCase();

    // Validate email & password
    if (!normalizedEmail || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide an email and password'
      });
    }

    // Check if MongoDB is connected
    const mongooseConnection = require('mongoose').connection;
    if (mongooseConnection.readyState !== 1) {
      return res.status(503).json({
        success: false,
        message: 'MongoDB is offline. Add this computer network to MongoDB Atlas Network Access, then restart the backend.',
        mode: 'offline',
        code: 'DATABASE_OFFLINE'
      });
    }

    // Check for user
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    if (!user.password) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Check if password matches
    const isMatch = await user.matchPassword(password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    const token = generateToken(user._id);
    const destination = getLoginDestination(user);

    res.status(200).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isApproved: user.isApproved,
        profileCompleted: user.profileCompleted
      },
      destination
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Login / register via Google id_token
// @route   POST /api/auth/google
// @access  Public
exports.googleLogin = async (req, res, next) => {
  try {
    const { idToken, role } = req.body;

    const requestedRole = role;
    if (!idToken || typeof idToken !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'idToken is required'
      });
    }

    if (!['doctor', 'patient'].includes(requestedRole)) {
      return res.status(400).json({
        success: false,
        message: 'role must be either doctor or patient'
      });
    }

    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(500).json({
        success: false,
        message: 'Google client ID is not configured'
      });
    }

    // Lazy require so the backend can boot even before installing deps in some dev setups.
    const { OAuth2Client } = require('google-auth-library');
    const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

    const ticket = await client.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID
    });

    const payload = ticket.getPayload();
    const email = payload?.email ? String(payload.email).trim().toLowerCase() : null;
    const name = payload?.name || payload?.given_name || 'Google User';

    if (!email) {
      return res.status(401).json({
        success: false,
        message: 'Google token does not contain an email'
      });
    }

    if (payload?.email_verified === false) {
      return res.status(401).json({
        success: false,
        message: 'Google email is not verified'
      });
    }

    let user = await User.findOne({ email });

    if (user) {
      if (user.role !== requestedRole) {
        return res.status(403).json({
          success: false,
          message: 'This account is registered with a different role'
        });
      }

      // Update display name for convenience.
      user.name = name || user.name;
      // Keep isApproved/profileCompleted as-is (doctor approval and patient completion are controlled separately).
      await user.save();
    } else {
      user = await User.create({
        name,
        email,
        role: requestedRole,
        // Google-created doctors are unapproved until you approve them.
        isApproved: requestedRole === 'doctor' ? false : true,
        profileCompleted: requestedRole === 'patient' ? false : false
      });
    }

    const token = generateToken(user._id);
    const destination = getLoginDestination(user);

    res.status(200).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isApproved: user.isApproved,
        profileCompleted: user.profileCompleted
      },
      destination
    });
  } catch (err) {
    // Normalize Google token errors as auth failures.
    return res.status(401).json({
      success: false,
      message: err?.message || 'Google authentication failed'
    });
  }
};

// @desc    Resolve account role from Google id_token email
// @route   POST /api/auth/google-email
// @access  Public
exports.resolveGoogleRole = async (req, res, next) => {
  try {
    const { idToken } = req.body;

    if (!idToken || typeof idToken !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'idToken is required'
      });
    }

    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(500).json({
        success: false,
        message: 'Google client ID is not configured'
      });
    }

    const { OAuth2Client } = require('google-auth-library');
    const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

    const ticket = await client.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID
    });

    const payload = ticket.getPayload();
    const email = payload?.email ? String(payload.email).trim().toLowerCase() : null;

    if (!email) {
      return res.status(401).json({
        success: false,
        message: 'Google token does not contain an email'
      });
    }

    const user = await User.findOne({ email }).select('role');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No account found for this Google email. Please sign up first.'
      });
    }

    res.status(200).json({
      success: true,
      role: user.role
    });
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: err?.message || 'Google authentication failed'
    });
  }
};

// @desc    Get current logged in user
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);

    res.status(200).json({
      success: true,
      data: user
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Request forgot-password OTP by mobile number
// @route   POST /api/auth/forgot-password/request-otp
// @access  Public
exports.requestForgotPasswordOtp = async (req, res, next) => {
  try {
    const { mobileNumber } = req.body || {};
    const user = await findUserByMobile(mobileNumber);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No account found with this mobile number'
      });
    }

    if (!user.password) {
      return res.status(400).json({
        success: false,
        message: 'This account uses social sign-in. Reset password is not available.'
      });
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const key = String(user._id);

    resetOtpSessions.set(key, {
      otpHash: hashOtp(otp),
      expiresAt: Date.now() + RESET_OTP_TTL_MS,
      attempts: 0
    });

    console.log(
      `[OTP] Password reset OTP for user ${user._id} (${user.phone || 'no-phone'}) is ${otp}`
    );

    const data = {
      userId: user._id,
      mobileMasked: maskPhone(user.phone),
      expiresInSeconds: Math.floor(RESET_OTP_TTL_MS / 1000)
    };

    if (process.env.NODE_ENV !== 'production') {
      data.debugOtp = otp;
    }

    res.status(200).json({
      success: true,
      message: 'OTP sent to your mobile number',
      data
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reset password using mobile OTP
// @route   POST /api/auth/forgot-password/reset
// @access  Public
exports.resetPasswordWithOtp = async (req, res, next) => {
  try {
    const { mobileNumber, otp, newPassword } = req.body || {};

    if (!mobileNumber || !otp || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'mobileNumber, otp and newPassword are required'
      });
    }

    if (String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters'
      });
    }

    const user = await findUserByMobile(mobileNumber);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No account found with this mobile number'
      });
    }

    const key = String(user._id);
    const session = resetOtpSessions.get(key);
    if (!session) {
      return res.status(400).json({
        success: false,
        message: 'OTP not requested or expired. Request OTP again.'
      });
    }

    if (Date.now() > session.expiresAt) {
      resetOtpSessions.delete(key);
      return res.status(400).json({
        success: false,
        message: 'OTP expired. Request OTP again.'
      });
    }

    session.attempts += 1;
    if (session.attempts > RESET_OTP_MAX_ATTEMPTS) {
      resetOtpSessions.delete(key);
      return res.status(429).json({
        success: false,
        message: 'Too many invalid attempts. Request a new OTP.'
      });
    }

    if (session.otpHash !== hashOtp(otp)) {
      resetOtpSessions.set(key, session);
      return res.status(400).json({
        success: false,
        message: 'Invalid OTP'
      });
    }

    resetOtpSessions.delete(key);
    user.password = String(newPassword);
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password reset successful. Please login with your new password.'
    });
  } catch (error) {
    next(error);
  }
};
