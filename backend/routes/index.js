// WBS 1.1–4.4 — Shared API Route Integration
// Assigned Members: John Adrian Alvarez, Jhewell Latag

const router = require('express').Router();

// Authentication and authorization
const {
  authRequired,
  adminOnly,
  deptAccess
} = require('../utils/auth');

// Controllers
const auth = require('../controllers/authController');
const inv = require('../controllers/inventoryController');
const sales = require('../controllers/salesController');

const gulayanSales = require(
  '../controllers/gulayanSalesController'
);

const prutasanSales = require(
  '../controllers/prutasanSalesController'
);

const babuyanSales = require(
  '../controllers/babuyanSalesController'
);

const posCheckout = require(
  '../controllers/posCheckoutController'
);

const exp = require('../controllers/expenseController');
const live = require('../controllers/livestockController');
const audit = require('../controllers/auditController');
const usage = require('../controllers/usageController');
const health = require('../controllers/healthController');
const report = require('../controllers/reportController');
const overview = require('../controllers/overviewController');

const model = require('../models/indexRouteModel');

// Catch asynchronous errors
const wrap = fn => (req, res, next) =>
  fn(req, res, next).catch(next);

// Admin inventory access
const inventoryWriter = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      message: 'Admin only.'
    });
  }

  next();
};

// Inventory editing permission
const inventoryEditor = async (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      message: 'Admin only.'
    });
  }

  const [[item]] =
    await model.getInventoryDepartment([
      req.params.id
    ]);

  if (!item) {
    return res.status(404).json({
      message: 'Item not found.'
    });
  }

  next();
};

// Babuyan access permission
const babuyanAccess = (req, res, next) => {
  if (
    !['admin', 'babuyan'].includes(req.user.role)
  ) {
    return res.status(403).json({
      message: 'Babuyan only.'
    });
  }

  next();
};

// Babuyan staff permission
const babuyanStaffOnly = (req, res, next) => {
  if (req.user.role !== 'babuyan') {
    return res.status(403).json({
      message: 'Babuyan staff only.'
    });
  }

  next();
};


// ========================================
// AUTHENTICATION
// ========================================

// Login
router.post(
  '/auth/login',
  wrap(auth.login)
);

// Check user session
router.get(
  '/auth/session',
  authRequired,
  (req, res) => {
    res.json({
      user: req.user
    });
  }
);


// ========================================
// USER ACCESS
// ========================================

// Display users
router.get(
  '/users',
  authRequired,
  adminOnly,
  wrap(auth.listUsers)
);

// Create user
router.post(
  '/users',
  authRequired,
  adminOnly,
  wrap(auth.createUser)
);

// Update user
router.put(
  '/users/:id',
  authRequired,
  adminOnly,
  wrap(auth.updateUser)
);


// ========================================
// INVENTORY
// ========================================

// Display department inventory
router.get(
  '/inventory/:dept',
  authRequired,
  deptAccess,
  wrap(inv.list)
);

// Daily Stock Movement and End-of-Day Stock
router.get(
  '/inventory/:dept/movements',
  authRequired,
  deptAccess,
  wrap(inv.movements)
);

// Add Stock and Automatic Sourcing Expense
router.post(
  '/inventory',
  authRequired,
  inventoryWriter,
  wrap(inv.addStock)
);

// Record Spoilage
router.post(
  '/inventory/spoilage',
  authRequired,
  adminOnly,
  wrap(inv.addSpoilage)
);

// Update Inventory
router.put(
  '/inventory/:id',
  authRequired,
  wrap(inventoryEditor),
  wrap(inv.update)
);

// Archive Inventory Item
router.delete(
  '/inventory/:id',
  authRequired,
  wrap(inventoryEditor),
  wrap(inv.remove)
);


// ========================================
// MONTHLY AUDIT
// ========================================

// Display audit records
router.get(
  '/audit/:dept',
  authRequired,
  adminOnly,
  wrap(audit.log)
);

// Display audit schedule
router.get(
  '/audit/:dept/schedule',
  authRequired,
  adminOnly,
  wrap(audit.getSchedule)
);

// Update audit schedule
router.put(
  '/audit/:dept/schedule',
  authRequired,
  adminOnly,
  wrap(audit.setSchedule)
);

// Submit monthly audit
router.post(
  '/audit',
  authRequired,
  adminOnly,
  wrap(audit.submit)
);

// Approve monthly audit
router.post(
  '/audit/:id/approve',
  authRequired,
  adminOnly,
  wrap(audit.approve)
);

// Reject monthly audit
router.post(
  '/audit/:id/reject',
  authRequired,
  adminOnly,
  wrap(audit.reject)
);


