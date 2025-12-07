require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/smartbite';

async function checkUser() {
    try {
        await mongoose.connect(MONGO_URI);

        // Find the most recently updated user (likely the one being tested)
        const user = await User.findOne().sort({ updatedAt: -1 });

        if (!user) {
            console.log('❌ No users found in database.');
            process.exit(0);
        }

        console.log('--- User Debug Info ---');
        console.log('ID:', user._id);
        console.log('Name:', user.username);
        console.log('Email:', user.email);
        console.log('Phone:', user.phone || '(Not Set)');
        console.log('WhatsApp:', user.whatsapp || '(Not Set)');

        console.log('\n--- Preferences ---');
        console.log(JSON.stringify(user.notificationPreferences, null, 2));

        console.log('\n--- Checks ---');
        if (!user.whatsapp) {
            console.log('❌ WhatsApp number is MISSING in profile.');
        } else {
            console.log('✅ WhatsApp number exists:', user.whatsapp);
        }

        const startWithPlus = user.whatsapp && user.whatsapp.trim().startsWith('+');
        if (!startWithPlus) {
            console.log('⚠️ WhatsApp number should start with country code (e.g. +91...)');
        }

        process.exit(0);
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

checkUser();
