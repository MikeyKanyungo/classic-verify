const express = require('express');
const Joi = require('joi');
const Customer = require('../models/Customer');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

const phoneRegex = /^(\+260|0)?[679]\d{8}$/;

const customerSchema = Joi.object({
  phone: Joi.string().pattern(phoneRegex).required().messages({
    'string.pattern.base': 'Please enter a valid Zambian phone number',
  }),
  name: Joi.string().allow('').default(''),
  idNumber: Joi.string().allow('').default(''),
  secondaryPhones: Joi.array().items(
    Joi.string().pattern(phoneRegex)
  ).max(2).default([]),
  notes: Joi.string().allow('').default(''),
});

// GET /api/customers — list / search
router.get('/', async (req, res) => {
  try {
    const { search, page = 1, limit = 20 } = req.query;
    const query = { isActive: true };
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { phone: { $regex: escaped, $options: 'i' } },
        { name: { $regex: escaped, $options: 'i' } },
        { secondaryPhones: { $regex: escaped, $options: 'i' } },
      ];
    }
    const total = await Customer.countDocuments(query);
    const customers = await Customer.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));
    res.json({ customers, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/customers/:id
router.get('/:id', async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });
    res.json({ customer });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/customers/phone/:phone — lookup by phone
router.get('/phone/:phone', async (req, res) => {
  try {
    const phone = req.params.phone.replace(/\s+/g, '').replace(/^0/, '+260');
    const customer = await Customer.findOne({
      $or: [{ phone }, { secondaryPhones: phone }],
      isActive: true,
    });
    if (!customer) return res.status(404).json({ error: 'Customer not found' });
    res.json({ customer });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/customers — create
router.post('/', async (req, res) => {
  try {
    const { error, value } = customerSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const existing = await Customer.findOne({ phone: value.phone.replace(/^0/, '+260') });
    if (existing) {
      // Return existing customer so staff can update if needed
      return res.status(409).json({ error: 'Customer with this phone already exists.', customer: existing });
    }
    const customer = await Customer.create({ ...value, createdBy: req.user._id });
    res.status(201).json({ customer });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/customers/:id — update
router.patch('/:id', async (req, res) => {
  try {
    const updateSchema = Joi.object({
      name: Joi.string().allow(''),
      idNumber: Joi.string().allow(''),
      secondaryPhones: Joi.array().items(Joi.string().pattern(phoneRegex)).max(2),
      notes: Joi.string().allow(''),
    });
    const { error, value } = updateSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const customer = await Customer.findByIdAndUpdate(req.params.id, value, { new: true });
    if (!customer) return res.status(404).json({ error: 'Customer not found' });
    res.json({ customer });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