// ========================================
// BABUYAN USAGE
// ========================================

// Display usage records
router.get(
  '/usage',
  authRequired,
  babuyanAccess,
  wrap(usage.list)
);

// Record usage
router.post(
  '/usage',
  authRequired,
  babuyanStaffOnly,
  wrap(usage.create)
);

// Update usage
router.put(
  '/usage/:id',
  authRequired,
  babuyanStaffOnly,
  wrap(usage.update)
);


// ========================================
// SALES RECORDING
// ========================================

// WBS 1.1.1 / 1.1.2 / 1.1.4
// Display department sales
router.get(
  '/sales/:dept',
  authRequired,
  deptAccess,
  wrap((req, res) => {

    const controller = {
      gulayan: gulayanSales,
      prutasan: prutasanSales,
      babuyan: babuyanSales
    }[req.params.dept] || sales;

    return controller.list(req, res);

  })
);

// POS Checkout
// Automatic inventory deduction
router.post(
  '/pos-checkout',
  authRequired,
  deptAccess,
  wrap(posCheckout.create)
);

// Record department sales
router.post(
  '/sales',
  authRequired,
  deptAccess,
  wrap((req, res) => {

    const controller = {
      gulayan: gulayanSales,
      prutasan: prutasanSales,
      babuyan: babuyanSales
    }[req.body.department] || sales;

    return controller.create(req, res);

  })
);


// ========================================
// EXPENSES
// ========================================

// Display department expenses
// Automatic category totals and total expenses
router.get(
  '/expenses/:dept',
  authRequired,
  adminOnly,
  wrap(exp.list)
);

// Add manual expenses
// Logistics, Labor, Utilities and Storage
// Sourcing is recorded automatically by Add Stock
router.post(
  '/expenses',
  authRequired,
  adminOnly,
  wrap(exp.create)
);


// ========================================
// LIVESTOCK MANAGEMENT
// ========================================

// Display livestock batches
router.get(
  '/batches',
  authRequired,
  babuyanAccess,
  wrap(live.list)
);

// Create livestock batch
router.post(
  '/batches',
  authRequired,
  adminOnly,
  wrap(live.create)
);

// Update livestock batch
router.put(
  '/batches/:id',
  authRequired,
  adminOnly,
  wrap(live.update)
);

// Calculate batch profit
router.get(
  '/batches/:id/profit',
  authRequired,
  adminOnly,
  wrap(live.profit)
);


// ========================================
// LIVESTOCK HEALTH MONITORING
// ========================================

// Display health records
router.get(
  '/batches/:id/health',
  authRequired,
  adminOnly,
  wrap(health.list)
);

// Add health record
router.post(
  '/batches/:id/health',
  authRequired,
  adminOnly,
  wrap(health.add)
);

// Update health record
router.put(
  '/batches/:id/health/:logId',
  authRequired,
  adminOnly,
  wrap(health.update)
);

// Delete health record
router.delete(
  '/batches/:id/health/:logId',
  authRequired,
  adminOnly,
  wrap(health.remove)
);


// ========================================
// REPORTS
// ========================================

// Monthly department report
router.get(
  '/reports/monthly/:dept',
  authRequired,
  adminOnly,
  wrap(report.monthly)
);

// Livestock batch report
router.get(
  '/reports/batch/:id',
  authRequired,
  adminOnly,
  wrap(report.batch)
);

// Sales report
router.get(
  '/reports/sales/:dept',
  authRequired,
  adminOnly,
  wrap(report.sales)
);

// Expenses report
router.get(
  '/reports/expenses/:dept',
  authRequired,
  adminOnly,
  wrap(report.expenses)
);

// Export report
router.post(
  '/reports/export',
  authRequired,
  adminOnly,
  wrap(report.exportFile)
);


// ========================================
// ANALYTICS
// ========================================

// Overall business analytics
router.get(
  '/analytics/overview',
  authRequired,
  adminOnly,
  wrap(overview.overview)
);

// Department analytics
router.get(
  '/analytics/:dept',
  authRequired,
  adminOnly,
  wrap(report.analytics)
);


// ========================================
// ACTIVITY LOG
// ========================================

// Display filtered activity records
router.get(
  '/activity',
  authRequired,
  adminOnly,
  wrap(async (req, res) => {

    const {
      user = '',
      dept = '',
      date = ''
    } = req.query;

    const [rows] =
      await model.listFilteredActivityLogs([
        `%${user}%`,
        `%${dept}%`,
        date,
        date
      ]);

    res.json(rows);

  })
);


// Export all API routes
module.exports = router;