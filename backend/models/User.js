// backend/models/User.js
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please provide a name'],
    trim: true
  },
  email: {
    type: String,
    required: [true, 'Please provide an email'],
    unique: true,
    lowercase: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email']
  },
  password: {
    type: String,
    // Google OAuth users may not have a password.
    required: false,
    minlength: 6,
    select: false
  },
  role: {
    type: String,
    enum: ['patient', 'doctor', 'admin'],
    default: 'patient'
  },
  phone: {
    type: String,
    // Google OAuth users may not have a phone until profile completion.
    required: false
  },
  dateOfBirth: Date,
  gender: {
    type: String,
    enum: ['male', 'female', 'other']
  },
  bloodGroup: String,
  address: {
    street: String,
    city: String,
    state: String,
    pincode: String
  },
  profileImage: String,
  isActive: {
    type: Boolean,
    default: true
  },
  // Doctor approval gate.
  // Google/signups start unapproved until manually approved.
  isApproved: {
    type: Boolean,
    default: false
  },
  // Patient onboarding completion gate.
  profileCompleted: {
    type: Boolean,
    default: false
  },
  // Health Profile - Persistent storage for predictions and reports
  healthProfile: {
    latestPrediction: {
      overallRiskLevel: String,
      topThreats: [String],
      timestamp: Date,
      recordId: mongoose.Schema.Types.ObjectId
    },
    reports: [
      {
        reportId: mongoose.Schema.Types.ObjectId,
        type: String,
        timestamp: Date
      }
    ],
    lastUpdated: Date,
    consent: {
      dataSharing: Boolean,
      aiAnalysis: { type: Boolean, default: true },
      researchParticipation: Boolean
    }
  },
  subscription: {
    plan: {
      type: String,
      enum: ['free', 'clinical', 'enterprise'],
      default: 'free'
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'past_due', 'cancelled'],
      default: 'active'
    },
    currentPeriodStart: Date,
    currentPeriodEnd: Date,
    analysisTokens: {
      allowance: { type: Number, default: 5 },
      remaining: { type: Number, default: 5 },
      resetAt: Date
    }
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  try {
    if (!this.isModified('password')) {
      return next();
    }

    // If no password is present (Google OAuth user), skip hashing.
    if (!this.password) {
      return next();
    }

    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    return next();
  } catch (err) {
    return next(err);
  }
});

// Match password
userSchema.methods.matchPassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
