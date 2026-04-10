const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  orderId: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  customer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer',
    required: true,
  },
  customerPhone: {
    type: String,
    required: true,
  },
  customerName: {
    type: String,
    default: '',
  },
  // Order status flow
  status: {
    type: String,
    enum: ['Received', 'Processing', 'Ready', 'Collected', 'Cancelled'],
    default: 'Received',
  },
  // What was brought in
  items: {
    type: String,
    default: '',
  },
  itemCount: {
    type: Number,
    default: 1,
  },
  notes: {
    type: String,
    default: '',
  },
  // Dates
  dropOffDate: {
    type: Date,
    default: Date.now,
  },
  expectedReadyDate: {
    type: Date,
  },
  readyDate: {
    type: Date,
  },
  collectedAt: {
    type: Date,
  },
  // QR Code (base64 data URL)
  qrCode: {
    type: String,
  },
  // OTP handling
  otp: {
    code: String,
    expiresAt: Date,
    attempts: { type: Number, default: 0 },
    lastSentAt: Date,
  },
  // Pickup audit
  pickup: {
    verifiedPhone: String,
    method: {
      type: String,
      enum: ['qr', 'order-id', 'whatsapp-bot', null],
      default: null,
    },
    staffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    staffName: String,
  },
  // Who created the order
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  createdByName: String,

  // Status history for audit trail
  statusHistory: [{
    status: String,
    changedAt: { type: Date, default: Date.now },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    changedByName: String,
    note: String,
  }],
}, {
  timestamps: true,
});

orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ customerPhone: 1 });
orderSchema.index({ customer: 1 });

module.exports = mongoose.model('Order', orderSchema);
