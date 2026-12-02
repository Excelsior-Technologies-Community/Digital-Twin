const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');
const User = require('./User');

const UserLoginLog = sequelize.define('UserLoginLog', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  loggedInAt: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
  },
  ipAddress: {
    type: DataTypes.STRING(64),
    allowNull: true,
  },
  userAgent: {
    type: DataTypes.STRING(255),
    allowNull: true,
  },
  status: {
    type: DataTypes.ENUM('SUCCESS', 'FAILED'),
    allowNull: false,
    defaultValue: 'SUCCESS',
  },
}, {
  tableName: 'UserLoginLogs',
  timestamps: true,
  charset: 'utf8mb4',
  collate: 'utf8mb4_unicode_ci',
  indexes: [
    {
      name: 'idx_login_logs_user_logged_in',
      fields: ['userId', 'loggedInAt'],
    },
  ],
});

User.hasMany(UserLoginLog, { foreignKey: 'userId', onDelete: 'CASCADE' });
UserLoginLog.belongsTo(User, { foreignKey: 'userId' });

module.exports = UserLoginLog;
