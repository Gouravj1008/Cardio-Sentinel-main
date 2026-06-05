const mongoose = require('mongoose');

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  throw new Error('MONGODB_URI environment variable is required');
}

async function checkData() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    const db = mongoose.connection.db;
    
    const patient = await db.collection('users').findOne({ email: 'gaurav@gmail.com' });
    if (!patient) {
      console.log('Patient NOT found');
      process.exit(1);
    }
    
    console.log('\n✅ PATIENT FOUND');
    console.log('ID:', patient._id);
    console.log('Email:', patient.email);
    console.log('Name:', patient.name);
    
    const wearableData = await db.collection('wearabledatas').find({ patient: patient._id }).sort({ timestamp: -1 }).limit(1).toArray();
    
    if (wearableData.length === 0) {
      console.log('\n❌ NO WEARABLE DATA - TIMER STOPPED');
      console.log('Total records: 0');
    } else {
      const latest = wearableData[0];
      const timeDiff = Date.now() - new Date(latest.timestamp).getTime();
      const minutesAgo = Math.floor(timeDiff / 60000);
      
      console.log('\n✅ WEARABLE DATA FOUND');
      console.log('Last update:', latest.timestamp);
      console.log('Minutes ago:', minutesAgo);
      console.log('Device:', latest.deviceType);
      console.log('Heart Rate:', latest.data?.heartRate);
      
      if (minutesAgo > 10) {
        console.log('\n⚠️ WARNING: Data is stale (', minutesAgo, 'minutes old)');
        console.log('⏱️ TIMER IS STOPPED - Need to restart watchSimulator');
      }
    }
    
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

checkData();
