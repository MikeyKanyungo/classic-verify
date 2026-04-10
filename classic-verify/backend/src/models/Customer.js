const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema({
  phone: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    // Normalize to +260XXXXXXXXX format
    set: (v) => v.replace(/\s+/g, '').replace(/^0/, '+260'),
  },
  name: {
    type: String,
    trim: true,
    default: '',
  },
  idNumber: {
    type: String,
    trim: true,
    default: '',
  },
  secondaryPhones: {
    type: [String],
    validate: {
      validator: (arr) => arr.length <= 2,
      message: 'Maximum 2 secondary phone numbers allowed',
    },
    set: (arr) => arr.map(v => v.replace(/\s+/g, '').replace(/^0/, '+260')),
  },
  notes: {
    type: String,
    default: '',
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  totalOrders: {
    type: Number,
    default: 0,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
}, {
  timestamps: true,
});

customerSchema.index({ phone: 1 });
customerSchema.index({ name: 'text' });

// Return all phones (primary + secondary)
customerSchema.methods.getAllPhones = function () {
  return [this.phone, ...this.secondaryPhones].filter(Boolean);
};

module.exports = mongoose.model('Customer', customerSchema);
