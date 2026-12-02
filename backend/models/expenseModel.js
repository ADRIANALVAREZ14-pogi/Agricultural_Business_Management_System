// WBS 2.2.1–2.2.3 — Department Expenses Model

const db = require('../config/db');

// Retrieve expenses
async function listFilteredExpenses(values) {
  return await db.query(
    `SELECT *
     FROM expenses
     WHERE department = ?
     AND spent_at BETWEEN ? AND ?
     AND (? = '' OR category = ?)
     ORDER BY spent_at DESC, id DESC`,
    values
  );
}

// Find Babuyan batch
async function findBatchId(values) {
  return await db.query(
    'SELECT id FROM batches WHERE id = ?',
    values
  );
}

// Save expense
async function createExpense(values) {
  return await db.query(
    `INSERT INTO expenses (
      department,
      batch_id,
      category,
      amount,
      note,
      spent_at
    )
    VALUES (?, ?, ?, ?, ?, ?)`,
    values
  );
}

module.exports = {
  listFilteredExpenses,
  findBatchId,
  createExpense
};