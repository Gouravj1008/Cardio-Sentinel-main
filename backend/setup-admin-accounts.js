#!/usr/bin/env node
/**
 * Admin Account Setup Script
 * Creates admin and compliance officer accounts
 */

const mongoose = require('mongoose');
require('dotenv').config();

async function setupAdminAccounts() {
  try {
    console.log('\n╔════════════════════════════════════════════════╗');
    console.log('║     ADMIN ACCOUNT SETUP WIZARD                ║');
    console.log('╚════════════════════════════════════════════════╝\n');

    // Connect to MongoDB
    console.log('🔗 Connecting to MongoDB Atlas...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected\n');

    // Get User model
    const User = require('./models/User');

    // Create Admin Account
    console.log('📝 Creating Admin Account...');
    const adminExists = await User.findOne({ email: 'admin@cardio.com' });
    
    if (adminExists) {
      console.log('⚠️  Admin account already exists\n');
    } else {
      const admin = await User.create({
        name: 'System Administrator',
        email: 'admin@cardio.com',
        password: 'admin@SecurePass123!',
        phone: '+919876543200',
        role: 'admin',
        isApproved: true,
        profileCompleted: true
      });
      console.log('✅ Admin Account Created');
      console.log(`   Email:    admin@cardio.com`);
      console.log(`   Password: admin@SecurePass123!`);
      console.log(`   Role:     admin\n`);
    }

    // Create Compliance Officer Account
    console.log('📝 Creating Compliance Officer Account...');
    const complianceExists = await User.findOne({ email: 'compliance@cardio.com' });
    
    if (complianceExists) {
      console.log('⚠️  Compliance officer account already exists\n');
    } else {
      const compliance = await User.create({
        name: 'HIPAA Compliance Officer',
        email: 'compliance@cardio.com',
        password: 'compliance@SecurePass123!',
        phone: '+919876543201',
        role: 'compliance_officer',
        isApproved: true,
        profileCompleted: true
      });
      console.log('✅ Compliance Officer Account Created');
      console.log(`   Email:    compliance@cardio.com`);
      console.log(`   Password: compliance@SecurePass123!`);
      console.log(`   Role:     compliance_officer\n`);
    }

    // List all users
    console.log('📊 Current User Accounts:');
    const users = await User.find().select('-password');
    users.forEach((user, index) => {
      console.log(`   ${index + 1}. ${user.name} (${user.role}) - ${user.email}`);
    });

    console.log('\n╔════════════════════════════════════════════════╗');
    console.log('║     ACCOUNT SETUP COMPLETE                    ║');
    console.log('╚════════════════════════════════════════════════╝\n');

    console.log('💡 Next Steps:');
    console.log('   1. Login to Frontend: http://localhost:5174');
    console.log('   2. Use Admin credentials to access HIPAA audit logs');
    console.log('   3. Use Compliance Officer to view compliance reports\n');

    await mongoose.disconnect();
    process.exit(0);

  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

setupAdminAccounts();
