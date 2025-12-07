const { GoogleGenerativeAI } = require('@google/generative-ai');

class AIService {
    constructor() {
        this.client = null;
        this.initialize();
        // List of models to try in order of preference
        this.models = [
            'gemini-1.5-flash',
            'gemini-1.0-pro',
            'gemini-pro'
        ];
        console.log('🤖 AI Service Loaded with Models:', this.models);
    }

    initialize() {
        try {
            if (process.env.GEMINI_API_KEY) {
                this.client = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
                console.log('✅ AI Service initialized. Key length:', process.env.GEMINI_API_KEY.length);
            } else {
                console.error('⚠️ AI Service: GEMINI_API_KEY missing! Envs available:', Object.keys(process.env).filter(k => k.includes('API')));
            }
        } catch (error) {
            console.error('❌ AI Service initialization failed:', error.message);
        }
    }

    /**
     * Tries to generate content using a list of models.
     * If one fails with 404 (Not Found) or 429 (Rate Limit), it tries the next.
     */
    async generateContentWithFallback(prompt) {
        if (!this.client) {
            throw new Error('AI Service not configured. Please add GEMINI_API_KEY to .env');
        }

        let lastError = null;

        for (const modelName of this.models) {
            try {
                console.log(`🤖 Attempting generation with model: ${modelName}`);
                const model = this.client.getGenerativeModel({ model: modelName });

                const result = await model.generateContent(prompt);
                const response = await result.response;
                const text = response.text();

                console.log(`✅ Success with model: ${modelName}`);
                return text;

            } catch (error) {
                console.warn(`⚠️ Failed with model ${modelName}: ${error.message}`);
                lastError = error;

                // If it's a logic error (like invalid prompt), don't retry. 
                // Only retry for network/model/quota errors.
                if (error.message.includes('400')) {
                    throw error;
                }

                // If it's a quota error (429), waiting might help, but for free tier usually it implies a longer wait.
                // We'll try the next model immediately, but flag it.
                if (error.message.includes('429') || error.message.includes('Too Many Requests')) {
                    console.warn(`⏳ Quota exceeded for ${modelName}. Switching models...`);
                }

                // Continue to next model...
            }
        }

        // If we exhausted all models
        console.error('❌ All fallback models failed.');

        // Check if the last error was a quota error to give a better message
        if (lastError) {
            if (lastError.message.includes('429') || lastError.message.includes('Too Many Requests')) {
                throw new Error('AI_QUOTA_EXCEEDED');
            }
            if (lastError.message.includes('404') || lastError.message.includes('Not Found')) {
                throw new Error('AI_ACCESS_DENIED'); // Likely project/billing/quota issue masking as 404
            }
        }

        throw lastError || new Error('All AI models failed');
    }

    async generateRecipes(ingredients, preferences = {}) {
        try {
            const itemsList = ingredients.map(i => `${i.name} (${i.quantity || ''} ${i.unit || ''})`).join(', ');

            const prompt = `
        You are a smart chef. I have these ingredients: ${itemsList}.
        My dietary preferences: ${preferences.diet || 'None'}. 
        Allergies: ${preferences.allergies || 'None'}.
        
        Please suggest 3 detailed recipes I can make. 
        Prioritize using the ingredients I have, especially if they are expiring soon.
        
        Return the response strictly in this JSON format (no markdown code blocks, just raw JSON):
        [
          {
            "title": "Recipe Name",
            "time": "30 mins",
            "difficulty": "Easy",
            "ingredients": ["Item 1", "Item 2"],
            "instructions": ["Step 1", "Step 2"],
            "calories": 500
          }
        ]
      `;

            let text = await this.generateContentWithFallback(prompt);

            // Clean up markdown if present
            text = text.replace(/```json/g, '').replace(/```/g, '').trim();

            return JSON.parse(text);
        } catch (error) {
            console.error('Recipe generation final failure:', error);
            throw new Error(`AI Busy or Unavailable: ${error.message}`);
        }
    }

    async analyzeHealthRisk(foodName, healthProfile) {
        try {
            const prompt = `
            Analyze if "${foodName}" is safe for a person with: 
            Conditions: ${healthProfile.conditions || 'None'}.
            Allergies: ${healthProfile.allergies || 'None'}.

            Return strictly JSON:
            {
                "risk": "Safe" | "Moderate" | "Risky",
                "reason": "Short explanation why."
            }
        `;

            let text = await this.generateContentWithFallback(prompt);
            text = text.replace(/```json/g, '').replace(/```/g, '').trim();

            return JSON.parse(text);
        } catch (error) {
            console.error('Health analysis failed:', error);
            return { risk: 'unknown', reason: 'AI Service unavailable' };
        }
    }
}

module.exports = new AIService();
