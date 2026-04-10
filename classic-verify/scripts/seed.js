#!/usr/bin/env node
/**
 * Classic Verify — Seed Script
 * Creates the initial admin user and optionally some sample data.
 * Run: node scripts/seed.js
 */

require('dotenv').config({ path: require('path').join(__dirname, '../backend/.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const MONGO_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/classic-verify';

async function seed() {
  console.log('🌱 Connecting to MongoDB…');
  await mongoose.connect(MONGO_URI);
  console.log('✅ Connected');

  // Dynamically load models after connection
  const User = require('../backend/src/models/User');
  const Customer = require('../backend/src/models/Customer');
  const Order = require('../backend/src/models/Order');

  // ── Admin User ─────────────────────────────────────────────────────────────
  const existingAdmin = await User.findOne({ username: 'admin' });
  if (existingAdmin) {
    console.log('ℹ️  Admin user already exists — skipping');
  } else {
    await User.create({
      name: 'Administrator',
      username: 'admin',
      password: 'admin1234',   // will be hashed by pre-save hook
      role: 'admin',
    });
    console.log('✅ Admin user created  →  username: admin  |  password: admin1234');
    console.log('   ⚠️  CHANGE THIS PASSWORD after first login!');
  }

  // ── Demo Staff User ────────────────────────────────────────────────────────
  const existingStaff = await User.findOne({ username: 'counter1' });
  if (!existingStaff) {
    await User.create({
      name: 'Counter Staff',
      username: 'counter1',
      password: 'staff1234',
      role: 'staff',
    });
    console.log('✅ Staff user created  →  username: counter1  |  password: staff1234');
  }

  // ── Sample Customer ────────────────────────────────────────────────────────
  const existingCustomer = await Customer.findOne({ phone: '+260971234567' });
  if (!existingCustomer) {
    await Customer.create({
      phone: '+260971234567',
      name: 'Mwamba Chanda',
      secondaryPhones: ['+260961234567'],
      notes: 'Demo customer',
    });
    console.log('✅ Demo customer created  →  +260971234567 / Mwamba Chanda');
  }

  console.log('\n🎉 Seed complete! You can now start the server and log in.');
  await mongoose.disconnect();
  process.exit(0);
}

seed().catch(err => {
  console.error('❌ Seed failed:', err.message);
  process.exit(1);
});
