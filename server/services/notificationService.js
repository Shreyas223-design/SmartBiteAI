const nodemailer = require('nodemailer');
const twilio = require('twilio');
const cron = require('node-cron');
const moment = require('moment');

class NotificationService {
  constructor() {
    this.emailTransporter = null;
    this.twilioClient = null;
    this.initializeServices();
    this.startScheduledJobs();
  }

  initializeServices() {
    // Initialize email service
    try {
      if (process.env.EMAIL_HOST && process.env.EMAIL_USER && process.env.EMAIL_PASS) {
        this.emailTransporter = nodemailer.createTransport({
          host: process.env.EMAIL_HOST,
          port: process.env.EMAIL_PORT || 587,
          secure: process.env.EMAIL_SECURE === 'true',
          auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS
          }
        });
        console.log('✅ Email service initialized');
      } else {
        console.log('⚠️ Email service not configured (missing credentials)');
      }
    } catch (error) {
      console.error('❌ Email service initialization failed:', error.message);
      this.emailTransporter = null;
    }

    // Initialize Twilio for SMS and WhatsApp
    try {
      const accountSid = process.env.TWILIO_ACCOUNT_SID;
      const authToken = process.env.TWILIO_AUTH_TOKEN;

      console.log('🔄 Initializing Twilio Service...');

      // Validate Twilio credentials before initializing
      if (accountSid && authToken) {
        // Check if account SID is valid (should start with "AC")
        if (accountSid.trim().startsWith('AC') && accountSid.trim().length > 10) {
          this.twilioClient = twilio(accountSid.trim(), authToken.trim());
          console.log('✅ Twilio service initialized (SMS & WhatsApp available)');
        } else {
          console.log('⚠️ Twilio Account SID is invalid (must start with "AC"). SMS/WhatsApp disabled.');
          this.twilioClient = null;
        }
      } else {
        console.log('⚠️ Twilio service not configured (missing credentials). SMS/WhatsApp disabled.');
        this.twilioClient = null;
      }
    } catch (error) {
      console.error('❌ Twilio service initialization failed:', error.message);
      console.log('⚠️ SMS and WhatsApp notifications will be disabled');
      this.twilioClient = null;
    }
  }

  async sendNotification(user, notification) {
    const results = {
      email: null,
      sms: null,
      whatsapp: null,
      inApp: null
    };

    try {
      const preferences = user.notificationPreferences || {};
      const channels = preferences.channels || {};
      const types = preferences.types || {};

      // Check if this notification type is enabled
      const notificationType = notification.type || 'info';
      const isTypeEnabled = this.isNotificationTypeEnabled(notificationType, types);

      if (!isTypeEnabled) {
        // console.log(`Notification type ${notificationType} is disabled for user ${user._id}`);
        return results;
      }

      // Send email notification
      if (channels.email !== false && user.email) { // Default to true if not set
        try {
          results.email = await this.sendEmailNotification(user.email, notification);
          // console.log(`📧 Email notification ${results.email.success ? 'sent' : 'failed'} to ${user.email}`);
        } catch (error) {
          console.error('Email notification error:', error.message);
        }
      }

      // Send SMS notification
      if (channels.sms === true && user.phone) {
        try {
          results.sms = await this.sendSMSNotification(user.phone, notification);
          console.log(`📱 SMS notification ${results.sms.success ? 'sent' : 'failed'} to ${user.phone}`);
        } catch (error) {
          console.error('SMS notification error:', error.message);
        }
      }

      // Send WhatsApp notification
      if (channels.whatsapp === true && user.whatsapp) {
        try {
          results.whatsapp = await this.sendWhatsAppNotification(user.whatsapp, notification);
          console.log(`💬 WhatsApp notification ${results.whatsapp.success ? 'sent' : 'failed'} to ${user.whatsapp}`);
        } catch (error) {
          console.error('WhatsApp notification error:', error.message);
        }
      }

      // Store in-app notification (always enabled by default)
      if (channels.inApp !== false) {
        try {
          results.inApp = await this.storeInAppNotification(user._id, notification);
          // console.log(`🔔 In-app notification stored for user ${user._id}`);
        } catch (error) {
          console.error('In-app notification error:', error.message);
        }
      }

      return results;
    } catch (error) {
      console.error('Notification sending failed:', error);
      return results;
    }
  }

  isNotificationTypeEnabled(notificationType, types) {
    // Map notification types to preference keys
    const typeMap = {
      'expiry_warning': 'expiry',
      'expiry_critical': 'expiry',
      'health_risk': 'healthWarnings',
      'allergen_alert': 'healthWarnings',
      'weekly_summary': 'summaries',
      'suggestion': 'suggestions',
      'test': true // Always allow test notifications
    };

    const preferenceKey = typeMap[notificationType];
    if (preferenceKey === true) return true;
    if (!preferenceKey) return true; // Default to enabled if type not mapped

    return types[preferenceKey] !== false; // Default to true
  }

  async sendEmailNotification(email, notification) {
    if (!this.emailTransporter) {
      // console.log('Email service not configured');
      return { success: false, error: 'Email service not configured' };
    }

    try {
      const htmlContent = this.generateEmailHTML(notification);

      const mailOptions = {
        from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
        to: email,
        subject: notification.title,
        text: notification.message,
        html: htmlContent
      };

      const result = await this.emailTransporter.sendMail(mailOptions);
      return { success: true, messageId: result.messageId };
    } catch (error) {
      console.error('Email sending failed:', error);
      return { success: false, error: error.message };
    }
  }

  async sendSMSNotification(phone, notification) {
    if (!this.twilioClient) return { success: false, error: 'SMS service not configured' };
    if (!process.env.TWILIO_PHONE_NUMBER) return { success: false, error: 'Twilio phone number not configured' };

    try {
      const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
      const formattedPhone = cleanPhone.startsWith('+') ? cleanPhone : `+${cleanPhone}`;

      // Construct concise message with food names
      let messageBody = `${notification.title}`;

      if (notification.foodItems && notification.foodItems.length > 0) {
        const itemsList = notification.foodItems.map(f => f.name).join(', ');
        messageBody += `\nItems: ${itemsList}`;
      }

      messageBody += `\n${notification.message}`;

      // Truncate if strict SMS limit needed, but modern SMS concat works.
      // We will safeguard to 300 chars to avoid excessive segments.
      if (messageBody.length > 300) {
        messageBody = messageBody.substring(0, 297) + '...';
      }

      const message = await this.twilioClient.messages.create({
        body: messageBody,
        from: process.env.TWILIO_PHONE_NUMBER,
        to: formattedPhone
      });

      console.log(`✅ SMS sent successfully: ${message.sid}`);
      return { success: true, sid: message.sid };
    } catch (error) {
      console.error('SMS sending failed:', error.message);
      return { success: false, error: error.message };
    }
  }

  async sendWhatsAppNotification(whatsapp, notification) {
    if (!this.twilioClient) return { success: false, error: 'WhatsApp service not configured' };
    if (!process.env.TWILIO_WHATSAPP_NUMBER) return { success: false, error: 'Twilio WhatsApp number not configured' };

    try {
      const cleanPhone = whatsapp.replace(/[\s\-\(\)]/g, '');
      const formattedPhone = cleanPhone.startsWith('+') ? cleanPhone : `+${cleanPhone}`;

      // Rich formatting for WhatsApp
      let messageBody = `*${notification.title}*\n\n`;

      // Add Specific Food Items
      if (notification.foodItems && notification.foodItems.length > 0) {
        messageBody += `*Expiring Items:*\n`;
        notification.foodItems.forEach(item => {
          const dateStr = new Date(item.expiryDate).toLocaleDateString('en-GB');
          messageBody += `• ${item.name} ${item.brand ? `(${item.brand})` : ''} - ${dateStr}\n`;
        });
        messageBody += `\n`;
      } else {
        messageBody += `${notification.message}\n\n`;
      }

      // Add Recommendations
      if (notification.recommendations && notification.recommendations.length > 0) {
        messageBody += `💡 *Smart Recommendations:*\n`;
        notification.recommendations.forEach(r => messageBody += `• ${r}\n`);
      }

      // Generic footer
      messageBody += `\n_Check the app for more details/recipes!_`;

      const message = await this.twilioClient.messages.create({
        body: messageBody,
        from: `whatsapp:${process.env.TWILIO_WHATSAPP_NUMBER}`,
        to: `whatsapp:${formattedPhone}`
      });

      console.log(`💬 WhatsApp notification sent successfully: ${message.sid}`);
      return { success: true, sid: message.sid };
    } catch (error) {
      console.error('WhatsApp sending failed:', error.message);
      return { success: false, error: error.message };
    }
  }

  async storeInAppNotification(userId, notification) {
    try {
      const User = require('../models/User');

      await User.findByIdAndUpdate(userId, {
        $push: {
          notifications: {
            ...notification,
            createdAt: new Date(),
            read: false
          }
        }
      });

      // Send real-time notification via Socket.IO
      this.sendRealtimeNotification(userId, notification);

      return { success: true };
    } catch (error) {
      console.error('In-app notification storage failed:', error);
      return { success: false, error: error.message };
    }
  }

  sendRealtimeNotification(userId, notification) {
    try {
      // Use dynamic require to prevent circular dependency issues
      const { getIO } = require('../index');
      const io = getIO && getIO();

      if (io) {
        io.to(`user-${userId}`).emit('new-notification', {
          ...notification,
          createdAt: new Date(),
          read: false
        });
        // console.log(`📡 Real-time notification sent to user ${userId}`);
      }
    } catch (error) {
      // Suppress error if io is not ready yet
      // console.error('Real-time notification failed:', error);
    }
  }

  generateEmailHTML(notification) {
    return `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${notification.title}</title>
        <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: #4f46e5; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
            .content { background: #f9fafb; padding: 20px; border-radius: 0 0 8px 8px; }
            .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #666; }
            .button { display: inline-block; background: #4f46e5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 10px 0; }
            .alert { padding: 15px; border-radius: 6px; margin: 15px 0; }
            .alert-warning { background: #fef3c7; border: 1px solid #f59e0b; color: #92400e; }
            .alert-danger { background: #fee2e2; border: 1px solid #ef4444; color: #991b1b; }
            .alert-info { background: #dbeafe; border: 1px solid #3b82f6; color: #1e40af; }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>🍎 SmartBite AI</h1>
                <h2>${notification.title}</h2>
            </div>
            <div class="content">
                <div class="alert alert-${this.getAlertType(notification.type)}">
                    ${notification.message}
                </div>
                
                ${notification.foodItems ? this.generateFoodItemsHTML(notification.foodItems) : ''}
                ${notification.recommendations ? this.generateRecommendationsHTML(notification.recommendations) : ''}
                
                <p>
                    <a href="${process.env.CLIENT_URL || 'http://localhost:3000'}" class="button">
                        Open SmartBite AI
                    </a>
                </p>
            </div>
            <div class="footer">
                <p>You received this notification because you have enabled email notifications in your SmartBite AI settings.</p>
                <p>To manage your notification preferences, visit your profile settings.</p>
            </div>
        </div>
    </body>
    </html>
    `;
  }

  getAlertType(notificationType) {
    switch (notificationType) {
      case 'expiry_warning':
      case 'health_risk':
        return 'warning';
      case 'expiry_critical':
      case 'allergen_alert':
        return 'danger';
      default:
        return 'info';
    }
  }

  generateFoodItemsHTML(foodItems) {
    if (!foodItems || foodItems.length === 0) return '';

    return `
      <h3>Affected Food Items:</h3>
      <ul>
        ${foodItems.map(item => `
          <li>
            <strong>${item.name}</strong>
            ${item.brand ? `(${item.brand})` : ''}
            ${item.expiryDate ? `- Expires: ${moment(item.expiryDate).format('MMM DD, YYYY')}` : ''}
          </li>
        `).join('')}
      </ul>
    `;
  }

  generateRecommendationsHTML(recommendations) {
    if (!recommendations || recommendations.length === 0) return '';

    return `
      <h3>Recommendations:</h3>
      <ul>
        ${recommendations.map(rec => `<li>${rec}</li>`).join('')}
      </ul>
    `;
  }

  startScheduledJobs() {
    // Run every minute to check for users' specific notification times
    cron.schedule('* * * * *', async () => {
      const now = moment();
      const currentTime = now.format('HH:mm');
      console.log(`⏱️ Scheduler tick: ${currentTime}`); // Debug log

      // Run expiry check for users who want notifications at this time
      await this.checkExpiringFoods(currentTime);
    });

    // Send weekly summary on Sundays at 10 AM (Keep this separate or integrate?)
    // For now, keep as is for simplicity, or we could add 'weeklySummaryTime' later
    cron.schedule('0 10 * * 0', async () => {
      console.log('📊 Sending weekly summaries...');
      await this.sendWeeklySummaries();
    });

    console.log('✅ Real-time Notification Scheduler started (checking every minute)');
  }

  async checkExpiringFoods(checkTime) {
    try {
      const User = require('../models/User');
      const Food = require('../models/Food');

      // specificTime: "HH:mm" string passed from scheduler
      // If passed, we only process users whose preference matches this time

      const query = {
        'notificationPreferences.types.expiry': { $ne: false }
      };

      const users = await User.find(query);

      // Filter users matching the current time
      const usersToNotify = users.filter(user => {
        const prefs = user.notificationPreferences || {};
        const prefTime = prefs.notificationTime || '09:00';
        return prefTime === checkTime;
      });

      if (usersToNotify.length > 0) {
        console.log(`🔍 Checking expiring foods for ${usersToNotify.length} users at ${checkTime}...`);
      }

      for (const user of usersToNotify) {
        try {
          const preferences = user.notificationPreferences || {};
          const expiryDays = preferences.expiryDays || 3;

          // Use startOf day for consistent comparison
          const today = moment().startOf('day');
          const checkDate = moment().add(expiryDays, 'days').endOf('day');

          // Find foods expiring within the specified days
          const expiringFoods = await Food.find({
            userId: user._id,
            status: { $in: ['active'] }, // Only check active foods
            expiryDate: {
              $gte: today.toDate(),
              $lte: checkDate.toDate()
            }
          }).sort({ expiryDate: 1 });

          if (expiringFoods.length > 0) {
            // Further filter in memory to ensure precise day count matches preference logic
            // (Mongoose query is rough range, this is precise)
            const soonToExpire = expiringFoods.filter(food => {
              // Normalize food date to midnight
              const foodDate = moment(food.expiryDate).startOf('day');
              const daysUntil = foodDate.diff(today, 'days');
              return daysUntil >= 0 && daysUntil <= expiryDays;
            });

            if (soonToExpire.length > 0) {
              const daysUntil = moment(soonToExpire[0].expiryDate).startOf('day').diff(today, 'days');
              const urgency = daysUntil === 0 ? 'URGENT' : daysUntil <= 3 ? 'SOON' : 'UPCOMING';
              const urgencyText = daysUntil === 0 ? 'TODAY' : daysUntil <= 3 ? 'SOON' : 'This Week';

              await this.sendNotification(user, {
                type: 'expiry_warning',
                title: `📅 ${soonToExpire.length} Food Item(s) Expiring ${urgencyText}`,
                message: `You have ${soonToExpire.length} food item(s) expiring ${daysUntil === 0 ? 'today' : `within ${expiryDays} days`}. Plan to use them soon!`,
                foodItems: soonToExpire.slice(0, 10).map(food => ({
                  name: food.name,
                  brand: food.brand,
                  expiryDate: food.expiryDate
                })),
                recommendations: [
                  'Plan meals using these ingredients',
                  'Consider freezing items if possible',
                  'Share with friends or family'
                ]
              });

              console.log(`✅ Sent expiry warning to user ${user.username} at ${checkTime}`);
            }
          }
        } catch (userError) {
          console.error(`Error processing user ${user._id}:`, userError.message);
          continue;
        }
      }
    } catch (error) {
      console.error('Expiry check failed:', error);
    }
  }

  async checkExpiredFoods() {
    try {
      const User = require('../models/User');
      const Food = require('../models/Food');

      // Get all users with expiry notifications enabled
      const users = await User.find({
        'notificationPreferences.types.expiry': { $ne: false }
      });

      for (const user of users) {
        try {
          // Find foods that have expired (status is still active)
          const expiredFoods = await Food.find({
            userId: user._id,
            status: 'active',
            expiryDate: {
              $lt: new Date() // Expired
            }
          }).sort({ expiryDate: -1 });

          if (expiredFoods.length > 0) {
            // Only send if we haven't sent a notification for these items recently
            const recentNotifications = expiredFoods.filter(food => {
              const lastNotification = food.notificationsSent
                ?.filter(n => n.type === 'expiry')
                ?.sort((a, b) => new Date(b.sentAt) - new Date(a.sentAt))[0];

              if (!lastNotification) return true; // Never notified

              // Don't notify if we sent one in the last 12 hours
              const hoursSince = moment().diff(moment(lastNotification.sentAt), 'hours');
              return hoursSince >= 12;
            });

            if (recentNotifications.length > 0) {
              await this.sendNotification(user, {
                type: 'expiry_critical',
                title: `🚨 ${recentNotifications.length} Food Item(s) EXPIRED`,
                message: `You have ${recentNotifications.length} food item(s) that have expired. Please check your inventory and dispose of expired items safely.`,
                foodItems: recentNotifications.slice(0, 10).map(food => ({
                  name: food.name,
                  brand: food.brand,
                  expiryDate: food.expiryDate
                })),
                recommendations: [
                  'Check and dispose of expired items safely',
                  'Update your inventory to remove expired items',
                  'Consider meal planning to reduce food waste'
                ]
              });

              // Mark notifications as sent
              for (const food of recentNotifications) {
                await Food.findByIdAndUpdate(food._id, {
                  $push: {
                    notificationsSent: {
                      type: 'expiry',
                      sentAt: new Date(),
                      channel: 'all',
                      message: 'Expired food notification sent'
                    }
                  }
                });
              }

              console.log(`✅ Sent expired food alert to user ${user._id} for ${recentNotifications.length} items`);
            }
          }
        } catch (userError) {
          console.error(`Error processing user ${user._id}:`, userError.message);
          continue;
        }
      }
    } catch (error) {
      console.error('Expired food check failed:', error);
    }
  }

  async sendWeeklySummaries() {
    try {
      const User = require('../models/User');
      const Food = require('../models/Food');

      const users = await User.find({ 'notificationPreferences.weeklySummary': true });

      for (const user of users) {
        const weekStart = moment().startOf('week');
        const weekEnd = moment().endOf('week');

        // Get foods added this week
        const newFoods = await Food.find({
          userId: user._id,
          createdAt: { $gte: weekStart.toDate(), $lte: weekEnd.toDate() }
        });

        // Get foods expiring next week
        const nextWeekStart = moment().add(1, 'week').startOf('week');
        const nextWeekEnd = moment().add(1, 'week').endOf('week');

        const expiringNextWeek = await Food.find({
          userId: user._id,
          expiryDate: { $gte: nextWeekStart.toDate(), $lte: nextWeekEnd.toDate() }
        });

        // Get total inventory count
        const totalFoods = await Food.countDocuments({ userId: user._id });

        await this.sendNotification(user, {
          type: 'weekly_summary',
          title: '📊 Your Weekly SmartBite Summary',
          message: `Here's your food inventory summary for this week:
          
• ${newFoods.length} new food items added
• ${expiringNextWeek.length} items expiring next week
• ${totalFoods} total items in your inventory

Keep up the great work managing your food inventory!`,
          foodItems: expiringNextWeek.length > 0 ? expiringNextWeek.slice(0, 5) : [],
          recommendations: [
            'Plan meals for next week using expiring items',
            'Consider batch cooking to use multiple ingredients',
            'Review your shopping list to avoid overbuying'
          ]
        });
      }
    } catch (error) {
      console.error('Weekly summary failed:', error);
    }
  }

  async sendHealthRiskAlert(user, food, risks) {
    if (risks.overallRisk === 'safe') return;

    const severity = risks.overallRisk === 'harmful' ? 'CRITICAL' : 'WARNING';
    const emoji = risks.overallRisk === 'harmful' ? '🚨' : '⚠️';

    await this.sendNotification(user, {
      type: 'health_risk',
      title: `${emoji} Health ${severity}: ${food.name}`,
      message: `The food item "${food.name}" ${food.brand ? `by ${food.brand}` : ''} has been flagged with health risks based on your profile.`,
      foodItems: [{
        name: food.name,
        brand: food.brand,
        expiryDate: food.expiryDate
      }],
      recommendations: risks.recommendations || []
    });
  }

  async markNotificationAsRead(userId, notificationId) {
    try {
      const User = require('../models/User');

      await User.updateOne(
        { _id: userId, 'notifications._id': notificationId },
        { $set: { 'notifications.$.read': true } }
      );

      return { success: true };
    } catch (error) {
      console.error('Mark notification as read failed:', error);
      return { success: false, error: error.message };
    }
  }

  async getUserNotifications(userId, limit = 20, skip = 0) {
    try {
      const User = require('../models/User');

      const user = await User.findById(userId)
        .select('notifications')
        .slice('notifications', [skip, limit]);

      return {
        success: true,
        notifications: user?.notifications || []
      };
    } catch (error) {
      console.error('Get user notifications failed:', error);
      return { success: false, error: error.message };
    }
  }
}

module.exports = new NotificationService();
