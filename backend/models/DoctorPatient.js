const mongoose = require('mongoose');

const doctorPatientSchema = new mongoose.Schema(
  {
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    linkedAt: {
      type: Date,
      default: Date.now
    },
    verifiedAt: {
      type: Date,
      default: null
    },
    linkMethod: {
      type: String,
      enum: ['otp', 'manual_email'],
      default: 'otp'
    }
  },
  { timestamps: true }
);

doctorPatientSchema.index({ doctor: 1, patient: 1 }, { unique: true });

module.exports = mongoose.model('DoctorPatient', doctorPatientSchema);
