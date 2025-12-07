require('dotenv').config();

async function listModels() {
    if (!process.env.GEMINI_API_KEY) {
        console.error('❌ No API key found');
        return;
    }

    try {
        const key = process.env.GEMINI_API_KEY;
        // Use v1beta endpoint
        const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${key}`;

        const response = await fetch(url);
        const data = await response.json();

        if (data.models) {
            console.log('---MODELS_START---');
            data.models.forEach(m => {
                if (m.supportedGenerationMethods && m.supportedGenerationMethods.includes('generateContent')) {
                    // Output strictly the name
                    console.log(m.name);
                }
            });
            console.log('---MODELS_END---');
        } else {
            console.error('❌ Failed to list models:', JSON.stringify(data, null, 2));
        }
    } catch (error) {
        console.error('❌ Error listing models:', error);
    }
}

listModels();
