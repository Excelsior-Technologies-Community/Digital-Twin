const { DataTypes, QueryTypes } = require('sequelize');
const User = require('../models/User');
const OtpVerification = require('../models/OtpVerification');
const UserLoginLog = require('../models/UserLoginLog');
const Twin = require('../models/Twin');
const TwinConversation = require('../models/TwinConversation');

const extractTableName = (entry) => {
  if (typeof entry === 'string') {
    return entry;
  }
  if (entry && typeof entry === 'object') {
    if (typeof entry.tableName === 'string') {
      return entry.tableName;
    }
    if (typeof entry.name === 'string') {
      return entry.name;
    }
    const firstVal = Object.values(entry)[0];
    if (typeof firstVal === 'string') {
      return firstVal;
    }
  }
  return '';
};

const normalizeExpectedTableName = (modelTableName) => {
  if (typeof modelTableName === 'string') {
    return modelTableName;
  }
  if (modelTableName && typeof modelTableName === 'object' && typeof modelTableName.tableName === 'string') {
    return modelTableName.tableName;
  }
  return String(modelTableName || '');
};

const resolveActualTableName = async (queryInterface, expectedName) => {
  const target = normalizeExpectedTableName(expectedName).trim().toLowerCase();
  if (!target) {
    return null;
  }

  const rawTables = await queryInterface.showAllTables();
  if (!Array.isArray(rawTables)) {
    return null;
  }

  for (const entry of rawTables) {
    const actual = extractTableName(entry).trim();
    if (actual && actual.toLowerCase() === target) {
      return actual;
    }
  }

  return null;
};

const hasMatchingIndex = (existingIndexes, targetFields) => {
  if (!Array.isArray(existingIndexes)) {
    return false;
  }

  const normalizedTargets = targetFields.map((field) => field.toLowerCase());

  return existingIndexes.some((index) => {
    if (!Array.isArray(index?.fields) || index.fields.length !== normalizedTargets.length) {
      return false;
    }

    return index.fields.every(
      (field, idx) =>
        typeof field?.attribute === 'string' &&
        field.attribute.toLowerCase() === normalizedTargets[idx]
    );
  });
};

const ensureNullableColumn = async (queryInterface, modelTableName, columnName, columnDefinition) => {
  const actualTableName = await resolveActualTableName(queryInterface, modelTableName);
  if (!actualTableName) {
    return;
  }

  const columns = await queryInterface.describeTable(actualTableName);
  const targetLower = columnName.toLowerCase();
  const hasColumn =
    columns &&
    Object.keys(columns).some((existingName) => existingName.toLowerCase() === targetLower);

  if (!hasColumn) {
    try {
      await queryInterface.addColumn(actualTableName, columnName, columnDefinition);
      console.log(`Added database column ${columnName} to ${actualTableName}`);
    } catch (err) {
      const errorCode = err?.parent?.code || err?.original?.code;
      if (errorCode === 'ER_DUP_FIELDNAME') {
        return;
      }
      throw err;
    }
  }
};

const ensureTwinIndexableColumn = async (sequelize) => {
  const queryInterface = sequelize.getQueryInterface();
  const actualTableName = await resolveActualTableName(queryInterface, Twin.getTableName());
  if (!actualTableName) {
    return;
  }

  const existing = await sequelize.query(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = :tableName
       AND COLUMN_NAME = 'isIndexable'`,
    {
      replacements: { tableName: actualTableName },
      type: QueryTypes.SELECT,
    }
  );

  if (!Array.isArray(existing) || existing.length === 0) {
    try {
      await sequelize.query(
        `ALTER TABLE \`${actualTableName}\` ADD COLUMN \`isIndexable\` TINYINT(1) NOT NULL DEFAULT 0`
      );
      console.log(`Added database column isIndexable to ${actualTableName}`);
    } catch (err) {
      const errorCode = err?.parent?.code || err?.original?.code;
      if (errorCode === 'ER_DUP_FIELDNAME') {
        return;
      }
      throw err;
    }
  }
};

const ensureSchemaColumns = async (sequelize) => {
  const queryInterface = sequelize.getQueryInterface();

  await ensureNullableColumn(queryInterface, Twin.getTableName(), 'userId', {
    type: DataTypes.INTEGER,
    allowNull: true,
  });

  await ensureTwinIndexableColumn(sequelize);

  await ensureNullableColumn(queryInterface, User.getTableName(), 'avatarUrl', {
    type: DataTypes.STRING(255),
    allowNull: true,
    defaultValue: null,
  });
};

const ensureTableIndex = async (
  queryInterface,
  existingIndexes,
  { tableName, name, fields, unique = false }
) => {
  const nameExists =
    Array.isArray(existingIndexes) && existingIndexes.some((index) => index?.name === name);

  if (nameExists || hasMatchingIndex(existingIndexes, fields)) {
    return;
  }

  try {
    const indexOptions = { name, fields };
    if (unique) {
      indexOptions.unique = true;
    }
    await queryInterface.addIndex(tableName, indexOptions);
    console.log(`Created database index ${name} on ${tableName}`);
  } catch (err) {
    const errorCode = err?.parent?.code || err?.original?.code;
    if (errorCode === 'ER_DUP_KEYNAME') {
      return;
    }
    throw err;
  }
};

const ensureDatabaseIndexes = async (sequelize) => {
  await ensureSchemaColumns(sequelize);

  const queryInterface = sequelize.getQueryInterface();
  const [usersTable, otpTable, loginLogsTable, twinsTable, conversationsTable] = await Promise.all([
    resolveActualTableName(queryInterface, User.getTableName()),
    resolveActualTableName(queryInterface, OtpVerification.getTableName()),
    resolveActualTableName(queryInterface, UserLoginLog.getTableName()),
    resolveActualTableName(queryInterface, Twin.getTableName()),
    resolveActualTableName(queryInterface, TwinConversation.getTableName()),
  ]);

  const indexSpecs = [
    usersTable && {
      tableName: usersTable,
      name: 'uniq_users_email',
      fields: ['email'],
      unique: true,
    },
    otpTable && {
      tableName: otpTable,
      name: 'idx_otp_email_purpose_created',
      fields: ['email', 'purpose', 'createdAt'],
    },
    loginLogsTable && {
      tableName: loginLogsTable,
      name: 'idx_login_logs_user_logged_in',
      fields: ['userId', 'loggedInAt'],
    },
    twinsTable && {
      tableName: twinsTable,
      name: 'idx_twins_resume_id',
      fields: ['resumeId'],
    },
    twinsTable && {
      tableName: twinsTable,
      name: 'idx_twins_user_id',
      fields: ['userId'],
    },
    twinsTable && {
      tableName: twinsTable,
      name: 'idx_twins_user_updated',
      fields: ['userId', 'updatedAt'],
    },
    twinsTable && {
      tableName: twinsTable,
      name: 'idx_twins_indexable_updated',
      fields: ['isIndexable', 'updatedAt'],
    },
    conversationsTable && {
      tableName: conversationsTable,
      name: 'idx_twin_conversations_twin_created',
      fields: ['twinId', 'createdAt'],
    },
  ].filter(Boolean);

  const indexesByTable = new Map();

  for (const spec of indexSpecs) {
    if (!indexesByTable.has(spec.tableName)) {
      const existing = await queryInterface.showIndex(spec.tableName);
      indexesByTable.set(spec.tableName, existing);
    }

    await ensureTableIndex(queryInterface, indexesByTable.get(spec.tableName), spec);
  }
};

module.exports = {
  resolveActualTableName,
  hasMatchingIndex,
  ensureSchemaColumns,
  ensureDatabaseIndexes,
};
