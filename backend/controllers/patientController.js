const User = require('../models/User');
const Prescription = require('../models/Prescription');

const isFilled = (v) => v !== undefined && v !== null && String(v).trim().length > 0;

exports.getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    res.status(200).json({
      success: true,
      data: user
    });
  } catch (err) {
    next(err);
  }
};

exports.updateProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const {
      name,
      phone,
      address,
      bloodGroup,
      dateOfBirth,
      gender
    } = req.body || {};

    if (isFilled(name)) user.name = String(name).trim();
    if (isFilled(phone)) user.phone = String(phone).trim();
    if (address && typeof address === 'object') {
      user.address = {
        street: address.street,
        city: address.city,
        state: address.state,
        pincode: address.pincode
      };
    }
    if (isFilled(bloodGroup)) user.bloodGroup = String(bloodGroup).trim();
    if (dateOfBirth) user.dateOfBirth = new Date(dateOfBirth);
    if (gender) user.gender = gender;

    const required =
      isFilled(user.name) &&
      isFilled(user.phone) &&
      user.address &&
      isFilled(user.address.street) &&
      isFilled(user.address.city) &&
      isFilled(user.address.state) &&
      isFilled(user.address.pincode) &&
      isFilled(user.bloodGroup);

    user.profileCompleted = required;

    await user.save();

    res.status(200).json({
      success: true,
      data: {
        profileCompleted: user.profileCompleted
      },
      message: required ? 'Profile completed' : 'Profile updated'
    });
  } catch (err) {
    next(err);
  }
};

exports.getLatestApprovedPrescription = async (req, res, next) => {
  try {
    const latest = await Prescription.findOne({
      patientId: req.user.id,
      status: { $in: ['approved', 'implemented'] }
    })
      .populate('doctorId', 'name email')
      .sort({ approvedAt: -1, updatedAt: -1, generatedAt: -1 })
      .lean();

    if (!latest) {
      return res.status(200).json({
        success: true,
        data: null
      });
    }

    const items = Array.isArray(latest.recommendations)
      ? latest.recommendations
        .map((item) => {
          const title = item.recommendation || item.note || null;
          if (!title) return null;
          return {
            title,
            action: item.action || null,
            duration: item.duration || null,
            priority: item.priority || null
          };
        })
        .filter(Boolean)
      : [];

    return res.status(200).json({
      success: true,
      data: {
        prescriptionId: String(latest._id),
        status: latest.status,
        approvedAt: latest.approvedAt || latest.updatedAt || latest.generatedAt || null,
        doctorNotes: latest.doctorNotes || null,
        doctor: latest.doctorId
          ? {
            id: String(latest.doctorId._id),
            name: latest.doctorId.name || null,
            email: latest.doctorId.email || null
          }
          : null,
        items
      }
    });
  } catch (err) {
    next(err);
  }
};

exports.getPrescriptionHistory = async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);

    const rows = await Prescription.find({
      patientId: req.user.id,
      status: { $in: ['approved', 'implemented'] }
    })
      .populate('doctorId', 'name email')
      .sort({ approvedAt: -1, updatedAt: -1, generatedAt: -1 })
      .limit(limit)
      .lean();

    const data = rows.map((item) => {
      const items = Array.isArray(item.recommendations)
        ? item.recommendations
          .map((r) => {
            const title = r.recommendation || r.note || null;
            if (!title) return null;
            return {
              title,
              action: r.action || null,
              duration: r.duration || null,
              priority: r.priority || null
            };
          })
          .filter(Boolean)
        : [];

      return {
        prescriptionId: String(item._id),
        status: item.status,
        approvedAt: item.approvedAt || item.updatedAt || item.generatedAt || null,
        doctorNotes: item.doctorNotes || null,
        doctor: item.doctorId
          ? {
            id: String(item.doctorId._id),
            name: item.doctorId.name || null,
            email: item.doctorId.email || null
          }
          : null,
        items
      };
    });

    return res.status(200).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};

// @desc   Get all uploaded report history (permanently saved)
// @route  GET /api/patient/reports/history
// @access Private (Patient)
exports.getReportHistory = async (req, res, next) => {
  try {
    const Report = require('../models/Report');
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 30, 1), 100);

    const reports = await Report.find({ patient: req.user.id })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    const data = reports.map((r) => ({
      reportId: String(r._id),
      reportType: r.reportType,
      fileName: r.fileName,
      uploadedAt: r.createdAt || r.uploadedAt || null,
      extractedData: r.extractedData || null,
      analysis: r.analysis ? {
        riskScore: r.analysis.riskScore,
        riskLevel: r.analysis.riskLevel,
        findings: r.analysis.findings || [],
        summaryText: r.analysis.summaryText || null
      } : null
    }));

    return res.status(200).json({
      success: true,
      count: data.length,
      data
    });
  } catch (err) {
    next(err);
  }
};

// @desc   Get live doctor advice for patient dashboard
// @route  GET /api/patient/doctor-advice
// @access Private (Patient)
exports.getDoctorLiveAdvice = async (req, res, next) => {
  try {
    const DoctorPatient = require('../models/DoctorPatient');

    const links = await DoctorPatient.find({ patient: req.user.id })
      .populate('doctor', 'name email phone')
      .lean();

    const doctors = links
      .filter(l => l.doctor)
      .map(l => ({
        id: String(l.doctor._id),
        name: l.doctor.name,
        email: l.doctor.email,
        linkedAt: l.linkedAt
      }));

    const latestAdvice = await Prescription.find({
      patientId: req.user.id,
      status: { $in: ['approved', 'implemented'] },
      doctorNotes: { $exists: true, $ne: '' }
    })
      .populate('doctorId', 'name')
      .sort({ approvedAt: -1 })
      .limit(5)
      .lean();

    const advice = latestAdvice.map(rx => ({
      doctorName: rx.doctorId?.name || 'Doctor',
      note: rx.doctorNotes,
      date: rx.approvedAt || rx.updatedAt || null,
      riskLevel: rx.riskLevel || null,
      priority: rx.priority || null
    }));

    return res.status(200).json({
      success: true,
      data: {
        linkedDoctors: doctors,
        liveAdvice: advice,
        hasDoctors: doctors.length > 0
      }
    });
  } catch (err) {
    next(err);
  }
};
