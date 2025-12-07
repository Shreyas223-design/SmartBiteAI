import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../utils/api';
import toast from 'react-hot-toast';

const AddFood = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  
  const editId = searchParams.get('edit');
  const isEditMode = !!editId;
  
  const [activeTab, setActiveTab] = useState('manual'); // scan, photo, manual
  const [isScanning, setIsScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState('');
  const [cameraStream, setCameraStream] = useState(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [scannedData, setScannedData] = useState(null);
  const [nutritionData, setNutritionData] = useState(null);
  const [healthRisks, setHealthRisks] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const searchAbortControllerRef = useRef(null);
  
  const [formData, setFormData] = useState({
    name: '',
    brand: '',
    barcode: '',
    category: '',
    quantity: { amount: '', unit: 'pieces' },
    quantityInput: '', // for values like 10gm, 20gm, 30gm
    productUnits: '', // food product units
    expiryDate: '',
    manufacturedDate: '',
    shelfLife: { value: '', unit: 'months' },
    ingredients: '',
    allergens: [],
    location: 'pantry',
    notes: '',
    estimatedValue: '', // in INR
    dateCalculationMode: 'direct' // 'direct', 'calculated'
  });

  const categories = [
    'Fruits', 'Vegetables', 'Dairy', 'Meat & Poultry', 'Fish & Seafood',
    'Grains & Cereals', 'Legumes', 'Nuts & Seeds', 'Beverages', 'Snacks',
    'Condiments & Sauces', 'Frozen Foods', 'Canned Foods', 'Bakery', 'Other'
  ];

  const units = [
    'pieces', 'grams', 'kilograms', 'milliliters', 'liters',
    'packets', 'cans', 'bottles', 'boxes', 'bags'
  ];

  const shelfLifeUnits = [
    'days', 'weeks', 'months', 'years'
  ];

  // Function to calculate expiry date from manufacture date and shelf life
  const calculateExpiryDate = (manufactureDate, shelfLifeValue, shelfLifeUnit) => {
    if (!manufactureDate || !shelfLifeValue) return '';
    
    const date = new Date(manufactureDate);
    const value = parseInt(shelfLifeValue);
    
    switch (shelfLifeUnit) {
      case 'days':
        date.setDate(date.getDate() + value);
        break;
      case 'weeks':
        date.setDate(date.getDate() + (value * 7));
        break;
      case 'months':
        date.setMonth(date.getMonth() + value);
        break;
      case 'years':
        date.setFullYear(date.getFullYear() + value);
        break;
      default:
        return '';
    }
    
    return date.toISOString().split('T')[0];
  };

  // Auto-calculate expiry date when manufacture date or shelf life changes
  const updateCalculatedDates = (newFormData) => {
    if (newFormData.dateCalculationMode === 'calculated' && 
        newFormData.manufacturedDate && 
        newFormData.shelfLife.value) {
      
      const calculatedExpiry = calculateExpiryDate(
        newFormData.manufacturedDate,
        newFormData.shelfLife.value,
        newFormData.shelfLife.unit
      );
      
      if (calculatedExpiry) {
        newFormData.expiryDate = calculatedExpiry;
      }
    }
    return newFormData;
  };

  const locations = [
    'pantry', 'refrigerator', 'freezer', 'cabinet', 'counter'
  ];

  // Load food data when in edit mode
  useEffect(() => {
    if (isEditMode && editId) {
      loadFoodData(editId);
    }
  }, [isEditMode, editId]);

  const loadFoodData = async (foodId) => {
    setIsLoading(true);
    try {
      const response = await api.get(`/api/foods/${foodId}`);
      if (response.data.success) {
        const food = response.data.data;
        
        // Safely set form data with proper defaults
        setFormData({
          name: food.name || '',
          brand: food.brand || '',
          barcode: food.barcode || '',
          category: food.category || '',
          quantity: {
            amount: food.quantity?.amount || '',
            unit: food.quantity?.unit || 'pieces'
          },
          quantityInput: food.quantityInput || '',
          productUnits: food.productUnits || '',
          expiryDate: food.expiryDate ? food.expiryDate.split('T')[0] : '',
          manufacturedDate: food.manufacturedDate ? food.manufacturedDate.split('T')[0] : '',
          shelfLife: {
            value: food.shelfLife?.value || '',
            unit: food.shelfLife?.unit || 'months'
          },
          ingredients: food.ingredients ? (Array.isArray(food.ingredients) ? food.ingredients.join(', ') : food.ingredients) : '',
          allergens: Array.isArray(food.allergens) ? food.allergens : (food.allergens ? [food.allergens] : []),
          location: food.location || 'pantry',
          notes: food.notes || '',
          estimatedValue: food.estimatedValue || '',
          dateCalculationMode: 'direct'
        });
        
        // Safely set nutrition data
        if (food.nutrition && typeof food.nutrition === 'object') {
          setNutritionData(food.nutrition);
        }
        
        // Safely set health risks data
        if (food.healthRisks && typeof food.healthRisks === 'object') {
          setHealthRisks(food.healthRisks);
        }
        
        toast.success('Food data loaded for editing');
      } else {
        throw new Error('Failed to load food data');
      }
    } catch (error) {
      console.error('Failed to load food data:', error);
      toast.error('Failed to load food data for editing');
      // Navigate back to inventory if loading fails
      navigate('/inventory');
    } finally {
      setIsLoading(false);
    }
  };

  // Start camera for barcode scanning
  const startCamera = async () => {
    try {
      setScanStatus('📷 Starting camera...');
      
      const constraints = {
        video: {
          facingMode: { ideal: 'environment' }, // Prefer back camera
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      };
      
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      setCameraStream(stream);
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setCameraActive(true);
        setIsScanning(true);
        setScanStatus('📱 Camera ready! Point at barcode to scan');
        
        // Start scanning after camera is ready
        videoRef.current.onloadedmetadata = () => {
          setScanStatus('🔍 Scanning for barcodes...');
          scanBarcode();
        };
      }
    } catch (error) {
      console.error('Camera access failed:', error);
      setScanStatus('❌ Camera access failed');
      toast.error('Camera access denied. Please allow camera access and try again.');
    }
  };

  // Stop camera
  const stopCamera = () => {
    if (cameraStream) {
      const tracks = cameraStream.getTracks();
      tracks.forEach(track => track.stop());
      setCameraStream(null);
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setIsScanning(false);
    setScanStatus('');
  };

  // Scan barcode from video
  const scanBarcode = async () => {
    if (!videoRef.current || !cameraActive) return;
    
    try {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      const context = canvas.getContext('2d');
      
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      context.drawImage(video, 0, 0);
      
      const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
      
      // Import jsQR dynamically
      const jsQR = (await import('jsqr')).default;
      const code = jsQR(imageData.data, imageData.width, imageData.height);
      
      if (code) {
        setScanStatus('✅ Barcode detected! Processing...');
        setScannedData({ barcode: code.data, type: 'barcode' });
        toast.success(`Barcode scanned: ${code.data}`);
        stopCamera();
        await lookupBarcode(code.data);
      } else {
        // Continue scanning
        if (isScanning) {
          setTimeout(scanBarcode, 100);
        }
      }
    } catch (error) {
      console.error('Barcode scanning error:', error);
      setScanStatus('⚠️ Scanning... Keep barcode in view');
      if (isScanning) {
        setTimeout(scanBarcode, 100);
      }
    }
  };

  // Capture photo for OCR
  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0);
      
      canvas.toBlob(async (blob) => {
        await processOCRImage(blob);
      }, 'image/jpeg', 0.8);
    }
  };

  // Process OCR image
  const processOCRImage = async (imageBlob) => {
    setIsLoading(true);
    try {
      const formData = new FormData();
      formData.append('image', imageBlob);
      
      const response = await api.post('/api/foods/ocr/extract-dates', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      
      if (response.data.success) {
        const { dates, extractedText } = response.data.data;
        
        // Update form with extracted dates
        setFormData(prev => ({
          ...prev,
          expiryDate: dates.expiry || prev.expiryDate,
          manufacturedDate: dates.manufactured || prev.manufacturedDate
        }));
        
        toast.success('Dates extracted successfully!');
        setActiveTab('manual'); // Switch to manual form
      }
    } catch (error) {
      console.error('OCR failed:', error);
      toast.error('Failed to extract dates from image');
    } finally {
      setIsLoading(false);
      stopCamera();
    }
  };

  // Handle file upload for OCR
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    // Only images are supported by the backend OCR endpoint
    if (file.type === 'application/pdf') {
      toast.error('PDF files are not supported for OCR. Please upload an image.');
      return;
    }
    
    setIsLoading(true);
    
    try {
      const formData = new FormData();
      formData.append('image', file);
      toast.loading('🖼️ Processing image file...');
      
      const response = await api.post('/api/foods/ocr/extract-dates', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      if (response.data.success) {
        const { dates } = response.data.data;
        
        // Update form with extracted dates
        setFormData(prev => ({
          ...prev,
          expiryDate: dates?.expiry || prev.expiryDate,
          manufacturedDate: dates?.manufactured || prev.manufacturedDate
        }));
        
        toast.success('✅ Dates extracted successfully!');
        setActiveTab('manual');
      } else {
        throw new Error(response.data.message || 'Failed to extract dates');
      }
    } catch (error) {
      console.error('OCR extraction failed:', error);
      const errorMessage = error.response?.data?.message || error.message || 'Failed to extract dates from image';
      toast.error(`❌ ${errorMessage}`);
    } finally {
      setIsLoading(false);
    }
  };

  // Lookup barcode
  const lookupBarcode = async (barcode) => {
    if (!barcode || barcode.length < 8) return;
    
    setIsLoading(true);
    try {
      const response = await api.get(`/api/foods/barcode/${barcode}`);
      
      if (response.data.success) {
        const data = response.data.data;
        setScannedData(data);
        setNutritionData(data.nutrition);
        
        // Pre-fill form with scanned data
        setFormData(prev => ({
          ...prev,
          name: data.name || prev.name,
          brand: data.brand || prev.brand,
          barcode: barcode,
          category: data.category || prev.category,
          ingredients: data.ingredients || prev.ingredients,
          allergens: data.allergens || prev.allergens
        }));
        
        toast.success('Product found! Data pre-filled.');
        setActiveTab('manual');
      } else {
        toast.error('Product not found in database');
      }
    } catch (error) {
      console.error('Barcode lookup failed:', error);
      toast.error('Failed to lookup barcode');
    } finally {
      setIsLoading(false);
    }
  };

  // Analyze health risks
  const analyzeHealthRisks = async (foodData) => {
    try {
      const response = await api.post('/api/foods/health-risk/analyze', 
        { foodData },
        { headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` } }
      );
      
      if (response.data.success) {
        setHealthRisks(response.data.data);
      }
    } catch (error) {
      console.error('Health risk analysis failed:', error);
    }
  };

  // Cancel search
  const cancelSearch = () => {
    if (searchAbortControllerRef.current) {
      searchAbortControllerRef.current.abort();
      searchAbortControllerRef.current = null;
    }
    setIsSearching(false);
    toast.info('Search cancelled');
  };

  // Search products by name
  const handleProductSearch = async () => {
    if (!searchQuery.trim()) { 
      toast.error('Enter a product name'); 
      return; 
    }
    
    // Cancel any existing search
    if (searchAbortControllerRef.current) {
      searchAbortControllerRef.current.abort();
    }
    
    // Create new abort controller for this search
    const abortController = new AbortController();
    searchAbortControllerRef.current = abortController;
    
    setIsSearching(true);
    setSearchResults([]);
    
    // Create a timeout promise that rejects after 15 seconds (backend returns basic product at 12s)
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => {
        if (!abortController.signal.aborted) {
          reject(new Error('Search timeout - service is taking too long'));
        }
      }, 15000);
    });
    
    try {
      // Race between the API call and timeout
      const resp = await Promise.race([
        api.get('/api/foods/search/products', { 
          params: { query: searchQuery.trim(), limit: 12 },
          timeout: 15000, // 15 second timeout (backend returns basic product at 12s if APIs fail)
          signal: abortController.signal
        }),
        timeoutPromise
      ]);
      
      // Check if request was aborted
      if (abortController.signal.aborted) {
        return;
      }
      
      if (resp.data && resp.data.success) {
        const products = resp.data.products || resp.data.data?.products || [];
        if (products.length > 0) {
          setSearchResults(products);
          const source = resp.data.source || '';
          const note = resp.data.note || '';
          
          if (note) {
            // Basic product entry created - show info message
            toast.success(`Product entry created. ${note}`, { duration: 5000 });
          } else {
            toast.success(`Found ${products.length} product${products.length === 1 ? '' : 's'}${source ? ` from ${source}` : ''}`);
          }
        } else {
          setSearchResults([]);
          toast.error(resp.data.error || 'No products found. Try a different search term.');
        }
      } else {
        setSearchResults([]);
        const errorMsg = resp.data?.error || resp.data?.message || 'No products found';
        toast.error(errorMsg);
      }
    } catch (err) {
      // Don't show error if request was cancelled
      if (abortController.signal.aborted || err.name === 'AbortError' || err.message === 'canceled') {
        return;
      }
      
      console.error('Product search failed:', err);
      setSearchResults([]);
      
      // Handle different error types
      let errorMsg = 'Failed to search products. ';
      
      if (err.code === 'ECONNREFUSED' || err.message?.includes('Cannot connect') || !err.response) {
        errorMsg = 'Cannot connect to server. Please check if the backend is running. You can still add products manually.';
        toast.error(errorMsg, { duration: 6000 });
        // Still allow manual entry
        setActiveTab('manual');
        return;
      } else if (err.code === 'ECONNABORTED' || err.message?.includes('timeout') || err.message?.includes('Search timeout')) {
        errorMsg = 'Search timed out. You can still add the product manually using the "Manual Entry" tab.';
        toast.error(errorMsg, { duration: 5000 });
        // Suggest manual entry
        setActiveTab('manual');
        return;
      } else if (err.response?.status === 500) {
        errorMsg = 'Server error. Please try again or add the product manually.';
      } else if (err.response?.data?.error) {
        errorMsg = err.response.data.error;
      } else if (err.response?.data?.message) {
        errorMsg = err.response.data.message;
      } else if (err.message) {
        errorMsg += err.message;
      } else {
        errorMsg = 'Please try again or add the product manually.';
      }
      
      toast.error(errorMsg, { duration: 5000 });
    } finally {
      if (!abortController.signal.aborted) {
        setIsSearching(false);
        searchAbortControllerRef.current = null;
      }
    }
  };

  // Handle input changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    const [parent, child] = name.includes('.') ? name.split('.') : [name];
    
    let newFormData = { ...formData };
    
    if (child) {
      newFormData[parent] = {
        ...newFormData[parent],
        [child]: value
      };
    } else {
      newFormData[name] = value;
    }
    
    // Auto-calculate expiry date if in calculated mode
    if (newFormData.dateCalculationMode === 'calculated' && 
        (['manufacturedDate', 'shelfLife.value', 'shelfLife.unit'].includes(name))) {
      newFormData = updateCalculatedDates(newFormData);
    }
    
    setFormData(newFormData);
    
    // Trigger barcode lookup when barcode is entered
    if (name === 'barcode' && value.length >= 8) {
      lookupBarcode(value);
    }
    
    // Analyze health risks when key fields change
    if (['name', 'ingredients', 'allergens'].includes(name)) {
      analyzeHealthRisks(newFormData);
    }
  };

  // Submit form
  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      // Validate required fields
      if (!formData.name.trim()) {
        toast.error('Food name is required');
        setIsLoading(false);
        return;
      }
      
      if (!formData.expiryDate) {
        toast.error('Expiry date is required');
        setIsLoading(false);
        return;
      }
      
      const submitData = {
        ...formData,
        nutrition: nutritionData,
        healthRisks: healthRisks
      };
      
      console.log('Submitting food data:', submitData);
      
      let response;
      if (isEditMode) {
        response = await api.put(`/api/foods/${editId}`, submitData);
      } else {
        response = await api.post('/api/foods/enhanced', submitData);
      }
      
      if (response.data.success) {
        toast.success(isEditMode ? 'Food item updated successfully! 🎉' : 'Food item added successfully! 🎉');
        
        if (!isEditMode) {
          // Reset form only for new items
          setFormData({
            name: '',
            brand: '',
            category: '',
            quantity: 1,
            unit: 'pieces',
            quantityInput: '',
            productUnits: '',
            expiryDate: '',
            manufacturedDate: '',
            barcode: '',
            ingredients: '',
            allergens: [],
            storageLocation: '',
            notes: '',
            dateCalculationMode: 'direct',
            shelfLife: {
              value: '',
              unit: 'months'
            }
          });
          setNutritionData(null);
          setHealthRisks(null);
        }
        
        navigate('/inventory');
      } else {
        throw new Error(response.data.message || `Failed to ${isEditMode ? 'update' : 'add'} food item`);
      }
    } catch (error) {
      console.error('Add food failed:', error);
      const errorMessage = error.response?.data?.message || error.message || 'Failed to add food item';
      toast.error(`❌ ${errorMessage}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="bg-white shadow rounded-lg">
        <div className="px-4 py-5 sm:p-6">
          <h1 className="text-3xl font-bold text-gray-900 mb-6">
            {isEditMode ? '✏️ Edit Food Item' : '🍎 Add Food Item'}
          </h1>
          
          {/* Tab Navigation */}
          <div className="border-b border-gray-200 mb-6">
            <nav className="-mb-px flex space-x-8">
              {[
                { id: 'scan', name: 'Barcode Scan', icon: '📱' },
                { id: 'photo', name: 'Photo OCR', icon: '📷' },
                { id: 'search', name: 'Search by Name', icon: '🔎' },
                { id: 'manual', name: 'Manual Entry', icon: '✏️' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`${
                    activeTab === tab.id
                      ? 'border-indigo-500 text-indigo-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  } whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm flex items-center space-x-2`}
                >
                  <span>{tab.icon}</span>
                  <span>{tab.name}</span>
                </button>
              ))}
            </nav>
          </div>

          {/* Barcode Scan Tab */}
          {activeTab === 'scan' && (
            <div className="space-y-6">
              <div className="text-center">
                <div className="mb-4">
                  <span className="text-6xl">📱</span>
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  Scan Barcode or QR Code
                </h3>
                <p className="text-gray-600 mb-4">
                  Use your camera to scan product barcodes for instant product information
                </p>
                
                {!cameraActive ? (
                  <div className="space-y-4">
                    <button
                      onClick={startCamera}
                      className="bg-indigo-600 text-white px-6 py-3 rounded-md hover:bg-indigo-700 transition-colors"
                    >
                      Start Camera
                    </button>
                    
                    <div className="mt-6">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Or enter barcode manually:
                      </label>
                      <input
                        type="text"
                        name="barcode"
                        value={formData.barcode}
                        onChange={handleInputChange}
                        placeholder="Enter barcode number"
                        className="block w-full max-w-xs mx-auto border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="relative">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      className="w-full max-w-md mx-auto rounded-lg shadow-lg"
                    />
                    <canvas ref={canvasRef} className="hidden" />
                    
                    {/* Scanning Status */}
                    {scanStatus && (
                      <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
                        <p className="text-sm text-blue-800 text-center font-medium">
                          {scanStatus}
                        </p>
                      </div>
                    )}
                    
                    <div className="mt-4 space-x-4">
                      <button
                        onClick={stopCamera}
                        className="bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700 transition-colors"
                      >
                        Stop Camera
                      </button>
                      <button
                        onClick={() => {
                          setScanStatus('🔍 Scanning for barcodes...');
                          scanBarcode();
                        }}
                        className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 transition-colors"
                        disabled={isScanning}
                      >
                        {isScanning ? 'Scanning...' : 'Scan Now'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Photo OCR Tab */}
          {activeTab === 'photo' && (
            <div className="space-y-6">
              <div className="text-center">
                <div className="mb-4">
                  <span className="text-6xl">📷</span>
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  Extract Dates from Photo
                </h3>
                <p className="text-gray-600 mb-4">
                  Take a photo of expiry, best before, or manufactured dates
                </p>
                
                {!cameraActive ? (
                  <div className="space-y-4">
                    <button
                      onClick={startCamera}
                      className="bg-indigo-600 text-white px-6 py-3 rounded-md hover:bg-indigo-700 transition-colors mr-4"
                    >
                      Take Photo
                    </button>
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="bg-gray-600 text-white px-6 py-3 rounded-md hover:bg-gray-700 transition-colors"
                    >
                      Upload Photo
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </div>
                ) : (
                  <div className="space-y-4">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      className="w-full max-w-md mx-auto rounded-lg border"
                    />
                    <canvas ref={canvasRef} className="hidden" />
                    <div className="flex space-x-4 justify-center">
                      <button
                        onClick={capturePhoto}
                        className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700"
                      >
                        Capture
                      </button>
                      <button
                        onClick={stopCamera}
                        className="bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Search by Name Tab */}
          {activeTab === 'search' && (
            <div className="space-y-6">
              <div className="text-center">
                <div className="mb-4">
                  <span className="text-6xl">🔎</span>
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  Search Products by Name
                </h3>
                <p className="text-gray-600 mb-4">
                  Find food products by name and quickly pre-fill details
                </p>
                {isSearching && (
                  <p className="text-sm text-blue-600 mb-2">
                    ⏳ Searching... This may take a few seconds. You can cancel if needed.
                  </p>
                )}
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter' && searchQuery.trim() && !isSearching) {
                        e.preventDefault();
                        handleProductSearch();
                      }
                    }}
                    placeholder="e.g., Amul milk, Maggi noodles, Parle-G"
                    className="w-full sm:w-96 border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 px-4 py-2"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={handleProductSearch}
                      className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      disabled={isSearching || !searchQuery.trim()}
                    >
                      {isSearching ? (
                        <span className="flex items-center gap-2">
                          <span className="animate-spin">⏳</span>
                          Searching...
                        </span>
                      ) : (
                        'Search'
                      )}
                    </button>
                    {isSearching && (
                      <button
                        onClick={cancelSearch}
                        className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Results */}
              <div>
                {searchResults.length === 0 ? (
                  <div className="text-center text-sm text-gray-500">No results yet</div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {searchResults.map((p, idx) => (
                      <div key={idx} className="border rounded-lg p-4 hover:shadow cursor-pointer"
                        onClick={async () => {
                          setFormData(prev => ({
                            ...prev,
                            name: p.name || prev.name,
                            brand: p.brand || prev.brand,
                            barcode: p.barcode || prev.barcode,
                            category: p.category || prev.category
                          }));
                          toast.success('Product selected. You can review and save.');
                          // Optionally fetch nutrition by name to prefill
                          try {
                            const n = p.name || '';
                            if (n) {
                              const nutritionResp = await api.get('/api/foods/nutrition/lookup', { params: { name: n } });
                              if (nutritionResp.data.success) {
                                setNutritionData(nutritionResp.data.data);
                              }
                            }
                          } catch (e) {
                            console.log('Nutrition lookup by name failed');
                          }
                          setActiveTab('manual');
                        }}
                      >
                        <div className="flex items-start space-x-3">
                          {p.image ? (
                            <img src={p.image} alt={p.name} className="w-12 h-12 object-cover rounded" />
                          ) : (
                            <div className="w-12 h-12 bg-gray-100 rounded flex items-center justify-center text-lg">🍽️</div>
                          )}
                          <div className="flex-1">
                            <div className="font-medium text-gray-900 line-clamp-1">{p.name || 'Unknown Product'}</div>
                            <div className="text-xs text-gray-500">{p.brand || '—'}</div>
                            <div className="text-xs text-gray-400">{p.barcode || ''}</div>
                            {p.category && <div className="text-xs text-gray-500">{p.category}</div>}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Manual Entry Tab */}
          {activeTab === 'manual' && (
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Basic Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Food Name *
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    required
                    className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                    placeholder="e.g., Organic Bananas"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Brand
                  </label>
                  <input
                    type="text"
                    name="brand"
                    value={formData.brand}
                    onChange={handleInputChange}
                    className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                    placeholder="e.g., Dole"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Category
                  </label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleInputChange}
                    className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                  >
                    <option value="">Select Category</option>
                    {categories.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Barcode
                  </label>
                  <input
                    type="text"
                    name="barcode"
                    value={formData.barcode}
                    onChange={handleInputChange}
                    className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                    placeholder="Scan or enter barcode"
                  />
                </div>
              </div>

              {/* Quantity */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    name="quantity.amount"
                    value={formData.quantity.amount}
                    onChange={handleInputChange}
                    required
                    min="0"
                    step="0.01"
                    className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                    placeholder="1"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Unit
                  </label>
                  <select
                    name="quantity.unit"
                    value={formData.quantity.unit}
                    onChange={handleInputChange}
                    className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                  >
                    {units.map(unit => (
                      <option key={unit} value={unit}>{unit}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Additional Quantity Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Quantity Input
                  </label>
                  <input
                    type="text"
                    name="quantityInput"
                    value={formData.quantityInput}
                    onChange={handleInputChange}
                    className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                    placeholder="e.g., 10gm, 20gm, 30gm"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Food Product Units
                  </label>
                  <input
                    type="text"
                    name="productUnits"
                    value={formData.productUnits}
                    onChange={handleInputChange}
                    className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                    placeholder="e.g., Pack of 6, Family size, Single serve"
                  />
                </div>
              </div>

              {/* Date Entry Mode Selection */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  📅 How would you like to enter dates?
                </label>
                <div className="flex space-x-4">
                  <label className="flex items-center cursor-pointer">
                    <input
                      type="radio"
                      name="dateCalculationMode"
                      value="direct"
                      checked={formData.dateCalculationMode === 'direct'}
                      onChange={handleInputChange}
                      className="mr-2"
                    />
                    <span className="text-sm text-gray-700">📝 Enter dates directly</span>
                  </label>
                  <label className="flex items-center cursor-pointer">
                    <input
                      type="radio"
                      name="dateCalculationMode"
                      value="calculated"
                      checked={formData.dateCalculationMode === 'calculated'}
                      onChange={handleInputChange}
                      className="mr-2"
                    />
                    <span className="text-sm text-gray-700">🧮 Calculate from manufacture date + shelf life</span>
                  </label>
                </div>
              </div>

              {/* Direct Date Entry Mode */}
              {formData.dateCalculationMode === 'direct' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Expiry Date *
                    </label>
                    <input
                      type="date"
                      name="expiryDate"
                      value={formData.expiryDate}
                      onChange={handleInputChange}
                      required
                      className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Manufactured Date
                    </label>
                    <input
                      type="date"
                      name="manufacturedDate"
                      value={formData.manufacturedDate}
                      onChange={handleInputChange}
                      className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>
                </div>
              )}

              {/* Calculated Date Entry Mode */}
              {formData.dateCalculationMode === 'calculated' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Manufactured Date *
                      </label>
                      <input
                        type="date"
                        name="manufacturedDate"
                        value={formData.manufacturedDate}
                        onChange={handleInputChange}
                        required
                        className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                      />
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Shelf Life (Best Before) *
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          name="shelfLife.value"
                          value={formData.shelfLife.value}
                          onChange={handleInputChange}
                          required
                          min="1"
                          className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                          placeholder="6"
                        />
                        <select
                          name="shelfLife.unit"
                          value={formData.shelfLife.unit}
                          onChange={handleInputChange}
                          className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                        >
                          {shelfLifeUnits.map(unit => (
                            <option key={unit} value={unit}>{unit}</option>
                          ))}
                        </select>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        e.g., "6 months" or "1 year" from manufacture date
                      </p>
                    </div>
                  </div>
                  
                  {/* Auto-calculated expiry date display */}
                  {formData.expiryDate && (
                    <div className="bg-green-50 border border-green-200 rounded-md p-4">
                      <div className="flex items-center">
                        <span className="text-green-600 text-lg mr-2">✅</span>
                        <div>
                          <p className="text-sm font-medium text-green-800">
                            Auto-calculated Expiry Date: {new Date(formData.expiryDate).toLocaleDateString()}
                          </p>
                          <p className="text-xs text-green-600">
                            Based on manufacture date + {formData.shelfLife.value} {formData.shelfLife.unit}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Additional Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Storage Location
                  </label>
                  <select
                    name="location"
                    value={formData.location}
                    onChange={handleInputChange}
                    className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                  >
                    {locations.map(loc => (
                      <option key={loc} value={loc}>
                        {loc.charAt(0).toUpperCase() + loc.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Estimated Value (₹ INR)
                  </label>
                  <input
                    type="number"
                    name="estimatedValue"
                    value={formData.estimatedValue}
                    onChange={handleInputChange}
                    min="0"
                    step="0.01"
                    className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                    placeholder="99.99"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Ingredients
                </label>
                <textarea
                  name="ingredients"
                  value={formData.ingredients}
                  onChange={handleInputChange}
                  rows={3}
                  className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="List ingredients separated by commas"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Notes
                </label>
                <textarea
                  name="notes"
                  value={formData.notes}
                  onChange={handleInputChange}
                  rows={2}
                  className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="Additional notes about this food item"
                />
              </div>

              {/* Health Risk Display */}
              {healthRisks && healthRisks.overallRisk !== 'safe' && (
                <div className={`p-4 rounded-md ${
                  healthRisks.overallRisk === 'harmful' ? 'bg-red-50 border border-red-200' :
                  healthRisks.overallRisk === 'risky' ? 'bg-yellow-50 border border-yellow-200' :
                  'bg-orange-50 border border-orange-200'
                }`}>
                  <h4 className={`font-medium ${
                    healthRisks.overallRisk === 'harmful' ? 'text-red-800' :
                    healthRisks.overallRisk === 'risky' ? 'text-yellow-800' :
                    'text-orange-800'
                  }`}>
                    ⚠️ Health Risk Detected
                  </h4>
                  <div className="mt-2 space-y-1">
                    {healthRisks.recommendations && healthRisks.recommendations.map((rec, index) => (
                      <p key={index} className={`text-sm ${
                        healthRisks.overallRisk === 'harmful' ? 'text-red-700' :
                        healthRisks.overallRisk === 'risky' ? 'text-yellow-700' :
                        'text-orange-700'
                      }`}>
                        • {rec}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {/* Nutrition Data Display */}
              {nutritionData && (() => {
                // Normalize to a display shape supporting either API format (macronutrients/micronutrients)
                // or stored flat schema (calories, protein, ...)
                const mac = nutritionData.macronutrients || nutritionData;
                const calories = mac?.calories ?? nutritionData.calories ?? 0;
                const protein = mac?.protein ?? nutritionData.protein ?? 0;
                const carbs = mac?.carbohydrates ?? nutritionData.carbohydrates ?? 0;
                const fat = mac?.fat ?? nutritionData.fat ?? 0;
                return (
                  <div className="bg-green-50 border border-green-200 p-4 rounded-md">
                    <h4 className="font-medium text-green-800 mb-2">✅ Nutrition Information Found</h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div>
                        <span className="font-medium">Calories:</span>
                        <span className="ml-1">{Number(calories) || 0}</span>
                      </div>
                      <div>
                        <span className="font-medium">Protein:</span>
                        <span className="ml-1">{Number(protein) || 0}g</span>
                      </div>
                      <div>
                        <span className="font-medium">Carbs:</span>
                        <span className="ml-1">{Number(carbs) || 0}g</span>
                      </div>
                      <div>
                        <span className="font-medium">Fat:</span>
                        <span className="ml-1">{Number(fat) || 0}g</span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Submit Button */}
              <div className="flex justify-end space-x-4">
                <button
                  type="button"
                  onClick={() => navigate('/inventory')}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="px-6 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                >
                  {isLoading ? (isEditMode ? 'Updating...' : 'Adding...') : (isEditMode ? 'Update Food Item' : 'Add Food Item')}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default AddFood;