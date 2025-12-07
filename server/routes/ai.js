const express = require('express');
const router = express.Router();
const aiService = require('../services/aiService');
const auth = require('../middleware/auth');

// @route   POST /api/ai/generate-recipes
// @desc    Generate recipes based on ingredients
// @access  Private
router.post('/generate-recipes', auth, async (req, res) => {
    try {
        const { ingredients, preferences } = req.body;

        if (!ingredients || ingredients.length === 0) {
            return res.status(400).json({ success: false, message: 'No ingredients provided' });
        }

        const recipes = await aiService.generateRecipes(ingredients, preferences);
        res.json({ success: true, data: recipes });
    } catch (error) {
        console.error('Recipe generation error:', error);
        console.error('Full Error Object:', JSON.stringify(error, null, 2)); // Log full error for debugging

        if (error.message.includes('AI_QUOTA_EXCEEDED') || error.message.includes('429')) {
            return res.status(429).json({
                success: false,
                message: 'Usage limit exceeded. Please try again later.',
                error: 'AI_QUOTA_EXCEEDED'
            });
        }

        if (error.message.includes('AI_ACCESS_DENIED')) {
            return res.status(503).json({
                success: false,
                message: 'AI Service Unavailable. Check your API limits or Google Cloud Project status.',
                error: 'AI_ACCESS_DENIED'
            });
        }

        res.status(500).json({ success: false, message: 'Failed to generate recipes', error: error.message });
    }
});

// @route   POST /api/ai/analyze-health
// @desc    Analyze health risk of a specific food
// @access  Private
router.post('/analyze-health', auth, async (req, res) => {
    try {
        const { foodName, healthProfile } = req.body;

        if (!foodName) {
            return res.status(400).json({ success: false, message: 'Food name required' });
        }

        const result = await aiService.analyzeHealthRisk(foodName, healthProfile || {});
        res.json({ success: true, data: result });
    } catch (error) {
        console.error('Health analysis error:', error);

        if (error.message.includes('AI_QUOTA_EXCEEDED') || error.message.includes('429')) {
            return res.status(429).json({
                success: false,
                message: 'AI Service is busy. Health analysis skipped.',
                error: 'AI_QUOTA_EXCEEDED'
            });
        }

        res.status(500).json({ success: false, message: 'Failed to analyze health risk' });
    }
});

// Diagnostic route
router.get('/test-ai-diagnostic', async (req, res) => {
    try {
        console.log('🧪 Running Diagnostic AI Test...');
        const ingredients = [
            { name: 'Eggs', quantity: 2, unit: 'pcs' },
            { name: 'Milk', quantity: 1, unit: 'cup' }
        ];
        const recipes = await aiService.generateRecipes(ingredients);
        res.json({ success: true, message: 'Diagnostic Passed', data: recipes });
    } catch (error) {
        console.error('❌ Diagnostic Failed:', error);
        res.status(500).json({
            success: false,
            message: 'Diagnostic Failed',
            error: error.message,
            stack: error.stack,
            env_key_partial: process.env.GEMINI_API_KEY ? process.env.GEMINI_API_KEY.substring(0, 5) : 'MISSING'
        });
    }
});

module.exports = router;
