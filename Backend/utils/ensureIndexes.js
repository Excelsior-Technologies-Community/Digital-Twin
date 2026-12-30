const { DataTypes, QueryTypes } = require('sequelize');
const User = require('../models/User');
const OtpVerification = require('../models/OtpVerification');
const UserLoginLog = require('../models/UserLoginLog');
const Twin = require('../models/Twin');
const TwinConversation = require('../models/TwinConversation');
const A2ATask = require('../models/A2ATask');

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

const ensureTwinBooleanColumn = async (sequelize, { columnName, defaultVal }) => {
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
       AND COLUMN_NAME = :columnName`,
    {
      replacements: { tableName: actualTableName, columnName },
      type: QueryTypes.SELECT,
    }
  );

  if (!Array.isArray(existing) || existing.length === 0) {
    try {
      await sequelize.query(
        `ALTER TABLE \`${actualTableName}\` ADD COLUMN \`${columnName}\` TINYINT(1) NOT NULL DEFAULT ${defaultVal}`
      );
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

const executeIdempotentAlter = async (sequelize, sql, logMessage) => {
  try {
    await sequelize.query(sql);
    if (logMessage) {
      console.log(logMessage);
    }
  } catch (err) {
    const errorCode = err?.parent?.code || err?.original?.code;
    if (errorCode === 'ER_DUP_FIELDNAME' || errorCode === 'ER_DUP_KEYNAME') {
      return;
    }
    throw err;
  }
};

const ensureUsersOAuthSchema = async (sequelize) => {
  const expectedName = normalizeExpectedTableName(User.getTableName()).trim().toLowerCase();
  if (!expectedName) {
    return;
  }

  const tables = await sequelize.query(
    `SELECT TABLE_NAME
     FROM INFORMATION_SCHEMA.TABLES
     WHERE TABLE_SCHEMA = DATABASE()
       AND LOWER(TABLE_NAME) = :expectedName
     LIMIT 1`,
    {
      replacements: { expectedName },
      type: QueryTypes.SELECT,
    }
  );

  const actualTableName = Array.isArray(tables) && tables[0]?.TABLE_NAME;
  if (!actualTableName) {
    return;
  }

  const columns = await sequelize.query(
    `SELECT COLUMN_NAME, IS_NULLABLE, CHARACTER_MAXIMUM_LENGTH
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = :tableName`,
    {
      replacements: { tableName: actualTableName },
      type: QueryTypes.SELECT,
    }
  );

  const columnMap = new Map();
  if (Array.isArray(columns)) {
    for (const col of columns) {
      if (typeof col?.COLUMN_NAME === 'string') {
        columnMap.set(col.COLUMN_NAME.toLowerCase(), col);
      }
    }
  }

  const phoneCol = columnMap.get('phone');
  if (phoneCol && String(phoneCol.IS_NULLABLE).toUpperCase() === 'NO') {
    await executeIdempotentAlter(
      sequelize,
      `ALTER TABLE \`${actualTableName}\` MODIFY COLUMN \`phone\` VARCHAR(30) NULL DEFAULT NULL`,
      `Updated ${actualTableName}.phone to allow NULL`
    );
  }

  const passwordHashCol = columnMap.get('passwordhash');
  if (passwordHashCol && String(passwordHashCol.IS_NULLABLE).toUpperCase() === 'NO') {
    await executeIdempotentAlter(
      sequelize,
      `ALTER TABLE \`${actualTableName}\` MODIFY COLUMN \`passwordHash\` VARCHAR(255) NULL DEFAULT NULL`,
      `Updated ${actualTableName}.passwordHash to allow NULL`
    );
  }

  const avatarUrlCol = columnMap.get('avatarurl');
  if (!avatarUrlCol) {
    await executeIdempotentAlter(
      sequelize,
      `ALTER TABLE \`${actualTableName}\` ADD COLUMN \`avatarUrl\` VARCHAR(512) NULL DEFAULT NULL`,
      `Added database column avatarUrl to ${actualTableName}`
    );
  } else if (
    Number.isFinite(Number(avatarUrlCol.CHARACTER_MAXIMUM_LENGTH)) &&
    Number(avatarUrlCol.CHARACTER_MAXIMUM_LENGTH) < 512
  ) {
    await executeIdempotentAlter(
      sequelize,
      `ALTER TABLE \`${actualTableName}\` MODIFY COLUMN \`avatarUrl\` VARCHAR(512) NULL DEFAULT NULL`,
      `Expanded ${actualTableName}.avatarUrl to VARCHAR(512)`
    );
  }

  if (!columnMap.has('googleid')) {
    await executeIdempotentAlter(
      sequelize,
      `ALTER TABLE \`${actualTableName}\` ADD COLUMN \`googleId\` VARCHAR(64) NULL DEFAULT NULL`,
      `Added database column googleId to ${actualTableName}`
    );
  }

  if (!columnMap.has('authprovider')) {
    await executeIdempotentAlter(
      sequelize,
      `ALTER TABLE \`${actualTableName}\` ADD COLUMN \`authProvider\` ENUM('LOCAL', 'GOOGLE') NOT NULL DEFAULT 'LOCAL'`,
      `Added database column authProvider to ${actualTableName}`
    );
  }

  if (!columnMap.has('tokenversion')) {
    await executeIdempotentAlter(
      sequelize,
      `ALTER TABLE \`${actualTableName}\` ADD COLUMN \`tokenVersion\` INT NOT NULL DEFAULT 0`,
      `Added database column tokenVersion to ${actualTableName}`
    );
  }
};

