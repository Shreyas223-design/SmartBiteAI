require('dotenv').config();
const twilio = require('twilio');

console.log('--- Twilio Test Script ---');
console.log('Account SID:', process.env.TWILIO_ACCOUNT_SID);
console.log('Auth Token:', process.env.TWILIO_AUTH_TOKEN ? '***' : 'Missing');

try {
    const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    console.log('✅ Twilio Client Initialized');

    // Try sending a test message to self if possible, or just listing messages to verify auth
    client.messages.list({ limit: 1 })
        .then(messages => console.log('✅ Auth success! Fetched messages count:', messages.length))
        .catch(err => console.error('❌ Auth failed:', err.message));

} catch (error) {
    console.error('❌ Initialization failed:', error);
}
