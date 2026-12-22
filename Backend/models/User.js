const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const User = sequelize.define('User', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING(120),
    allowNull: false,
  },
  phone: {
    type: DataTypes.STRING(30),
    allowNull: true,
    defaultValue: null,
  },
  email: {
    type: DataTypes.STRING(190),
    allowNull: false,
  },
  passwordHash: {
    type: DataTypes.STRING(255),
    allowNull: true,
    defaultValue: null,
  },
  googleId: {
    type: DataTypes.STRING(64),
    allowNull: true,
    defaultValue: null,
  },
  authProvider: {
    type: DataTypes.ENUM('LOCAL', 'GOOGLE'),
    allowNull: false,
    defaultValue: 'LOCAL',
  },
  isVerified: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  verifiedAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  lastLoginAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  lastLoginIp: {
    type: DataTypes.STRING(64),
    allowNull: true,
  },
  loginCount: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
  },
  tokenVersion: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
  },
  avatarUrl: {
    type: DataTypes.STRING(512),
    allowNull: true,
    defaultValue: null,
  },
}, {
  tableName: 'Users',
  timestamps: true,
  charset: 'utf8mb4',
  collate: 'utf8mb4_unicode_ci',
  hooks: {
    beforeValidate: (user) => {
      if (typeof user.email === 'string') {
        user.email = user.email.trim().toLowerCase();
      }
      if (typeof user.name === 'string') {
        user.name = user.name.trim();
      }
      if (typeof user.phone === 'string') {
        const trimmedPhone = user.phone.trim();
        user.phone = trimmedPhone || null;
      }
      if (typeof user.googleId === 'string') {
        const trimmedGoogleId = user.googleId.trim();
        user.googleId = trimmedGoogleId || null;
      }
    },
  },
  indexes: [
    {
      name: 'uniq_users_email',
      unique: true,
      fields: ['email'],
    },
    {
      name: 'uniq_users_google_id',
      unique: true,
      fields: ['googleId'],
    },
  ],
});

module.exports = User;
