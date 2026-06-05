#!/usr/bin/env node

/**
 * ADMIN DOCTOR APPROVAL SCRIPT
 * Quick utility to approve pending doctor accounts
 * Usage: node admin-approve-doctor.js [email]
 */

const mongoose = require('mongoose');
require('dotenv').config();

// MongoDB Connection
const mongoURI = process.env.MONGODB_URI;

async function connectDB() {
  try {
    await mongoose.connect(mongoURI);
    console.log('✓ Connected to MongoDB');
  } catch (error) {
    console.error('✗ MongoDB connection failed:', error.message);
    process.exit(1);
  }
}

async function approveDoctorAccount(email) {
  try {
    // Find the doctor
    const User = mongoose.model('User');
    
    const doctor = await User.findOne({ email });

    if (!doctor) {
      console.error(`✗ Doctor account not found: ${email}`);
      return false;
    }

    // Check if already approved
    if (doctor.isApproved) {
      console.log(`ℹ Doctor already approved: ${email}`);
      return true;
    }

    // Approve the doctor
    doctor.isApproved = true;
    doctor.profileCompleted = true;
    doctor.approvedAt = new Date();
    doctor.approvedBy = 'admin';

    await doctor.save();

    console.log('✓ Doctor account approved successfully!');
    console.log(`  Email:    ${doctor.email}`);
    console.log(`  Name:     ${doctor.name}`);
    console.log(`  Role:     ${doctor.role}`);
    console.log(`  Approved: ${doctor.approvedAt}`);

    return true;
  } catch (error) {
    console.error('✗ Error approving doctor:', error.message);
    return false;
  }
}

async function listPendingDoctors() {
  try {
    const User = mongoose.model('User');
    
    const pendingDoctors = await User.find({
      role: 'doctor',
      isApproved: false
    }).select('email name phone createdAt');

    if (pendingDoctors.length === 0) {
      console.log('No pending doctors found.');
      return;
    }

    console.log('\n📋 PENDING DOCTOR APPROVALS:\n');
    pendingDoctors.forEach((doctor, index) => {
      console.log(`${index + 1}. ${doctor.name}`);
      console.log(`   Email:     ${doctor.email}`);
      console.log(`   Phone:     ${doctor.phone || 'N/A'}`);
      console.log(`   Registered: ${doctor.createdAt.toLocaleDateString()}`);
      console.log('');
    });

    return pendingDoctors;
  } catch (error) {
    console.error('✗ Error fetching doctors:', error.message);
    return [];
  }
}

async function main() {
  const args = process.argv.slice(2);

  await connectDB();

  if (args.length === 0) {
    // List pending doctors
    await listPendingDoctors();
  } else if (args[0] === '--list') {
    // List pending doctors
    await listPendingDoctors();
  } else {
    // Approve specific doctor
    const email = args[0];
    console.log(`\n🔄 Approving doctor: ${email}\n`);
    await approveDoctorAccount(email);
  }

  // Close connection
  await mongoose.connection.close();
  console.log('\n✓ Done');
}

main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
