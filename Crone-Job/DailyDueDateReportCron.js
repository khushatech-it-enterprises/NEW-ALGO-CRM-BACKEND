const cron = require('node-cron');
const dotenv = require('dotenv');
const sendEmail = require('../utils/SendEmail');
const { generateDailyDueDateReport } = require('../utils/dailyDueDateReport');

dotenv.config();

const DEFAULT_RECIPIENTS = ['zaaves7@gmail.com', 'aaves.dev@gmail.com'];

let isReportRunning = false;
let lastReportStatus = {
  status: 'idle',
  lastRun: null,
  lastSummary: null,
};

/**
 * Generates yesterday's (or targetDate's) due-date Excel report and emails it.
 */
async function runDailyDueDateReportEmail({ targetDate, recipients } = {}) {
  if (isReportRunning) {
    console.warn('⚠️ [DailyDueDateReportCron] Report job is already running. Skipping.');
    return { success: false, reason: 'ALREADY_RUNNING' };
  }

  isReportRunning = true;
  const toList =
    Array.isArray(recipients) && recipients.length > 0
      ? recipients
      : DEFAULT_RECIPIENTS;

  try {
    console.log(
      `📊 [DailyDueDateReportCron] Generating report at ${new Date().toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
      })} IST...`
    );

    const {
      buffer,
      filename,
      reportDateStr,
      dueDateLabel,
      ticketCount,
      assigneeCount,
    } = await generateDailyDueDateReport({ targetDate });

    const subject = `Daily Ticket Report - Due Date: ${dueDateLabel} (${reportDateStr})`;
    const html = `
      <div style="font-family: Arial, sans-serif; color: #222; line-height: 1.5;">
        <h3 style="margin-bottom: 8px;">Daily Ticket Report (Due Date: ${dueDateLabel})</h3>
        <p>Please find attached the daily ticket report for due date <strong>${reportDateStr}</strong>.</p>
        <ul>
          <li><strong>Total Tickets:</strong> ${ticketCount}</li>
          <li><strong>Assignees:</strong> ${assigneeCount}</li>
          <li><strong>Attachment:</strong> ${filename}</li>
        </ul>
        <p style="font-size: 12px; color: #666;">This is an automated email from AlgoMatix CRM.</p>
      </div>
    `;
    const text = `Daily Ticket Report (Due Date: ${dueDateLabel} / ${reportDateStr})\nTotal Tickets: ${ticketCount}\nAssignees: ${assigneeCount}\nSee attached Excel file: ${filename}`;

    await sendEmail({
      to: toList.join(', '),
      subject,
      html,
      text,
      attachments: [
        {
          filename,
          content: buffer,
          contentType:
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        },
      ],
    });

    const summary = {
      reportDate: reportDateStr,
      dueDateLabel,
      ticketCount,
      assigneeCount,
      filename,
      recipients: toList,
      sentAt: new Date().toISOString(),
    };

    lastReportStatus = {
      status: 'success',
      lastRun: new Date().toISOString(),
      lastSummary: summary,
    };

    console.log(
      `✅ [DailyDueDateReportCron] Report sent to ${toList.join(', ')} (${ticketCount} tickets).`
    );
    return { success: true, summary };
  } catch (error) {
    console.error('❌ [DailyDueDateReportCron] Failed to send daily report:', error);
    lastReportStatus = {
      status: 'failed',
      lastRun: new Date().toISOString(),
      lastSummary: { error: error.message },
    };
    return { success: false, error: error.message };
  } finally {
    isReportRunning = false;
  }
}

// Schedule daily at 9:00 AM IST (Asia/Kolkata)
const dailyReportJob = cron.schedule(
  '0 9 * * *',
  async () => {
    console.log('⏰ [DailyDueDateReportCron] Scheduled 9:00 AM IST trigger fired.');
    await runDailyDueDateReportEmail();
  },
  {
    scheduled: true,
    timezone: 'Asia/Kolkata',
  }
);

console.log(
  '📅 [DailyDueDateReportCron] Scheduled daily due-date report at 09:00 AM IST (Asia/Kolkata).'
);

// Support manual CLI invocation: node Crone-Job/DailyDueDateReportCron.js --manual
if (require.main === module || process.argv.includes('--manual')) {
  const connectDB = require('../config/db');
  connectDB().then(async () => {
    const result = await runDailyDueDateReportEmail();
    console.log('Manual report result:', result);
    process.exit(result.success ? 0 : 1);
  });
}

module.exports = {
  dailyReportJob,
  runDailyDueDateReportEmail,
  getLastReportStatus: () => lastReportStatus,
  DEFAULT_RECIPIENTS,
};
