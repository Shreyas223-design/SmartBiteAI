const express = require('express');
const auth = require('../middleware/auth');
const notificationService = require('../services/notificationService');
const User = require('../models/User');

const router = express.Router();

// Get user notifications
router.get('/', auth, async (req, res) => {
  try {
    const { limit = 20, skip = 0, unreadOnly = false } = req.query;

    const user = await User.findById(req.user._id).select('notifications');
    let notifications = user?.notifications || [];

    // Filter unread only if requested
    if (unreadOnly === 'true') {
      notifications = notifications.filter(notif => !notif.read);
    }

    // Sort by creation date (newest first)
    notifications.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Apply pagination
    const paginatedNotifications = notifications.slice(parseInt(skip), parseInt(skip) + parseInt(limit));

    res.json({
      success: true,
      data: {
        notifications: paginatedNotifications,
        total: notifications.length,
        unreadCount: notifications.filter(n => !n.read).length
      }
    });
  } catch (error) {
    console.error('Get notifications failed:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch notifications', error: error.message });
  }
});

// Mark notification as read
router.patch('/:notificationId/read', auth, async (req, res) => {
  try {
    const { notificationId } = req.params;

    const result = await notificationService.markNotificationAsRead(req.user._id, notificationId);

    if (result.success) {
      res.json({ success: true, message: 'Notification marked as read' });
    } else {
      res.status(400).json({ success: false, message: result.error });
    }
  } catch (error) {
    console.error('Mark notification as read failed:', error);
    res.status(500).json({ success: false, message: 'Failed to mark notification as read', error: error.message });
  }
});

// Mark all notifications as read
router.patch('/read-all', auth, async (req, res) => {
  try {
    await User.updateOne(
      { _id: req.user._id },
      { $set: { 'notifications.$[].read': true } }
    );

    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    console.error('Mark all notifications as read failed:', error);
    res.status(500).json({ success: false, message: 'Failed to mark all notifications as read', error: error.message });
  }
});

// Delete notification
router.delete('/:notificationId', auth, async (req, res) => {
  try {
    const { notificationId } = req.params;

    await User.updateOne(
      { _id: req.user._id },
      { $pull: { notifications: { _id: notificationId } } }
    );

    res.json({ success: true, message: 'Notification deleted' });
  } catch (error) {
    console.error('Delete notification failed:', error);
    res.status(500).json({ success: false, message: 'Failed to delete notification', error: error.message });
  }
});

// Clear all notifications
router.delete('/', auth, async (req, res) => {
  try {
    await User.updateOne(
      { _id: req.user._id },
      { $set: { notifications: [] } }
    );

    res.json({ success: true, message: 'All notifications cleared' });
  } catch (error) {
    console.error('Clear all notifications failed:', error);
    res.status(500).json({ success: false, message: 'Failed to clear notifications', error: error.message });
  }
});

// Update notification preferences
router.put('/preferences', auth, async (req, res) => {
  try {
    const { notificationPreferences } = req.body;

    if (!notificationPreferences) {
      return res.status(400).json({ success: false, message: 'Notification preferences are required' });
    }

    // Convert flat structure to nested schema structure
    const dbPreferences = {
      channels: {
        email: notificationPreferences.email ?? true,
        sms: notificationPreferences.sms ?? false,
        whatsapp: notificationPreferences.whatsapp ?? false,
        inApp: notificationPreferences.inApp ?? true
      },
      expiryDays: notificationPreferences.expiryDays || 3,
      notificationTime: notificationPreferences.notificationTime || '09:00',
      types: {
        expiry: notificationPreferences.expiryReminders ?? true,
        healthWarnings: notificationPreferences.healthWarnings ?? true,
        suggestions: notificationPreferences.recommendations ?? true,
        summaries: notificationPreferences.weeklySummary ?? true
      }
    };

    await User.findByIdAndUpdate(
      req.user._id,
      { notificationPreferences: dbPreferences },
      { new: true, runValidators: true }
    );

    // Return the flat structure back
    res.json({ success: true, message: 'Notification preferences updated', data: notificationPreferences });
  } catch (error) {
    console.error('Update notification preferences failed:', error);
    res.status(500).json({ success: false, message: 'Failed to update notification preferences', error: error.message });
  }
});

// Get notification preferences
router.get('/preferences', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('notificationPreferences');
    const prefs = user.notificationPreferences || {};
    const channels = prefs.channels || {};
    const types = prefs.types || {};

    // Flatten the structure for the frontend
    const flatPreferences = {
      email: channels.email ?? true,
      sms: channels.sms ?? false,
      whatsapp: channels.whatsapp ?? false,
      inApp: channels.inApp ?? true,

      expiryDays: prefs.expiryDays || 3,
      notificationTime: prefs.notificationTime || '09:00',

      expiryReminders: types.expiry ?? true,
      healthWarnings: types.healthWarnings ?? true,
      recommendations: types.suggestions ?? true,
      weeklySummary: types.summaries ?? true
    };

    res.json({ success: true, data: flatPreferences });
  } catch (error) {
    console.error('Get notification preferences failed:', error);
    res.status(500).json({ success: false, message: 'Failed to get notification preferences', error: error.message });
  }
});

