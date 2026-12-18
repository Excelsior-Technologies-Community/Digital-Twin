const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');
const User = require('./User');

const Twin = sequelize.define('Twin', {
  userId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  resumeId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  bio: {
    type: DataTypes.TEXT('long'),
  },
  title: {
    type: DataTypes.STRING,
  },
  email: {
    type: DataTypes.STRING,
  },
  phone: {
    type: DataTypes.STRING,
  },
  skills: {
    type: DataTypes.JSON,
  },
  experience: {
    type: DataTypes.JSON,
  },
  education: {
    type: DataTypes.JSON,
  },
  rawResumeText: {
    type: DataTypes.TEXT('long'),
  },
  tone: {
    type: DataTypes.STRING,
    defaultValue: 'Professional',
  },
  publicSlug: {
    type: DataTypes.STRING,
    unique: true,
    allowNull: false,
  },
  isIndexable: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true,
  },
}, {
  indexes: [
    {
      name: 'idx_twins_resume_id',
      fields: ['resumeId'],
    },
    {
      name: 'idx_twins_indexable_updated',
      fields: ['isIndexable', 'updatedAt'],
    },
    {
      name: 'idx_twins_active_indexable_updated',
      fields: ['isActive', 'isIndexable', 'updatedAt'],
    },
  ],
});

User.hasMany(Twin, { foreignKey: 'userId', constraints: false });
Twin.belongsTo(User, { foreignKey: 'userId', constraints: false });

module.exports = Twin;