const ensureUsersGoogleIndex = async (sequelize, usersTable) => {
  if (!usersTable) {
    return;
  }

  const stats = await sequelize.query(
    `SELECT INDEX_NAME
     FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = :tableName
       AND (INDEX_NAME = 'uniq_users_google_id' OR LOWER(COLUMN_NAME) = 'googleid')
     LIMIT 1`,
    {
      replacements: { tableName: usersTable },
      type: QueryTypes.SELECT,
    }
  );

  if (Array.isArray(stats) && stats.length > 0) {
    return;
  }

  await executeIdempotentAlter(
    sequelize,
    `ALTER TABLE \`${usersTable}\` ADD UNIQUE INDEX \`uniq_users_google_id\` (\`googleId\`)`,
    `Created database index uniq_users_google_id on ${usersTable}`
  );
};

const ensureSchemaColumns = async (sequelize) => {
  const queryInterface = sequelize.getQueryInterface();

  await ensureNullableColumn(queryInterface, Twin.getTableName(), 'userId', {
    type: DataTypes.INTEGER,
    allowNull: true,
  });

  await ensureTwinBooleanColumn(sequelize, { columnName: 'isIndexable', defaultVal: 0 });
  await ensureTwinBooleanColumn(sequelize, { columnName: 'isActive', defaultVal: 1 });

  await ensureUsersOAuthSchema(sequelize);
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
  const [usersTable, otpTable, loginLogsTable, twinsTable, conversationsTable, a2aTasksTable] = await Promise.all([
    resolveActualTableName(queryInterface, User.getTableName()),
    resolveActualTableName(queryInterface, OtpVerification.getTableName()),
    resolveActualTableName(queryInterface, UserLoginLog.getTableName()),
    resolveActualTableName(queryInterface, Twin.getTableName()),
    resolveActualTableName(queryInterface, TwinConversation.getTableName()),
    resolveActualTableName(queryInterface, A2ATask.getTableName()),
  ]);

  await ensureUsersGoogleIndex(sequelize, usersTable);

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
      name: 'uniq_twins_public_slug',
      fields: ['publicSlug'],
      unique: true,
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
    twinsTable && {
      tableName: twinsTable,
      name: 'idx_twins_active_indexable_updated',
      fields: ['isActive', 'isIndexable', 'updatedAt'],
    },
    conversationsTable && {
      tableName: conversationsTable,
      name: 'idx_twin_conversations_twin_created',
      fields: ['twinId', 'createdAt'],
    },
    a2aTasksTable && {
      tableName: a2aTasksTable,
      name: 'idx_a2a_tasks_twin_created',
      fields: ['twinId', 'createdAt'],
    },
    a2aTasksTable && {
      tableName: a2aTasksTable,
      name: 'idx_a2a_tasks_context',
      fields: ['contextId'],
    },
    a2aTasksTable && {
      tableName: a2aTasksTable,
      name: 'idx_a2a_tasks_slug_created',
      fields: ['publicSlug', 'createdAt'],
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
