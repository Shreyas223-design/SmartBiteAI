require('dotenv').config();
const mongoose = require('mongoose');
const notificationService = require('./services/notificationService');

const TEST_PHONE = process.env.TWILIO_PHONE_NUMBER; // Send to self for safety/test

async function test() {
    try {
        console.log('--- Manual Notification Test ---');

        // We need to wait a moment for init
        await new Promise(r => setTimeout(r, 1000));

        if (!notificationService.twilioClient) {
            console.error('❌ Twilio Client NOT initialized in service!');
            process.exit(1);
        }
        console.log('✅ Twilio Client IS initialized.');

        console.log(`📤 Sending SMS to ${TEST_PHONE}...`);
        const smsResult = await notificationService.sendSMSNotification(TEST_PHONE, {
            title: 'Integration Verified',
            message: 'Twilio integration is fully operational on the server!'
        });
        console.log('SMS Result:', smsResult);

        console.log(`📤 Sending WhatsApp to ${TEST_PHONE}...`);
        const waResult = await notificationService.sendWhatsAppNotification(TEST_PHONE, {
            title: 'Integration Verified',
            message: 'Twilio WhatsApp integration is fully operational!',
            recommendations: ['Great job!']
        });
        console.log('WhatsApp Result:', waResult);

        process.exit(0);
    } catch (error) {
        console.error('❌ Test failed:', error);
        process.exit(1);
    }
}

test();
