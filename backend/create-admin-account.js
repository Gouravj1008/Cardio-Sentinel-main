#!/usr/bin/env node

/**
 * CREATE ADMIN ACCOUNT - Direct Database Insertion
 * Creates admin account with all required fields pre-set
 * Usage: node create-admin-account.js
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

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

async function createAdminAccount() {
  try {
    const User = mongoose.model('User');

    // Check if admin already exists
    const existingAdmin = await User.findOne({ email: 'admin@cardio.com' });
    
    if (existingAdmin) {
      console.log('ℹ Admin account already exists');
      console.log(`  Email:      ${existingAdmin.email}`);
      console.log(`  Approved:   ${existingAdmin.isApproved}`);
      
      // If not approved, approve it
      if (!existingAdmin.isApproved) {
        existingAdmin.isApproved = true;
        existingAdmin.profileCompleted = true;
        await existingAdmin.save();
        console.log('\n✓ Admin account approved!');
      }
      return;
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash('admin@SecurePass123!', 10);

    // Create new admin
    const adminUser = new User({
      name: 'System Administrator',
      email: 'admin@cardio.com',
      password: hashedPassword,
      phone: '+919876543200',
      role: 'admin',
      isApproved: true,
      profileCompleted: true,
      createdAt: new Date(),
      updatedAt: new Date()
    });

    await adminUser.save();

    console.log('✅ ADMIN ACCOUNT CREATED SUCCESSFULLY!\n');
    console.log('═══════════════════════════════════════════════');
    console.log('  EMAIL:     admin@cardio.com');
    console.log('  PASSWORD:  admin@SecurePass123!');
    console.log('  ROLE:      admin');
    console.log('  STATUS:    ✓ Approved');
    console.log('═══════════════════════════════════════════════\n');
    console.log('Ready to login at: http://localhost:5174/login');

  } catch (error) {
    console.error('✗ Error creating admin:', error.message);
    process.exit(1);
  }
}

async function main() {
  await connectDB();
  await createAdminAccount();
  await mongoose.connection.close();
  console.log('✓ Done\n');
}

main();
