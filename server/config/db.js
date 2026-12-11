import mongoose from 'mongoose';

const DEFAULT_URI = 'mongodb://127.0.0.1:27017/open_lms';

/**
 * Connects to MongoDB (local Compass instance or MongoDB Atlas) using MONGODB_URI.
 */
export async function connectMongo() {
  const configuredUri = (process.env.MONGODB_URI || '').trim();
  if (process.env.NODE_ENV === 'production' && !configuredUri) {
    throw new Error('MONGODB_URI is not configured in the Render environment');
  }

  const uri = configuredUri || DEFAULT_URI;
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 8000,
  });

  const isAtlas = uri.startsWith('mongodb+srv://');
  const dbName = mongoose.connection.name;
  console.log(`Connected to MongoDB (${isAtlas ? 'Atlas' : 'Local/Compass'}) -> database "${dbName}"`);
  return mongoose.connection;
}
