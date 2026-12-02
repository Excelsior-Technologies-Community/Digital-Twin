const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const OtpVerification = sequelize.define('OtpVerification', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  email: {
    type: DataTypes.STRING(190),
    allowNull: false,
  },
  purpose: {
    type: DataTypes.ENUM('SIGNUP', 'RESET_PASSWORD'),
    allowNull: false,
  },
  otpHash: {
    type: DataTypes.STRING(255),
    allowNull: false,
  },
  expiresAt: {
    type: DataTypes.DATE,
    allowNull: false,
  },
  attempts: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
  },
  maxAttempts: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 5,
  },
  consumedAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
}, {
  tableName: 'OtpVerifications',
  timestamps: true,
  charset: 'utf8mb4',
  collate: 'utf8mb4_unicode_ci',
  hooks: {
    beforeValidate: (record) => {
      if (typeof record.email === 'string') {
        record.email = record.email.trim().toLowerCase();
      }
    },
  },
  indexes: [
    {
      name: 'idx_otp_email_purpose_created',
      fields: ['email', 'purpose', 'createdAt'],
    },
  ],
});

module.exports = OtpVerification;