// Send test notification
router.post('/test', auth, async (req, res) => {
  try {
    const { type = 'test', channel } = req.body;

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Check if specific channel is requested and user has the required info
    if (channel === 'sms' && !user.phone) {
      return res.status(400).json({
        success: false,
        message: 'Phone number not set in profile. Please add your phone number in Profile settings.'
      });
    }

    if (channel === 'whatsapp' && !user.whatsapp) {
      return res.status(400).json({
        success: false,
        message: 'WhatsApp number not set in profile. Please add your WhatsApp number in Profile settings.'
      });
    }

    if (channel === 'email' && !user.email) {
      return res.status(400).json({
        success: false,
        message: 'Email not set in profile.'
      });
    }

    // Create channel-specific test notification
    let testNotification;
    if (channel === 'whatsapp') {
      testNotification = {
        type: 'test',
        title: '🧪 SmartBite AI Test Notification',
        message: 'This is a test WhatsApp notification from SmartBite AI! If you received this, your WhatsApp notifications are working correctly. 🎉',
        recommendations: [
          'Your WhatsApp notifications are configured properly',
          'You will receive alerts for expiring foods',
          'Health warnings will also be sent via WhatsApp'
        ]
      };
    } else if (channel === 'sms') {
      testNotification = {
        type: 'test',
        title: 'SmartBite AI Test',
        message: 'This is a test SMS from SmartBite AI. Your SMS notifications are working!',
        recommendations: []
      };
    } else if (channel === 'email') {
      testNotification = {
        type: 'test',
        title: '🧪 SmartBite AI Test Notification',
        message: 'This is a test email notification from SmartBite AI. If you received this, your email notifications are working correctly.',
        recommendations: [
          'Your email notifications are configured properly',
          'Check your spam folder if you don\'t see emails',
          'You will receive alerts for expiring foods and health warnings'
        ]
      };
    } else {
      testNotification = {
        type: 'test',
        title: '🧪 Test Notification',
        message: 'This is a test notification to verify your notification settings are working correctly.',
        recommendations: ['Your notification system is working properly!']
      };
    }

    console.log(`📤 Sending test notification (channel: ${channel || 'all'}) to user ${user._id}`);
    const results = await notificationService.sendNotification(user, testNotification);

    // Log results for debugging
    console.log('📊 Test notification results:', {
      email: results.email?.success ? '✅' : '❌',
      sms: results.sms?.success ? '✅' : '❌',
      whatsapp: results.whatsapp?.success ? '✅' : '❌',
      inApp: results.inApp?.success ? '✅' : '❌'
    });

    // Build response message
    let message = 'Test notification sent';
    const successChannels = [];
    const failedChannels = [];

    if (results.email?.success) successChannels.push('Email');
    else if (channel === 'email' && !results.email?.success) failedChannels.push('Email');

    if (results.sms?.success) successChannels.push('SMS');
    else if (channel === 'sms' && !results.sms?.success) failedChannels.push('SMS');

    if (results.whatsapp?.success) successChannels.push('WhatsApp');
    else if (channel === 'whatsapp' && !results.whatsapp?.success) failedChannels.push('WhatsApp');

    if (results.inApp?.success) successChannels.push('In-App');

    if (successChannels.length > 0) {
      message = `Test notification sent via: ${successChannels.join(', ')}`;
    }

    if (failedChannels.length > 0) {
      message += `. Failed: ${failedChannels.join(', ')}`;
    }

    res.json({
      success: true,
      message: message,
      data: {
        results,
        userInfo: {
          hasEmail: !!user.email,
          hasPhone: !!user.phone,
          hasWhatsApp: !!user.whatsapp,
          preferences: user.notificationPreferences
        }
      }
    });
  } catch (error) {
    console.error('Send test notification failed:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send test notification',
      error: error.message
    });
  }
});

// Get notification statistics
router.get('/stats', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('notifications');
    const notifications = user?.notifications || [];

    const now = new Date();
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const stats = {
      total: notifications.length,
      unread: notifications.filter(n => !n.read).length,
      thisWeek: notifications.filter(n => new Date(n.createdAt) >= oneWeekAgo).length,
      thisMonth: notifications.filter(n => new Date(n.createdAt) >= oneMonthAgo).length,
      byType: notifications.reduce((acc, notif) => {
        acc[notif.type] = (acc[notif.type] || 0) + 1;
        return acc;
      }, {})
    };

    res.json({ success: true, data: stats });
  } catch (error) {
    console.error('Get notification stats failed:', error);
    res.status(500).json({ success: false, message: 'Failed to get notification statistics', error: error.message });
  }
});

module.exports = router;
