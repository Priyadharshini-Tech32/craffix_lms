import 'dotenv/config';
import mongoose from 'mongoose';
import { initDb } from './db.js';

initDb()
  .then(async () => {
    console.log('MongoDB initialization and seed check complete.');
    await mongoose.disconnect();
    process.exit(0);
  })
  .catch((err) => {
    console.error('MongoDB seed failed:', err);
    process.exit(1);
  });
