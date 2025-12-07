require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');
const fs = require('fs');

const LOG_FILE = 'debug_output.log';

function log(message) {
    console.log(message);
    fs.appendFileSync(LOG_FILE, message + '\n');
}

async function testModels() {
    // Clear previous log
    fs.writeFileSync(LOG_FILE, '');

    log('🧪 Starting Deep Debug of Gemini API...');

    if (!process.env.GEMINI_API_KEY) {
        log('❌ GEMINI_API_KEY missing');
        return;
    }
    log(`🔑 API Key found (${process.env.GEMINI_API_KEY.substring(0, 8)}...)`);

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

    // List of probable models to test
    const modelsToTest = [
        'gemini-1.5-flash',
        'gemini-2.0-flash',
        'gemini-pro',
        'gemini-1.0-pro'
    ];

    for (const modelName of modelsToTest) {
        log(`\n----------------------------------------`);
        log(`👉 Testing Model: "${modelName}"`);
        try {
            const model = genAI.getGenerativeModel({ model: modelName });

            // Simple prompt
            const prompt = "Reply with just the word 'Working'";
            log(`   Sending prompt: "${prompt}"`);

            const result = await model.generateContent(prompt);
            const response = await result.response;
            const text = response.text();

            log(`✅ SUCCESS! Output: "${text}"`);
            log(`🎉 MODEL "${modelName}" IS WORKING! USE THIS ONE.`);
            return;
        } catch (error) {
            log(`❌ FAILED.`);
            log(`   Error Message: ${error.message}`);

            if (error.response) {
                log(`   HTTP Status: ${error.response.status}`);
                log(`   Status Text: ${error.response.statusText}`);
            }
            if (error.errorDetails) {
                log(`   Error Details: ${JSON.stringify(error.errorDetails)}`);
            }
        }
    }
    log(`\n❌ ALL MODELS FAILED.`);
}

testModels();
