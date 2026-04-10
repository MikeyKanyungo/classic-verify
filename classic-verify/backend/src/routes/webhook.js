const express = require('express');
const Order = require('../models/Order');
const Customer = require('../models/Customer');
const { generateOTP, getOTPExpiry } = require('../utils/otp');
const { sendSMS, templates } = require('../utils/messaging');

const router = express.Router();

/**
 * Africa's Talking SMS/WhatsApp inbound webhook
 * Customer texts: "pickup CC-2024-0115-001"
 * Bot replies with OTP
 */
router.post('/at-incoming', async (req, res) => {
  try {
    const { from, text, to } = req.body;
    if (!from || !text) return res.sendStatus(200);

    const normalized = text.trim().toUpperCase();
    const phone = from.replace(/\s+/g, '');

    // Match "PICKUP <ORDER_ID>" or just the order ID directly
    const orderIdMatch = normalized.match(/CC-\d{4}-\d{4}-\d{3}/);

    if (!orderIdMatch) {
      // Help message
      await sendSMS(phone, `Classic Verify 🧺\n\nTo check your order, text:\nPICKUP <ORDER ID>\n\nExample: PICKUP CC-2024-0115-001\n\nYour Order ID is in your drop-off message.`);
      return res.sendStatus(200);
    }

    const orderId = orderIdMatch[0];
    const order = await Order.findOne({ orderId })
      .populate('customer', 'phone secondaryPhones');

    if (!order) {
      await sendSMS(phone, `Order ${orderId} not found. Please check your Order ID or call us at ${process.env.BUSINESS_PHONE || ''}.`);
      return res.sendStatus(200);
    }

    // Verify the sender's phone is associated with this order
    const registeredPhones = order.customer ? order.customer.getAllPhones() : [order.customerPhone];
    const normalizedFrom = phone.replace(/^0/, '+260');
    const isAuthorized = registeredPhones.some(p => p.replace(/\s/g, '') === normalizedFrom);

    if (!isAuthorized) {
      await sendSMS(phone, `You are not authorized to request an OTP for order ${orderId}. Please contact Classic Cleaners.`);
      return res.sendStatus(200);
    }

    if (order.status === 'Collected') {
      await sendSMS(phone, `Order ${orderId} has already been collected. Thank you for using Classic Cleaners!`);
      return res.sendStatus(200);
    }

    if (!['Ready'].includes(order.status)) {
      await sendSMS(phone, `Order ${orderId} is not ready yet. Current status: ${order.status}. We will notify you when it's ready.`);
      return res.sendStatus(200);
    }

    // Generate OTP
    const otp = generateOTP();
    order.otp = { code: otp, expiresAt: getOTPExpiry(), attempts: 0, lastSentAt: new Date() };
    order.pickup.method = 'whatsapp-bot';
    await order.save();

    const message = templates.otpMessage(otp, orderId);
    await sendSMS(phone, message);

    res.sendStatus(200);
  } catch (err) {
    console.error('Webhook error:', err);
    res.sendStatus(200); // Always 200 to AT
  }
});

module.exports = router;
