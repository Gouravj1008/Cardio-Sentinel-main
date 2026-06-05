const mongoose = require("mongoose");
const dotenv = require("dotenv");

const User = require("../models/User");
const HealthRecord = require("../models/HealthRecord");

dotenv.config();

mongoose.connect(process.env.MONGODB_URI);

const seed = async () => {
  try {
    await User.deleteMany({});
    await HealthRecord.deleteMany({});

    // 👨‍⚕️ Doctor
    const doctor = await User.create({
      name: "Dr Test",
      email: "doctor@test.com",
      password: "Doctor@123",
      role: "doctor",
      phone: "9999999999",
      isApproved: true
    });

    // 🛡️ Admin (approves doctors)
    await User.create({
      name: "Admin",
      email: "admin@test.com",
      password: "Admin@123",
      role: "admin",
      phone: "6666666666"
    });

    // 🧑 Patients
    const patient1 = await User.create({
      name: "Rahul Sharma",
      email: "rahul@test.com",
      password: "Test@123",
      role: "patient",
      phone: "8888888888",
    });

    const patient2 = await User.create({
      name: "Amit Verma",
      email: "amit@test.com",
      password: "Test@123",
      role: "patient",
      phone: "7777777777",
    });

    // 📱 Demo Patient (for watch simulator)
    const demoPatient = await User.create({
      name: "Demo Patient",
      email: "patient@demo.com",
      password: "password123",
      role: "patient",
      phone: "5555555555",
      profileCompleted: true
    });

    // ❤️ Health Records
    await HealthRecord.create({
      patient: patient1._id,
      doctor: doctor._id,
      vitals: { heartRate: 95 },
      riskScore: 72,
      aiAnalysis: { trendDetected: "Increasing risk" },
    });

    await HealthRecord.create({
      patient: patient2._id,
      doctor: doctor._id,
      vitals: { heartRate: 70 },
      riskScore: 30,
      aiAnalysis: { trendDetected: "Stable" },
    });

    await HealthRecord.create({
      patient: demoPatient._id,
      doctor: doctor._id,
      vitals: { heartRate: 72 },
      riskScore: 25,
      aiAnalysis: { trendDetected: "Normal" },
    });

    console.log("✅ Seed data created successfully");
    process.exit();
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};

seed();
