const Order = require('../models/Order');

/**
 * Generate unique Order ID in format: CC-YYYY-MMDD-XXX
 */
const generateOrderId = async () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const dateStr = `${year}-${month}${day}`;
  const prefix = `CC-${dateStr}-`;

  // Find highest sequence for today
  const regex = new RegExp(`^${prefix.replace(/-/g, '\\-')}\\d{3}$`);
  const latestOrder = await Order.findOne(
    { orderId: { $regex: regex } },
    { orderId: 1 },
    { sort: { orderId: -1 } }
  );

  let seq = 1;
  if (latestOrder) {
    const parts = latestOrder.orderId.split('-');
    seq = parseInt(parts[parts.length - 1]) + 1;
  }

  return `${prefix}${String(seq).padStart(3, '0')}`;
};

module.exports = { generateOrderId };
