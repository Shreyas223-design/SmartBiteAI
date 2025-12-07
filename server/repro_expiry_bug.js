require('dotenv').config();
const mongoose = require('mongoose');
const Food = require('./models/Food');
const User = require('./models/User');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/smartbiteai'; // Check your .env for actual URI

async function run() {
    try {
        await mongoose.connect(MONGO_URI);
        console.log('Connected to DB');

        // 1. Create a dummy user if needed, or find one
        let user = await User.findOne();
        if (!user) {
            console.log('No user found, cannot proceed.');
            process.exit(1);
        }
        console.log('User:', user._id);

        // 2. Create a food item expiring TODAY
        const today = new Date();
        const food = new Food({
            name: 'Test Expiry Item',
            expiryDate: today, // Expiring now
            userId: user._id,
            quantity: { amount: 1, unit: 'pieces' },
            entryMethod: 'manual'
        });
        await food.save();
        console.log(`Created food: ${food.name} | Expiry: ${food.expiryDate.toISOString().split('T')[0]}`);
        console.log(`Initial Status: ${food.expiryStatus} (Days: ${food.daysUntilExpiry})`);

        // 3. Update the food item to expire next month
        const nextMonth = new Date();
        nextMonth.setDate(nextMonth.getDate() + 30);

        // Simulate PUT update
        const updatedFood = await Food.findOneAndUpdate(
            { _id: food._id },
            { expiryDate: nextMonth },
            { new: true, runValidators: true } // This is what the route does
        );

        console.log(`Updated Expiry: ${updatedFood.expiryDate.toISOString().split('T')[0]}`);
        console.log(`Updated Status: ${updatedFood.expiryStatus} (Days: ${updatedFood.daysUntilExpiry})`);

        if (updatedFood.expiryStatus === 'expiring-today') {
            console.log('❌ BUG REPRODUCED: Status did not update!');
        } else {
            console.log('✅ Status updated correctly.');
        }

        // Cleanup
        await Food.deleteOne({ _id: food._id });
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

run();
