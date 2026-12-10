const express = require('express');
const router = express.Router();
const dailyReportController = require('../controllers/dailyReport.controller');

// Trigger daily due-date Excel report email on demand (POST or GET for easy testing)
router.post('/trigger', dailyReportController.triggerDailyDueDateReport);
router.get('/trigger', dailyReportController.triggerDailyDueDateReport);

// Check daily report schedule & last run status
router.get('/status', dailyReportController.getDailyReportStatus);

module.exports = router;
