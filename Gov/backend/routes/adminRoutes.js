const express = require('express');
const router = express.Router();
const {
  addOfficer,
  getOfficers,
  resetOfficerPassword,
  updateOfficer,
  toggleOfficerSuspension,
  deleteOfficer,
  getAnalytics,
  getAuditLogs,
} = require('../controllers/adminController');
const { protect, admin } = require('../middleware/authMiddleware');

router.route('/analytics').get(protect, admin, getAnalytics);
router.route('/audit-logs').get(protect, admin, getAuditLogs);

router.route('/officers')
  .post(protect, admin, addOfficer)
  .get(protect, admin, getOfficers);

router.route('/officers/:id')
  .put(protect, admin, updateOfficer)
  .delete(protect, admin, deleteOfficer);

router.put('/officers/:id/reset-password', protect, admin, resetOfficerPassword);
router.put('/officers/:id/suspend', protect, admin, toggleOfficerSuspension);

module.exports = router;
