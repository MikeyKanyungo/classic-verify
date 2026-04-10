const express = require('express');
const Joi = require('joi');
const Order = require('../models/Order');
const Customer = require('../models/Customer');
const { protect } = require('../middleware/auth');
const { generateOTP, getOTPExpiry, isOTPExpired } = require('../utils/otp');
const { sendNotification, templates } = require('../utils/messaging');

const router = express.Router();
router.use(protect);

// POST /api/pickup/scan — staff scans QR or enters Order ID
// Returns order info + triggers OTP send
router.post('/scan', async (req, res) => {
  try {
    const schema = Joi.object({
      orderId: Joi.string().required(),
      method: Joi.string().valid('qr', 'order-id').default('order-id'),
    });
    const { error, value } = schema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const order = await Order.findOne({ orderId: value.orderId.toUpperCase() })
      .populate('customer', 'name phone secondaryPhones');

    if (!order) return res.status(404).json({ error: 'Order not found. Please check the Order ID.' });
    if (order.status === 'Collected') {
      return res.status(400).json({ error: 'This order has already been collected.' });
    }
    if (order.status === 'Cancelled') {
      return res.status(400).json({ error: 'This order has been cancelled.' });
    }
    if (order.status === 'Received' || order.status === 'Processing') {
      return res.status(400).json({ error: `This order is not ready yet. Status: ${order.status}` });
    }

    // Store scan method for later
    order.pickup.method = value.method;

    // Generate and send OTP
    const otp = generateOTP();
    order.otp = {
      code: otp,
      expiresAt: getOTPExpiry(),
      attempts: 0,
      lastSentAt: new Date(),
    };
    await order.save();

    // Send OTP to all registered phones
    const customer = order.customer;
    const phones = customer.getAllPhones();
    const message = templates.otpMessage(otp, order.orderId);
    phones.forEach(phone => sendNotification(phone, message).catch(console.error));

    // Return masked phone for UI confirmation
    const maskedPhone = order.customerPhone.replace(/(\+\d{3})\d{5}(\d{3})/, '$1*****$2');

    res.json({
      orderId: order.orderId,
      customerName: order.customerName,
      maskedPhone,
      status: order.status,
      itemCount: order.itemCount,
      items: order.items,
      otpSent: true,
      phonesNotified: phones.length,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/pickup/verify — staff enters OTP to complete collection
router.post('/verify', async (req, res) => {
  try {
    const schema = Joi.object({
      orderId: Joi.string().required(),
      otp: Joi.string().length(6).pattern(/^\d+$/).required(),
    });
    const { error, value } = schema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const order = await Order.findOne({ orderId: value.orderId.toUpperCase() })
      .populate('customer', 'name phone secondaryPhones');

    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (order.status === 'Collected') {
      return res.status(400).json({ error: 'This order has already been collected.' });
    }

    // Check OTP exists
    if (!order.otp || !order.otp.code) {
      return res.status(400).json({ error: 'No OTP generated. Please scan the order first.' });
    }

    // Check expiry
    if (isOTPExpired(order.otp.expiresAt)) {
      return res.status(400).json({ error: 'OTP has expired. Please scan the order again to get a new code.' });
    }

    // Check max attempts
    const maxAttempts = parseInt(process.env.OTP_MAX_ATTEMPTS || '3');
    if (order.otp.attempts >= maxAttempts) {
      return res.status(429).json({ error: 'Too many failed attempts. Please scan the order again.' });
    }

    // Verify OTP
    if (order.otp.code !== value.otp) {
      order.otp.attempts += 1;
      await order.save();
      const remaining = maxAttempts - order.otp.attempts;
      return res.status(400).json({
        error: `Incorrect OTP. ${remaining} attempt${remaining !== 1 ? 's' : ''} remaining.`,
        attemptsRemaining: remaining,
      });
    }

    // ✅ OTP correct — mark as collected
    order.status = 'Collected';
    order.collectedAt = new Date();
    order.pickup.verifiedPhone = order.customerPhone;
    order.pickup.staffId = req.user._id;
    order.pickup.staffName = req.user.name;
    order.otp.code = null; // Clear OTP after use
    order.statusHistory.push({
      status: 'Collected',
      changedBy: req.user._id,
      changedByName: req.user.name,
      note: `Verified via ${order.pickup.method || 'order-id'}`,
    });

    await order.save();

    // Send confirmation notification
    const customer = order.customer;
    const message = templates.collectionConfirm({
      orderId: order.orderId,
      customerName: order.customerName,
      staffName: req.user.name,
    });
    customer.getAllPhones().forEach(phone => sendNotification(phone, message).catch(console.error));

    res.json({
      success: true,
      orderId: order.orderId,
      customerName: order.customerName,
      collectedAt: order.collectedAt,
      staffName: req.user.name,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/pickup/resend-otp — resend OTP
router.post('/resend-otp', async (req, res) => {
  try {
    const { orderId } = req.body;
    if (!orderId) return res.status(400).json({ error: 'Order ID required.' });

    const order = await Order.findOne({ orderId: orderId.toUpperCase() })
      .populate('customer', 'name phone secondaryPhones');
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (order.status === 'Collected') {
      return res.status(400).json({ error: 'Order already collected.' });
    }

    // Rate limit: don't resend within 60 seconds
    if (order.otp && order.otp.lastSentAt) {
      const secondsAgo = (Date.now() - new Date(order.otp.lastSentAt).getTime()) / 1000;
      if (secondsAgo < 60) {
        return res.status(429).json({
          error: `Please wait ${Math.ceil(60 - secondsAgo)} seconds before requesting a new OTP.`
        });
      }
    }

    const otp = generateOTP();
    order.otp = { code: otp, expiresAt: getOTPExpiry(), attempts: 0, lastSentAt: new Date() };
    await order.save();

    const phones = order.customer.getAllPhones();
    const message = templates.otpMessage(otp, order.orderId);
    phones.forEach(phone => sendNotification(phone, message).catch(console.error));

    res.json({ otpSent: true, message: 'New OTP sent to registered phone(s).' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
