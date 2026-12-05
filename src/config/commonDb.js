
import { logger } from '../utils/logger.js';

/**
 * Common PostgreSQL database functions.
 *
 * db can be:
 * 1. pool   - For normal database queries.
 * 2. client - For manually managed transactions.
 */

// Validate dynamic SQL identifiers (table and column names).
// SQL values should always use $1, $2, etc.
const quoteIdentifier = (identifier) => {
  if (
    typeof identifier !== 'string' ||
    !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(identifier)
  ) {
    throw new Error(`Invalid SQL identifier: ${identifier}`);
  }

  return `"${identifier}"`;
};

const logDbError = (functionName, err) => {
  logger.error(
    {
      err,
      function: functionName,
      code: err.code,
    },
    `Database error in ${functionName}`
  );
};

export default {

  /**
   * Execute a PostgreSQL query.
   */
  executeQuery: async function (db, sql, values = []) {
    try {
      return await db.query(sql, values);
    } catch (err) {
      logDbError('executeQuery', err);
      throw err;
    }
  },

  /**
   * Insert one row.
   * Returns the inserted row or null.
   */
  insertOne: async function (db, sql, values = []) {
    try {
      const result = await db.query(sql, values);

      return result.rows[0] ?? null;

    } catch (err) {
      logDbError('insertOne', err);
      throw err;
    }
  },

  /**
   * Insert multiple rows.
   *
   * Example:
   * insertMany(db, 'users', ['name', 'email'], [
   *   ['User 1', 'user1@example.com'],
   *   ['User 2', 'user2@example.com']
   * ]);
   */
  insertMany: async function (db, table, columns, rows) {
    try {
      if (!Array.isArray(rows) || rows.length === 0) {
        throw new Error('No rows provided for insertion');
      }

      if (!Array.isArray(columns) || columns.length === 0) {
        throw new Error('No columns provided for insertion');
      }

      // Validate table and column names
      const tableName = table
        .split('.')
        .map(quoteIdentifier)
        .join('.');

      const cols = columns
        .map(quoteIdentifier)
        .join(', ');

      const values = [];

      const placeholders = rows.map((row) => {

        if (!Array.isArray(row) || row.length !== columns.length) {
          throw new Error(
            'Each row must contain values matching the columns'
          );
        }

        const rowPlaceholders = row.map((value) => {
          values.push(value);
          return `$${values.length}`;
        });

        return `(${rowPlaceholders.join(', ')})`;
      });

      const sql = `
        INSERT INTO ${tableName} (${cols})
        VALUES ${placeholders.join(', ')}
        RETURNING *
      `;

      const result = await db.query(sql, values);

      return result.rows;

    } catch (err) {
      logDbError('insertMany', err);
      throw err;
    }
  },

  /**
   * Update records.
   * Returns the number of affected rows.
   */
  updateOne: async function (db, sql, values = []) {
    try {
      const result = await db.query(sql, values);

      return result.rowCount;

    } catch (err) {
      logDbError('updateOne', err);
      throw err;
    }
  },

  /**
   * Delete records.
   * Returns the number of deleted rows.
   */
  deleteOne: async function (db, sql, values = []) {
    try {
      const result = await db.query(sql, values);

      return result.rowCount;

    } catch (err) {
      logDbError('deleteOne', err);
      throw err;
    }
  },

  /**
   * Find one record.
   * Returns object or null if no record exists.
   */
  findOne: async function (db, sql, values = []) {
    try {
      const result = await db.query(sql, values);

      return result.rows[0] ?? null;

    } catch (err) {
      logDbError('findOne', err);
      throw err;
    }
  },

  /**
   * Find multiple records.
   * Returns an array.
   */
  find: async function (db, sql, values = []) {
    try {
      const result = await db.query(sql, values);

      return result.rows;

    } catch (err) {
      logDbError('find', err);
      throw err;
    }
  },

  /**
   * Insert a log record.
   *
   * table: Log table name
   * attrJson: Object containing column names and values
   */
  insertLog: async function (db, table, attrJson) {
    try {
      if (
        !attrJson ||
        typeof attrJson !== 'object' ||
        Array.isArray(attrJson) ||
        Object.keys(attrJson).length === 0
      ) {
        throw new Error('Invalid log data');
      }

      const keys = Object.keys(attrJson);

      const columns = keys
        .map(quoteIdentifier)
        .join(', ');

      const placeholders = keys
        .map((_, index) => `$${index + 1}`)
        .join(', ');

      const values = Object.values(attrJson);

      const tableName = table
        .split('.')
        .map(quoteIdentifier)
        .join('.');

      const sql = `
        INSERT INTO ${tableName} (${columns})
        VALUES (${placeholders})
      `;

      await db.query(sql, values);

    } catch (err) {
      logDbError('insertLog', err);
      throw err;
    }
  },

  /**
   * Log changed fields between two objects.
   */
  logChanges: async function (obj1, obj2, userId, model, db, logTable) {
    try {
      const changes = Object.keys(obj1).filter(
        (key) => obj1[key] !== obj2[key]
      );

      for (const item of changes) {
        const log = {
          userid: userId,
          table: model,
          column: item,
          oldvalue: obj1[item],
          newvalue: obj2[item],
        };

        await this.insertLog(db, logTable, log);
      }

    } catch (err) {
      logDbError('logChanges', err);
      throw err;
    }
  },

};
