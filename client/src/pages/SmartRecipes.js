import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import toast from 'react-hot-toast';

const SmartRecipes = () => {
    const [foods, setFoods] = useState([]);
    const [selectedFoods, setSelectedFoods] = useState([]);
    const [generatedRecipes, setGeneratedRecipes] = useState([]);
    const [loading, setLoading] = useState(false);
    const [loadingFoods, setLoadingFoods] = useState(true);

    useEffect(() => {
        fetchFoods();
    }, []);

    const fetchFoods = async () => {
        try {
            const response = await api.get('/api/foods');
            if (response.data.success) {
                setFoods(response.data.data);
            }
        } catch (error) {
            console.error('Failed to fetch foods:', error);
            toast.error('Failed to load inventory');
        } finally {
            setLoadingFoods(false);
        }
    };

    const toggleFoodSelection = (food) => {
        if (selectedFoods.find(f => f._id === food._id)) {
            setSelectedFoods(selectedFoods.filter(f => f._id !== food._id));
        } else {
            setSelectedFoods([...selectedFoods, {
                name: food.name,
                quantity: food.quantity?.amount,
                unit: food.quantity?.unit
            }]);
        }
    };

    const selectExpiringFoods = () => {
        const expiring = foods.filter(f => {
            if (!f.expiryDate) return false;
            const days = Math.ceil((new Date(f.expiryDate) - new Date()) / (1000 * 60 * 60 * 24));
            return days <= 3;
        });

        // Map to simplified object structure
        const mapped = expiring.map(f => ({
            _id: f._id, // Keep ID for toggle logic
            name: f.name,
            quantity: f.quantity?.amount,
            unit: f.quantity?.unit
        }));

        // Use ID matching to prevent duplicates in state, though we are replacing state mostly
        // For simplicity, just set these as selected
        setSelectedFoods(mapped);
        toast.success(`Selected ${mapped.length} expiring items`);
    };

    const generateRecipes = async () => {
        if (selectedFoods.length === 0) {
            toast.error('Please select at least one ingredient');
            return;
        }

        setLoading(true);
        setGeneratedRecipes([]);

        try {
            const response = await api.post('/api/ai/generate-recipes', {
                ingredients: selectedFoods,
                preferences: {
                    diet: 'Any', // Could filter from user profile in future
                    allergies: 'None'
                }
            });

            if (response.data.success) {
                setGeneratedRecipes(response.data.data);
                toast.success('Recipes generated successfully!');
            }
        } catch (error) {
            console.error('Recipe generation failed:', error);
            toast.error('Failed to generate recipes. Try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-gray-900">👨‍🍳 AI Chef</h1>
                <p className="mt-2 text-gray-600">
                    Select ingredients from your inventory to generate custom recipes instantly.
                </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Ingredient Selection */}
                <div className="bg-white shadow rounded-lg p-6 lg:col-span-1 h-fit">
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="text-xl font-semibold text-gray-900">Pantry</h2>
                        <button
                            onClick={selectExpiringFoods}
                            className="text-sm text-red-600 hover:text-red-800 font-medium"
                        >
                            Select Expiring
                        </button>
                    </div>

                    <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                        {loadingFoods ? (
                            <div className="text-center py-4">Loading pantry...</div>
                        ) : foods.length === 0 ? (
                            <div className="text-center py-4 text-gray-500">Pantry is empty</div>
                        ) : (
                            foods.map(food => {
                                const isSelected = selectedFoods.find(f => f._id === food._id) || selectedFoods.find(f => f.name === food.name && f.quantity === food.quantity?.amount); // Fallback ID check logic
                                return (
                                    <div
                                        key={food._id}
                                        onClick={() => toggleFoodSelection(food)}
                                        className={`p-3 rounded-md border cursor-pointer transition-colors ${isSelected ? 'bg-indigo-50 border-indigo-500' : 'hover:bg-gray-50 border-gray-200'
                                            }`}
                                    >
                                        <div className="flex justify-between items-center">
                                            <span className="font-medium">{food.name}</span>
                                            <span className="text-sm text-gray-500">
                                                {food.quantity?.amount} {food.quantity?.unit}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>

                    <div className="mt-6">
                        <button
                            onClick={generateRecipes}
                            disabled={loading || selectedFoods.length === 0}
                            className={`w-full py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white ${loading || selectedFoods.length === 0
                                    ? 'bg-gray-400 cursor-not-allowed'
                                    : 'bg-indigo-600 hover:bg-indigo-700 focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500'
                                }`}
                        >
                            {loading ? 'Generating...' : `Generate Recipes (${selectedFoods.length})`}
                        </button>
                    </div>
                </div>

                {/* Recipe Results */}
                <div className="lg:col-span-2">
                    {generatedRecipes.length > 0 ? (
                        <div className="grid grid-cols-1 gap-6">
                            {generatedRecipes.map((recipe, index) => (
                                <div key={index} className="bg-white shadow rounded-lg overflow-hidden border border-gray-200">
                                    <div className="p-6">
                                        <div className="flex justify-between items-start">
                                            <h3 className="text-2xl font-bold text-gray-900">{recipe.title}</h3>
                                            <div className="flex space-x-2">
                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                                    {recipe.time}
                                                </span>
                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                                    {recipe.difficulty}
                                                </span>
                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                                                    {recipe.calories} kcal
                                                </span>
                                            </div>
                                        </div>

                                        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                                            <div>
                                                <h4 className="text-lg font-medium text-gray-900 mb-2">Ingredients</h4>
                                                <ul className="list-disc pl-5 space-y-1 text-gray-600">
                                                    {recipe.ingredients.map((ing, i) => (
                                                        <li key={i}>{ing}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                            <div>
                                                <h4 className="text-lg font-medium text-gray-900 mb-2">Instructions</h4>
                                                <ol className="list-decimal pl-5 space-y-2 text-gray-600">
                                                    {recipe.instructions.map((step, i) => (
                                                        <li key={i}>{step}</li>
                                                    ))}
                                                </ol>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="bg-white shadow rounded-lg p-12 text-center h-full flex flex-col justify-center items-center">
                            <span className="text-6xl mb-4">🧑‍🍳</span>
                            {loading ? (
                                <div>
                                    <h3 className="text-xl font-medium text-gray-900">Thinking...</h3>
                                    <p className="mt-2 text-gray-500">Our AI Chef is creating recipes for you.</p>
                                </div>
                            ) : (
                                <div>
                                    <h3 className="text-xl font-medium text-gray-900">Ready to Cook?</h3>
                                    <p className="mt-2 text-gray-500">Select ingredients from the pantry to see magic happen.</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SmartRecipes;
