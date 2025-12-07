const axios = require('axios');

async function debugRequest() {
    console.log('🚀 Sending test request to running server...');
    try {
        const response = await axios.post('http://localhost:5000/api/ai/generate-recipes', {
            ingredients: [
                { name: 'Chicken', quantity: 500, unit: 'g' },
                { name: 'Rice', quantity: 1, unit: 'kg' }
            ],
            preferences: {
                diet: 'None',
                allergies: 'None'
            }
        });
        console.log('✅ Response:', response.data);
    } catch (error) {
        console.error('❌ Request Failed!');
        if (error.response) {
            console.error('Status:', error.response.status);
            console.error('Data:', JSON.stringify(error.response.data, null, 2));
        } else {
            console.error('Error:', error.message);
        }
    }
}

debugRequest();
