const express = require('express');
const Joi = require('joi');
const QRCode = require('qrcode');
const Order = require('../models/Order');
const Customer = require('../models/Customer');
const { protect } = require('../middleware/auth');
const { generateOrderId } = require('../utils/orderIdGen');
const { sendNotification, templates } = require('../utils/messaging');

const router = express.Router();
router.use(protect);

// GET /api/orders — list orders with filters
router.get('/', async (req, res) => {
  try {
    const { status, search, page = 1, limit = 20, date } = req.query;
    const query = {};
    if (status) query.status = status;
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { orderId: { $regex: escaped, $options: 'i' } },
        { customerPhone: { $regex: escaped, $options: 'i' } },
        { customerName: { $regex: escaped, $options: 'i' } },
      ];
    }
    if (date) {
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);
      query.dropOffDate = { $gte: start, $lte: end };
    }
    const total = await Order.countDocuments(query);
    const orders = await Order.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .populate('customer', 'name phone')
      .select('-otp.code');
    res.json({ orders, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/orders/:id — single order
router.get('/:id', async (req, res) => {
  try {
    const order = await Order.findOne({
      $or: [{ _id: req.params.id.match(/^[0-9a-fA-F]{24}$/) ? req.params.id : null }, { orderId: req.params.id }]
    }).populate('customer', 'name phone secondaryPhones').select('-otp.code');
    if (!order) return res.status(404).json({ error: 'Order not found' });
    res.json({ order });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/orders — create new order
router.post('/', async (req, res) => {
  try {
    const schema = Joi.object({
      customerId: Joi.string().required(),
      items: Joi.string().allow('').default(''),
      itemCount: Joi.number().integer().min(1).default(1),
      notes: Joi.string().allow('').default(''),
      expectedReadyDate: Joi.date().min('now').required(),
    });
    const { error, value } = schema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const customer = await Customer.findById(value.customerId);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });

    const orderId = await generateOrderId();

    // Generate QR code (encodes the order ID for scanning)
    const qrData = JSON.stringify({ orderId, phone: customer.phone });
    const qrCode = await QRCode.toDataURL(qrData, {
      errorCorrectionLevel: 'M',
      type: 'image/png',
      width: 300,
      margin: 2,
      color: { dark: '#1a1a2e', light: '#ffffff' },
    });

    const order = await Order.create({
      orderId,
      customer: customer._id,
      customerPhone: customer.phone,
      customerName: customer.name,
      items: value.items,
      itemCount: value.itemCount,
      notes: value.notes,
      expectedReadyDate: value.expectedReadyDate,
      qrCode,
      createdBy: req.user._id,
      createdByName: req.user.name,
      statusHistory: [{ status: 'Received', changedBy: req.user._id, changedByName: req.user.name }],
    });

    // Increment customer order count
    await Customer.findByIdAndUpdate(customer._id, { $inc: { totalOrders: 1 } });

    // Send notifications (non-blocking)
    const qrLink = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/pickup/${orderId}`;
    const readyDate = new Date(value.expectedReadyDate).toLocaleDateString('en-ZM', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
    const message = templates.orderCreated({
      orderId, customerName: customer.name, readyDate, qrLink,
    });
    const phones = customer.getAllPhones();
    phones.forEach(phone => sendNotification(phone, message).catch(console.error));

    res.status(201).json({ order: { ...order.toObject(), otp: undefined } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/orders/:id/status — update status
router.patch('/:id/status', async (req, res) => {
  try {
    const schema = Joi.object({
      status: Joi.string().valid('Received', 'Processing', 'Ready', 'Cancelled').required(),
      note: Joi.string().allow('').default(''),
    });
    const { error, value } = schema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const order = await Order.findOne({ orderId: req.params.id });
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.status === 'Collected') {
      return res.status(400).json({ error: 'Cannot modify a collected order.' });
    }

    order.status = value.status;
    order.statusHistory.push({
      status: value.status,
      changedBy: req.user._id,
      changedByName: req.user.name,
      note: value.note,
    });

    if (value.status === 'Ready') {
      order.readyDate = new Date();
      // Notify customer
      const message = templates.orderReady({ orderId: order.orderId, customerName: order.customerName });
      const customer = await Customer.findById(order.customer);
      if (customer) {
        customer.getAllPhones().forEach(phone => sendNotification(phone, message).catch(console.error));
      }
    }

    await order.save();
    res.json({ order: { ...order.toObject(), otp: undefined } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/orders/:id/qr — get QR code
router.get('/:id/qr', async (req, res) => {
  try {
    const order = await Order.findOne({ orderId: req.params.id }).select('qrCode orderId status');
    if (!order) return res.status(404).json({ error: 'Order not found' });
    res.json({ qrCode: order.qrCode, orderId: order.orderId, status: order.status });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
