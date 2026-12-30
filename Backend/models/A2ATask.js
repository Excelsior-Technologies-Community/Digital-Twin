const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');
const Twin = require('./Twin');

const A2ATask = sequelize.define('A2ATask', {
  id: {
    type: DataTypes.CHAR(36),
    primaryKey: true,
    allowNull: false,
  },
  contextId: {
    type: DataTypes.STRING(64),
    allowNull: false,
  },
  twinId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'Twins',
      key: 'id',
    },
    onDelete: 'CASCADE',
  },
  publicSlug: {
    type: DataTypes.STRING(255),
    allowNull: false,
  },
  skillId: {
    type: DataTypes.STRING(64),
    allowNull: false,
  },
  callerAgentName: {
    type: DataTypes.STRING(120),
    allowNull: false,
    defaultValue: 'External A2A Agent',
  },
  state: {
    type: DataTypes.ENUM(
      'submitted',
      'working',
      'input-required',
      'completed',
      'failed',
      'canceled'
    ),
    allowNull: false,
    defaultValue: 'submitted',
  },
  requestMessages: {
    type: DataTypes.JSON,
    allowNull: false,
  },
  artifacts: {
    type: DataTypes.JSON,
    allowNull: true,
  },
  history: {
    type: DataTypes.JSON,
    allowNull: true,
  },
  metadata: {
    type: DataTypes.JSON,
    allowNull: true,
  },
  errorMessage: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
}, {
  tableName: 'A2ATasks',
  timestamps: true,
  charset: 'utf8mb4',
  collate: 'utf8mb4_unicode_ci',
  indexes: [
    {
      name: 'idx_a2a_tasks_twin_created',
      fields: ['twinId', 'createdAt'],
    },
    {
      name: 'idx_a2a_tasks_context',
      fields: ['contextId'],
    },
    {
      name: 'idx_a2a_tasks_slug_created',
      fields: ['publicSlug', 'createdAt'],
    },
  ],
});

Twin.hasMany(A2ATask, { foreignKey: 'twinId', onDelete: 'CASCADE' });
A2ATask.belongsTo(Twin, { foreignKey: 'twinId', onDelete: 'CASCADE' });

module.exports = A2ATask;
