require('dotenv').config();
const aiService = require('./services/aiService');
const fs = require('fs');

async function testAI() {
    console.log('🧪 Testing AI Service...');

    if (!process.env.GEMINI_API_KEY) {
        const errorMsg = '❌ GEMINI_API_KEY is missing from environment';
        console.error(errorMsg);
        fs.writeFileSync('ai_error.log', errorMsg);
        return;
    }
    console.log('🔑 Key present:', process.env.GEMINI_API_KEY.substring(0, 5) + '...');

    const ingredients = [
        { name: 'Eggs', quantity: 2, unit: 'pcs' },
        { name: 'Milk', quantity: 1, unit: 'cup' }
    ];

    try {
        const recipes = await aiService.generateRecipes(ingredients);
        console.log('\n✅ AI Generation Successful!');
        console.log(JSON.stringify(recipes, null, 2));
    } catch (error) {
        console.error('❌ AI Generation Failed! See ai_error.log');
        fs.writeFileSync('ai_error.log', `Error: ${error.message}\nStack: ${error.stack}`);
    }
}

testAI();
