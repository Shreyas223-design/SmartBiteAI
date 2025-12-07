require('dotenv').config();
const twilio = require('twilio');

async function getAccountNumbers() {
    try {
        const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

        console.log('🔄 Fetching Twilio Account Numbers...');

        // Fetch Incoming Phone Numbers (SMS)
        const numbers = await client.incomingPhoneNumbers.list({ limit: 5 });

        console.log('\n📱 Available SMS Numbers:');
        if (numbers.length === 0) {
            console.log(' - No phone numbers found. You might need to buy one in the Twilio Console.');
        } else {
            numbers.forEach(n => console.log(` - ${n.phoneNumber} (${n.friendlyName})`));
        }

        console.log('\nThis script checks what numbers you "own" in Twilio.');

    } catch (error) {
        console.error('❌ Error fetching numbers:', error.message);
    }
}

getAccountNumbers();
