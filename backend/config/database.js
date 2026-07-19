// backend/config/database.js
const mongoose = require('mongoose');
const connectDB = async () => {
  if (!process.env.MONGODB_URI) {
    console.warn('MongoDB skipped: MONGODB_URI is not configured.');
    return null;
  }

  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
      bufferCommands: false
    });
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error(`MongoDB Error: ${error.message}`);
    const message = error.message.toLowerCase();
    if (
      message.includes('could not connect to any servers') ||
      message.includes('server selection timed out') ||
      message.includes('econnrefused')
    ) {
      console.error(
        'MongoDB Atlas may be blocking this network. Add your current public IP under Atlas Network Access.'
      );
    } else if (message.includes('authentication failed') || error.code === 18) {
      console.error('MongoDB authentication failed. Check the username and password in MONGODB_URI.');
    }
    console.warn('Continuing without MongoDB (offline/development mode).');
    return null;
  }
};

module.exports = connectDB;
