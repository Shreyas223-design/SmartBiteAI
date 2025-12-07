# 📱 WhatsApp Notification Testing Guide

## Prerequisites

### 1. Twilio Account Setup
1. Sign up at https://console.twilio.com/
2. Get your credentials:
   - **Account SID** (starts with "AC")
   - **Auth Token**
   - **Phone Number** (for SMS)
   - **WhatsApp Number** (usually +14155238886 for sandbox)

### 2. Configure Environment Variables
Add to your `server/.env` file:
```env
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your-actual-auth-token
TWILIO_PHONE_NUMBER=+1234567890
TWILIO_WHATSAPP_NUMBER=+14155238886
```

### 3. Set Up Your WhatsApp Number in Profile
1. Go to **Profile** page in the app
2. Add your **WhatsApp number** in international format:
   - Format: `+91XXXXXXXXXX` (with country code)
   - Example: `+919876543210` for India
   - Example: `+1234567890` for US
3. **Save** your profile

### 4. Enable WhatsApp Notifications
1. Go to **Notifications** page (or Profile → Notification Preferences)
2. Enable **WhatsApp Notifications** toggle
3. Click **Save Preferences**

## Testing Methods

### Method 1: Using Test Button (Recommended)
1. Go to **Notifications** page
2. Scroll to **"🧪 Test Notifications"** section
3. Click **"Test WhatsApp"** button
4. Wait for success message
5. Check your WhatsApp for the test message

### Method 2: Using API Directly
```bash
# Using curl
curl -X POST http://localhost:5000/api/notifications/test \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"channel": "whatsapp"}'
```

### Method 3: Test with Real Food Item
1. Add a food item that expires soon (within 3 days)
2. You should receive WhatsApp notification automatically
3. Or add a food with allergens matching your profile

## Troubleshooting

### Issue: "WhatsApp number not set in profile"
**Solution:**
- Go to Profile page
- Add your WhatsApp number in international format (+country code)
- Save profile
- Try test again

### Issue: "WhatsApp service not configured"
**Solution:**
- Check your `.env` file has valid Twilio credentials
- Account SID must start with "AC"
- Restart your backend server after updating `.env`

### Issue: "Twilio Account SID is invalid"
**Solution:**
- Make sure your Account SID starts with "AC"
- Remove any spaces or extra characters
- Get fresh credentials from Twilio console

### Issue: Not receiving WhatsApp messages
**Check:**
1. ✅ Twilio credentials are correct in `.env`
2. ✅ WhatsApp number is set in Profile (international format)
3. ✅ WhatsApp notifications are enabled in preferences
4. ✅ Backend server is running
5. ✅ Check Twilio console for message logs
6. ✅ For sandbox: Send "join [keyword]" to Twilio WhatsApp number first

### Issue: "Failed to send WhatsApp notification"
**Check backend console for:**
- Error messages about Twilio
- Whether Twilio client initialized successfully
- Phone number formatting issues

## WhatsApp Sandbox Setup (For Testing)

If using Twilio sandbox:
1. Send WhatsApp message to: `+1 415 523 8886`
2. Send code: `join [your-keyword]`
3. You'll receive confirmation
4. Now you can receive test messages

## Expected Results

### Success Response:
```json
{
  "success": true,
  "message": "Test notification sent via: WhatsApp",
  "data": {
    "results": {
      "whatsapp": {
        "success": true,
        "sid": "SMxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
      }
    }
  }
}
```

### Test Message You'll Receive:
```
🧪 SmartBite AI Test Notification

This is a test WhatsApp notification from SmartBite AI! If you received this, your WhatsApp notifications are working correctly. 🎉

💡 Recommendations:
• Your WhatsApp notifications are configured properly
• You will receive alerts for expiring foods
• Health warnings will also be sent via WhatsApp
```

## Verification Checklist

- [ ] Twilio account created
- [ ] Twilio credentials added to `.env`
- [ ] Backend server restarted after `.env` update
- [ ] WhatsApp number added in Profile (international format)
- [ ] WhatsApp notifications enabled in preferences
- [ ] Test button clicked
- [ ] Success message received
- [ ] WhatsApp message received on phone

## Next Steps

Once test works:
1. Add food items with expiry dates
2. You'll receive automated WhatsApp notifications for:
   - Expiring foods (based on your preference days)
   - Expired foods (hourly checks)
   - Health risk alerts
   - Weekly summaries (Sundays)

## Support

If issues persist:
1. Check backend console logs
2. Check Twilio console for message status
3. Verify phone number format (must include country code)
4. Ensure WhatsApp number matches the one in your profile

