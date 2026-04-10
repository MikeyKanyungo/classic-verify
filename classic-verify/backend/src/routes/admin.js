const express = require('express');
const Order = require('../models/Order');
const Customer = require('../models/Customer');
const User = require('../models/User');
const { protect, adminOnly } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

// GET /api/admin/dashboard — stats summary
router.get('/dashboard', async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [
      totalOrders, todayOrders, pendingOrders, readyOrders,
      collectedToday, totalCustomers, recentOrders
    ] = await Promise.all([
      Order.countDocuments(),
      Order.countDocuments({ createdAt: { $gte: today, $lt: tomorrow } }),
      Order.countDocuments({ status: { $in: ['Received', 'Processing'] } }),
      Order.countDocuments({ status: 'Ready' }),
      Order.countDocuments({ status: 'Collected', collectedAt: { $gte: today } }),
      Customer.countDocuments({ isActive: true }),
      Order.find({ createdAt: { $gte: today } })
        .sort({ createdAt: -1 }).limit(10)
        .select('orderId customerName status createdAt itemCount')
        .lean(),
    ]);

    res.json({
      stats: { totalOrders, todayOrders, pendingOrders, readyOrders, collectedToday, totalCustomers },
      recentOrders,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/reports — daily report
router.get('/reports', async (req, res) => {
  try {
    const { from, to, groupBy = 'day' } = req.query;
    const start = from ? new Date(from) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = to ? new Date(to) : new Date();
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);

    const orders = await Order.find({
      createdAt: { $gte: start, $lte: end }
    }).select('orderId status createdAt collectedAt customerName customerPhone itemCount pickup').lean();

    // Group by day
    const byDay = {};
    orders.forEach(o => {
      const key = new Date(o.createdAt).toISOString().slice(0, 10);
      if (!byDay[key]) byDay[key] = { date: key, created: 0, collected: 0, pending: 0, ready: 0 };
      byDay[key].created++;
      if (o.status === 'Collected') byDay[key].collected++;
      else if (o.status === 'Ready') byDay[key].ready++;
      else byDay[key].pending++;
    });

    res.json({
      orders,
      dailySummary: Object.values(byDay).sort((a, b) => a.date.localeCompare(b.date)),
      totals: {
        total: orders.length,
        collected: orders.filter(o => o.status === 'Collected').length,
        pending: orders.filter(o => ['Received', 'Processing'].includes(o.status)).length,
        ready: orders.filter(o => o.status === 'Ready').length,
        cancelled: orders.filter(o => o.status === 'Cancelled').length,
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/audit — audit trail
router.get('/audit', async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const orders = await Order.find({ status: 'Collected' })
      .sort({ collectedAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .select('orderId customerName customerPhone collectedAt pickup statusHistory itemCount')
      .lean();
    const total = await Order.countDocuments({ status: 'Collected' });
    res.json({ orders, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Staff management (admin only)
router.get('/staff', adminOnly, async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.json({ users });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/staff/:id', adminOnly, async (req, res) => {
  try {
    const { isActive, name, role } = req.body;
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { ...(name && { name }), ...(role && { role }), ...(isActive !== undefined && { isActive }) },
      { new: true }
    ).select('-password');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
