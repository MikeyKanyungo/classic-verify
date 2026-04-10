const crypto = require('crypto');

/**
 * Generate a secure 6-digit OTP
 */
const generateOTP = () => {
  const bytes = crypto.randomBytes(3);
  const num = parseInt(bytes.toString('hex'), 16);
  return String(num % 1000000).padStart(6, '0');
};

/**
 * Calculate OTP expiry time
 */
const getOTPExpiry = () => {
  const minutes = parseInt(process.env.OTP_EXPIRY_MINUTES || '10');
  return new Date(Date.now() + minutes * 60 * 1000);
};

/**
 * Check if OTP is expired
 */
const isOTPExpired = (expiresAt) => {
  return new Date() > new Date(expiresAt);
};

module.exports = { generateOTP, getOTPExpiry, isOTPExpired };
