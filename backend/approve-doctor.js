const mongoose = require('mongoose');
require('dotenv').config();

(async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('🔗 Connected to MongoDB Atlas\n');
    
    // Get User model
    const User = require('./models/User');
    
    // Find the doctor
    let doctor = await User.findOne({ email: 'doctor.test@cardio.com' });
    
    if (!doctor) {
      console.log('❌ Doctor not found');
      process.exit(1);
    }
    
    console.log('Current Status:');
    console.log('- Name:', doctor.name);
    console.log('- Email:', doctor.email);
    console.log('- Role:', doctor.role);
    console.log('- Is Approved:', doctor.isApproved);
    
    // Update doctor to be approved
    const result = await User.findOneAndUpdate(
      { email: 'doctor.test@cardio.com' },
      { isApproved: true },
      { new: true }
    );
    
    console.log('\n✅ Doctor Account Approved!\n');
    console.log('Updated Status:');
    console.log('- Name:', result.name);
    console.log('- Email:', result.email);
    console.log('- Role:', result.role);
    console.log('- Is Approved:', result.isApproved);
    
    await mongoose.disconnect();
    console.log('\n✅ Disconnected from MongoDB');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
})();
