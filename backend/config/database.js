// backend/config/database.js
const mongoose = require('mongoose');
const dns = require('dns');

if (dns.getServers().some((server) => server === '127.0.0.1' || server === '::1')) {
  dns.setServers(['1.1.1.1', '8.8.8.8', '8.8.4.4']);
}

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
      bufferCommands: false // Disable buffering to fail fast in offline mode
    });
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error(`MongoDB Error: ${error.message}`);
    if (process.env.NODE_ENV === 'production') {
      process.exit(1);
    }
    console.log('Continuing without MongoDB (Offline Mode)...');
    return null;
  }
};

module.exports = connectDB;
