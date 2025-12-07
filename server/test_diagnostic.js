const axios = require('axios');
async function test() {
    try {
        const res = await axios.get('http://localhost:5000/api/ai/test-ai-diagnostic');
        console.log('✅ Diagnostic Result:', JSON.stringify(res.data, null, 2));
    } catch (e) {
        console.log('❌ Diagnostic Error:', e.response ? e.response.data : e.message);
    }
}
test();
