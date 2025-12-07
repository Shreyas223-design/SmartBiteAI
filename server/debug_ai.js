require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');

async function testModels() {
    console.log('🧪 Testing Gemini Models...');

    if (!process.env.GEMINI_API_KEY) {
        console.error('❌ GEMINI_API_KEY missing');
        return;
    }

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const modelsToTest = [
        'gemini-1.5-flash',
        'gemini-2.0-flash',
        'gemini-pro',
        'gemini-1.5-pro-latest',
        'gemini-1.0-pro'
    ];

    for (const modelName of modelsToTest) {
        console.log(`\n👉 Testing model: ${modelName}`);
        try {
            const model = genAI.getGenerativeModel({ model: modelName });
            const result = await model.generateContent("Say hello");
            const response = await result.response;
            console.log(`✅ SUCCESS! Response: ${response.text()}`);
            return; // Stop after first success
        } catch (error) {
            console.log(`❌ FAILED: ${error.message}`);
            if (error.response) {
                console.log(`   Status: ${error.response.status}`);
                console.log(`   Details: ${JSON.stringify(error.response.data || error.response)}`);
            }
        }
    }
}

testModels();
