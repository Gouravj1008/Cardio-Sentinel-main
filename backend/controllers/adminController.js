const User = require('../models/User');

const doctorSelect = 'name email phone isApproved createdAt';
const patientSelect = 'name email phone isApproved profileCompleted createdAt';

// @desc   Get all registered doctors
// @route  GET /api/admin/doctors
// @access Private (Admin)
exports.getDoctors = async (req, res, next) => {
  try {
    const doctors = await User.find({ role: 'doctor' })
      .select(doctorSelect)
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: doctors
    });
  } catch (err) {
    next(err);
  }
};

// @desc   Get all registered patients
// @route  GET /api/admin/patients
// @access Private (Admin)
exports.getPatients = async (req, res, next) => {
  try {
    const patients = await User.find({ role: 'patient' })
      .select(patientSelect)
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: patients
    });
  } catch (err) {
    next(err);
  }
};

// @desc   Get all registered doctors and patients separately
// @route  GET /api/admin/users/overview
// @access Private (Admin)
exports.getUserOverview = async (req, res, next) => {
  try {
    const [doctors, patients] = await Promise.all([
      User.find({ role: 'doctor' })
        .select(doctorSelect)
        .sort({ createdAt: -1 }),
      User.find({ role: 'patient' })
        .select(patientSelect)
        .sort({ createdAt: -1 })
    ]);

    res.status(200).json({
      success: true,
      data: {
        doctors,
        patients
      }
    });
  } catch (err) {
    next(err);
  }
};

// @desc   Get pending doctor accounts
// @route  GET /api/admin/doctors/pending
// @access Private (Admin)
exports.getPendingDoctors = async (req, res, next) => {
  try {
    const pendingDoctors = await User.find({
      role: 'doctor',
      isApproved: { $ne: true }
    })
      .select(doctorSelect)
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: pendingDoctors
    });
  } catch (err) {
    next(err);
  }
};

// @desc   Get pending patient accounts
// @route  GET /api/admin/patients/pending
// @access Private (Admin)
exports.getPendingPatients = async (req, res, next) => {
  try {
    const pendingPatients = await User.find({
      role: 'patient',
      isApproved: { $ne: true }
    })
      .select(patientSelect)
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: pendingPatients
    });
  } catch (err) {
    next(err);
  }
};

// @desc   Approve a doctor account
// @route  PUT /api/admin/doctors/:id/approve
// @access Private (Admin)
exports.approveDoctor = async (req, res, next) => {
  try {
    const { id } = req.params;

    const doctor = await User.findById(id);
    if (!doctor || doctor.role !== 'doctor') {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found'
      });
    }

    doctor.isApproved = true;
    await doctor.save();

    res.status(200).json({
      success: true,
      data: {
        id: doctor._id,
        isApproved: doctor.isApproved
      },
      message: 'Doctor approved successfully'
    });
  } catch (err) {
    next(err);
  }
};

// @desc   Approve a doctor or patient account
// @route  PUT /api/admin/users/:id/approve
// @access Private (Admin)
exports.approveUser = async (req, res, next) => {
  try {
    const { id } = req.params;

    const user = await User.findById(id);
    if (!user || !['doctor', 'patient'].includes(user.role)) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    user.isApproved = true;
    await user.save();

    res.status(200).json({
      success: true,
      data: {
        id: user._id,
        role: user.role,
        isApproved: user.isApproved
      },
      message: `${user.role} approved successfully`
    });
  } catch (err) {
    next(err);
  }
};
