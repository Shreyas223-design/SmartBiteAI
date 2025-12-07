# 🚀 Execution Guide: SmartBite AI

Follow these steps to set up and run the SmartBite AI application locally.

## Prerequisities

- **Node.js** (v18 or higher recommended)
- **MongoDB** (Local instance or Atlas connection string)
- **Google Cloud API Key** (for Gemini AI features)
- **Twilio Account** (optional, for SMS/WhatsApp)
- **Gmail Account** (optional, for Email notifications)

## 1. Environment Setup

### Backend (.env)
Navigate to the `server` directory and create a `.env` file:
```bash
PORT=5000
MONGO_URI=mongodb://localhost:27017/smartbite-ai
JWT_SECRET=your_jwt_secret_key_here

# AI Service (Required for Chef & Health Analysis)
GEMINI_API_KEY=your_google_gemini_api_key

# Notifications (Optional)
EMAIL_SERVICE=gmail
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_specific_password
TWILIO_ACCOUNT_SID=your_twilio_sid
TWILIO_AUTH_TOKEN=your_twilio_token
TWILIO_PHONE_NUMBER=your_twilio_phone_number
```

### Frontend (.env)
Navigate to the `client` directory and create a `.env` file (optional if defaults work):
```bash
REACT_APP_API_URL=http://localhost:5000
```

## 2. Installation

Install dependencies for **both** server and client.

**Terminal 1 (Server):**
```bash
cd server
npm install
```

**Terminal 2 (Client):**
```bash
cd client
npm install
```

## 3. Running the Application

You need to run the backend and frontend simultaneously.

**Start Backend:**
```bash
cd server
node index.js
# OR for auto-restart on changes
npm run dev
```
*Server runs on http://localhost:5000*

**Start Frontend:**
```bash
cd client
npm start
```
*Client runs on http://localhost:3000*

## 4. Verification

1. Open http://localhost:3000 in your browser.
2. Register a new user account.
3. Go to **Inventory** and add a food item (e.g., "Milk").
4. Go to **AI Chef** and click "Generate Recipes" to test the AI integration.
   - *Note: If you see "Service Unavailable", check your Google API quota.*

## Troubleshooting

- **EADDRINUSE Error**: Port 5000 is busy. Kill the process or change PORT in `.env`.
- **MongoDB Connection Error**: Ensure your MongoDB service is running (`mongod`).
- **AI 404/429 Errors**: Check your Google Cloud API key limits. The app currently handles these by showing a specialized error message.
