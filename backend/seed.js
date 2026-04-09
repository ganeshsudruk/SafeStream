import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './src/models/User.js';

/**
 * Seed Script — creates 3 demo accounts for all roles.
 * Run: node seed.js
 */
const DEMO_USERS = [
  { name: 'Admin User', email: 'admin@safestream.com', password: 'password123', role: 'admin', organisation: 'SafeStream HQ' },
  { name: 'Editor User', email: 'editor@safestream.com', password: 'password123', role: 'editor', organisation: 'SafeStream HQ' },
  { name: 'Viewer User', email: 'viewer@safestream.com', password: 'password123', role: 'viewer', organisation: 'SafeStream HQ' },
];

const seed = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ Connected to MongoDB');

    for (const u of DEMO_USERS) {
      const existing = await User.findOne({ email: u.email });
      if (existing) {
        console.log(`⚠️  Skipping ${u.email} — already exists`);
        continue;
      }
      // For admin we bypass the schema restriction
      const user = new User(u);
      if (u.role === 'admin') {
        user.role = 'admin'; // force-set after creation
        const salt = await bcrypt.genSalt(12);
        user.password = await bcrypt.hash(u.password, salt);
        await User.collection.insertOne({
          name: u.name, email: u.email, password: user.password,
          role: 'admin', organisation: u.organisation,
          isActive: true, createdAt: new Date(), updatedAt: new Date(),
        });
      } else {
        await user.save();
      }
      console.log(`✅ Created ${u.role}: ${u.email}`);
    }

    console.log('\n🎉 Seeding complete!');
    console.log('   admin@safestream.com  / password123');
    console.log('   editor@safestream.com / password123');
    console.log('   viewer@safestream.com / password123\n');
  } catch (error) {
    console.error('❌ Seeding failed:', error.message);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
};

seed();
