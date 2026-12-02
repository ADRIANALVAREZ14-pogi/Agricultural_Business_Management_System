// WBS 2.2.1–2.2.3 — Department Expenses

const model = require('../models/expenseModel');
const logActivity = require('../utils/activityLog');

// Expense categories
const CATEGORIES = {
  gulayan: [
    'sourcing',
    'logistics',
    'labor',
    'utilities'
  ],

  prutasan: [
    'sourcing',
    'storage',
    'logistics',
    'labor',
    'utilities'
  ],

  babuyan: [
    'feed',
    'veterinary care',
    'labor',
    'utilities'
  ]
};

// Display expenses and automatic totals
exports.list = async (req, res) => {
  const department = req.params.dept;

  const {
    from = '1970-01-01',
    to = '2999-12-31',
    category = ''
  } = req.query;

  if (!CATEGORIES[department]) {
    return res.status(400).json({
      message: 'Invalid department.'
    });
  }

  const [rows] = await model.listFilteredExpenses([
    department,
    from,
    to,
    category,
    category
  ]);

  // Initialize category totals
  const totals = {};

  CATEGORIES[department].forEach(c => {
    totals[c] = 0;
  });

  // Compute expenses per category
  rows.forEach(row => {
    totals[row.category] =
      (totals[row.category] || 0) +
      Number(row.amount);
  });

  // Compute total expenses
  const grandTotal =
    Math.round(
      Object.values(totals)
        .reduce((sum, amount) => sum + amount, 0) * 100
    ) / 100;

  res.json({
    categories: CATEGORIES[department],
    rows,
    totals,
    grandTotal
  });
};

// Record manual expenses
exports.create = async (req, res) => {
  const {
    department,
    batch_id,
    category,
    note,
    spent_at
  } = req.body;

  const amount = Number(req.body.amount);

  // Validate department and category
  if (
    !CATEGORIES[department]?.includes(category) ||
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    return res.status(400).json({
      message: 'Choose a valid category and amount.'
    });
  }

  // Gulayan and Prutasan expense validation
  if (
    department === 'gulayan' ||
    department === 'prutasan'
  ) {
    // Sourcing is automatically recorded by Inventory
    if (category === 'sourcing') {
      return res.status(400).json({
        message: 'Sourcing expenses are recorded automatically when adding stock.'
      });
    }

    // Integer expense amount
    if (
      !Number.isSafeInteger(amount) ||
      amount > 9999999999
    ) {
      return res.status(400).json({
        message: 'Expense amount must be a valid whole number.'
      });
    }

    if (
      !String(note || '').trim() ||
      String(note).length > 255
    ) {
      return res.status(400).json({
        message: 'Enter a valid expense description.'
      });
    }
  }

  // Existing Babuyan functionality
  if (department === 'babuyan') {
    if (!batch_id) {
      return res.status(400).json({
        message: 'Choose a batch for Babuyan expenses.'
      });
    }

    const [[batch]] = await model.findBatchId([
      batch_id
    ]);

    if (!batch) {
      return res.status(400).json({
        message: 'Batch not found.'
      });
    }
  }

  // Validate expense date
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(spent_at || '')
  ) {
    return res.status(400).json({
      message: 'Valid expense date required.'
    });
  }

  // Save expense to database
  await model.createExpense([
    department,
    department === 'babuyan' ? batch_id : null,
    category,
    amount,
    note || '',
    spent_at
  ]);

  // Record activity
  await logActivity(
    req.user,
    department,
    `Expense ${category}: ${amount}`
  );

  res.json({
    message: 'Expense saved successfully.'
  });
};