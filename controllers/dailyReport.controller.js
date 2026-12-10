const {
  runDailyDueDateReportEmail,
  getLastReportStatus,
  DEFAULT_RECIPIENTS,
} = require('../Crone-Job/DailyDueDateReportCron');

/**
 * Triggers the daily due-date Excel report email on demand (for testing or manual resend).
 * Optional query/body params:
 *  - date: YYYY-MM-DD (defaults to yesterday in Asia/Kolkata)
 *  - to: comma-separated emails or array (defaults to zaaves7@gmail.com, aaves.dev@gmail.com)
 */
const triggerDailyDueDateReport = async (req, res) => {
  try {
    const targetDate = req.body?.date || req.query?.date || undefined;
    const rawTo = req.body?.to || req.query?.to;
    let recipients;

    if (Array.isArray(rawTo)) {
      recipients = rawTo.map((e) => String(e).trim()).filter(Boolean);
    } else if (typeof rawTo === 'string' && rawTo.trim()) {
      recipients = rawTo
        .split(',')
        .map((e) => e.trim())
        .filter(Boolean);
    }

    const result = await runDailyDueDateReportEmail({ targetDate, recipients });

    if (result.success) {
      return res.status(200).json({
        success: true,
        message: 'Daily due-date report generated and emailed successfully.',
        data: result.summary,
      });
    }

    return res.status(result.reason === 'ALREADY_RUNNING' ? 409 : 500).json({
      success: false,
      message: `Failed to send daily report: ${result.reason || result.error}`,
      data: result,
    });
  } catch (error) {
    console.error('[DailyReportController] Error triggering daily report:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while triggering daily report.',
      error: error.message,
    });
  }
};

/**
 * Returns schedule info and last execution status for the daily due-date report.
 */
const getDailyReportStatus = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      schedule: '0 9 * * * (Every day at 9:00 AM IST / Asia/Kolkata)',
      defaultRecipients: DEFAULT_RECIPIENTS,
      status: getLastReportStatus(),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve daily report status.',
      error: error.message,
    });
  }
};

module.exports = {
  triggerDailyDueDateReport,
  getDailyReportStatus,
};
