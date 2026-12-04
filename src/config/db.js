const mongoose = require('mongoose');

/**
 * Connect to MongoDB using the configured MONGO_URI.
 */
const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    console.error('MONGO_URI is not configured in .env');
    process.exit(1);
  }
  try {
    const conn = await mongoose.connect(mongoUri, {
      dbName: 'api_rate_limiter',
    }); console.log(`MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
