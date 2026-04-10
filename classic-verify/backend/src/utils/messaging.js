/**
 * Africa's Talking messaging via direct REST API calls.
 * No native grpc addon — works on any Node.js version including v25+.
 */
const axios = require('axios');
const qs = require('querystring');

const AT_BASE = 'https://api.africastalking.com/version1';
const AT_SANDBOX_BASE = 'https://api.sandbox.africastalking.com/version1';

const getBase = () =>
  process.env.AT_USERNAME === 'sandbox' ? AT_SANDBOX_BASE : AT_BASE;

const atHeaders = () => ({
  'Accept': 'application/json',
  'Content-Type': 'application/x-www-form-urlencoded',
  'apiKey': process.env.AT_API_KEY,
});

/**
 * Send SMS via Africa's Talking REST API
 */
const sendSMS = async (to, message) => {
  try {
    const recipients = (Array.isArray(to) ? to : [to]).join(',');
    const payload = {
      username: process.env.AT_USERNAME,
      to: recipients,
      message,
    };
    if (process.env.AT_SENDER_ID) {
      payload.from = process.env.AT_SENDER_ID;
    }

    const response = await axios.post(
      `${getBase()}/messaging`,
      qs.stringify(payload),
      { headers: atHeaders(), timeout: 10000 }
    );

    console.log('SMS sent:', JSON.stringify(response.data));
    return { success: true, result: response.data };
  } catch (error) {
    const msg = error.response?.data || error.message;
    console.error('SMS error:', msg);
    return { success: false, error: String(msg) };
  }
};

/**
 * Send WhatsApp message via Africa's Talking REST API.
 * Falls back to SMS automatically if WhatsApp is not configured or fails.
 */
const sendWhatsApp = async (to, message) => {
  if (process.env.AT_WHATSAPP_NUMBER) {
    try {
      const recipient = Array.isArray(to) ? to[0] : to;
      const response = await axios.post(
        `${getBase()}/chat/message/send`,
        {
          username: process.env.AT_USERNAME,
          productId: process.env.AT_WHATSAPP_PRODUCT_ID || '',
          channelNumber: process.env.AT_WHATSAPP_NUMBER,
          destination: recipient,
          message: { text: { body: message } },
        },
        {
          headers: {
            'Accept': 'application/json',
            'Content-Type': 'application/json',
            'apiKey': process.env.AT_API_KEY,
          },
          timeout: 10000,
        }
      );
      console.log('WhatsApp sent:', JSON.stringify(response.data));
      return { success: true, result: response.data };
    } catch (error) {
      console.error('WhatsApp failed, falling back to SMS:', error.response?.data || error.message);
    }
  }
  return sendSMS(to, message);
};

/**
 * Send via both SMS and WhatsApp (non-blocking, best-effort)
 */
const sendNotification = async (phone, message) => {
  const [smsResult, waResult] = await Promise.allSettled([
    sendSMS(phone, message),
    sendWhatsApp(phone, message),
  ]);
  return {
    sms: smsResult.status === 'fulfilled' ? smsResult.value : { success: false },
    whatsapp: waResult.status === 'fulfilled' ? waResult.value : { success: false },
  };
};

// ── Message Templates ──────────────────────────────────────────────────────

const templates = {
  orderCreated: ({ orderId, customerName, readyDate, qrLink }) =>
    `Hello ${customerName || 'Customer'}! 🧺\nYour laundry has been received at Classic Cleaners.\n\nOrder ID: ${orderId}\nExpected Ready: ${readyDate}\n\nTo collect, show this QR or quote your Order ID:\n${qrLink}\n\nSave this message — you'll need it at pickup.\n${process.env.BUSINESS_PHONE ? `Questions? Call ${process.env.BUSINESS_PHONE}` : ''}`,

  orderReady: ({ orderId, customerName }) =>
    `Good news ${customerName || 'Customer'}! 🎉\nYour laundry order ${orderId} is READY for collection at Classic Cleaners.\n\nBring your QR code or Order ID when you come in.\nClassic Cleaners${process.env.BUSINESS_PHONE ? ` — ${process.env.BUSINESS_PHONE}` : ''}`,

  otpMessage: (otp, orderId) =>
    `Classic Verify: Your pickup OTP is *${otp}*\nOrder: ${orderId}\nValid for ${process.env.OTP_EXPIRY_MINUTES || 10} minutes. Do NOT share this code.`,

  collectionConfirm: ({ orderId, customerName, staffName }) =>
    `Hello ${customerName || 'Customer'}! ✅\nYour order ${orderId} has been collected successfully.\nServed by: ${staffName || 'Staff'}\n\nThank you for choosing Classic Cleaners! 🧺`,
};

module.exports = { sendSMS, sendWhatsApp, sendNotification, templates };
