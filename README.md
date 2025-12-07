# 🍎 SmartBite AI

> Intelligent Food Inventory & Health Management System

SmartBite AI is a modern web application designed to help users manage their food inventory, reduce waste through intelligent expiry tracking, and make healthier dietary choices using AI-powered analysis.

## 🚀 Key Features

### 📦 Food Inventory Management
- **Smart Tracking**: Track food items with detailed metadata (expiry, quantity, brand).
- **Barcode & QR Scanning**: Quickly add items using device camera.
- **OCR Integration**: Scan product labels to text (Tesseract.js).
- **Expiry Dashboard**: Visual indicators for expiring and expired items.

### 🧠 AI Chef & Health Analysis (Powered by Google Gemini)
- **AI Recipe Generator**: Suggests recipes based on *available* ingredients in your inventory.
- **Health Risk Assessment**: Analyzes food items against your specific health profile (allergies, conditions) to flag risks.
- **Intelligent Fallback**: Robust error handling that provides feedback even when AI services are busy.

### 🔔 Smart Notifications
- **Multi-Channel Alerts**: Email, SMS, and WhatsApp notifications (via Twilio).
- **Real-Time Updates**: In-app notifications using Socket.IO.
- **Expiry Warnings**: Automated alerts before items spoil.

### 👤 User-Centric Design
- **Personalized Profile**: Manages dietary preferences, allergies, and health conditions.
- **Reactive UI**: Built with React 19 and Tailwind CSS for a premium, responsive experience.
- **Secure Auth**: JWT-based authentication with encrypted data storage.

## 🛠️ Tech Stack

**Frontend:**
- React 19, Tailwind CSS, React Router 6
- Axios, React Hot Toast
- `jsqr` (QR Code), `tesseract.js` (OCR)

**Backend:**
- Node.js, Express.js
- MongoDB (Mongoose)
- Socket.IO (Real-time)
- Google Gemini API (AI Features)
- Nodemailer, Twilio SDK

## 🚧 Project Status

- **Phase 1: Foundation** ✅ Completed
  - Auth, Profiles, Basic UI
- **Phase 2: Core Features** ✅ Completed
  - Inventory CRUD, Expiry Logic, Notification System
- **Phase 3: AI & Intelligence** 🔄 In Progress / Mostly Done
  - AI Recipes (Live), Health Analysis (Live), OCR (Beta)

## 📄 Documentation

For a deep dive into the architecture and features:
- [Project Documentation](./PROJECT_DOCUMENTATION.md)
- [Execution Guide](./EXECUTION_GUIDE.md) - **Read this to run the app!**

---
*Built with ❤️ by the SmartBite AI Team*