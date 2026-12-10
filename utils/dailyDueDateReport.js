const ExcelJS = require('exceljs');
const Ticket = require('../models/ticket.model');

const IST_TIMEZONE = 'Asia/Kolkata';

const TICKET_COLUMNS = [
  'TicketID',
  'Assignee',
  'Creator',
  'CreatedAt',
  'Vehicle Availability Date',
  'UpdatedAt',
  'DueDate',
  'isTicketClosed',
  'issueFound',
  'resolution',
  'noOfVehicles',
  'oldVehicleNumber',
  'VehicleNumber',
  'reasonForTicketClosure',
  'subjectLine',
  'Technician',
  'TicketStatus',
  'TaskType',
  'CustomerCharges',
  'Customer conveyance',
  'TechnicianCharges',
  'TotalTechCharges',
  'TotalCustomerCharges',
  'techConveyance',
  'customerConveyance',
  'CourierCharges',
  'MaterialCharges',
  'TechIFSC',
  'TechAccountNumber',
  'AccountHolderName',
  'QSTClientName',
  'QSTClientProject',
  'QSTClientTicketNumber',
  'Location',
  'State',
  'Description',
  'IMEINumber',
  'SimNumber',
  'DeviceType',
];

/**
 * Returns YYYY-MM-DD for yesterday (or a specified YYYY-MM-DD) in Asia/Kolkata.
 */
function getReportDateYMD(targetDate) {
  if (targetDate && /^\d{4}-\d{2}-\d{2}$/.test(String(targetDate).trim())) {
    return String(targetDate).trim();
  }
  const now = new Date();
  // Format current IST date as YYYY-MM-DD, then subtract 1 calendar day in UTC
  const todayIST = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const [y, m, d] = todayIST.split('-').map(Number);
  const yesterdayUtc = new Date(Date.UTC(y, m - 1, d - 1));
  return yesterdayUtc.toISOString().slice(0, 10);
}

/**
 * Formats a YYYY-MM-DD string as "DD MMM" (e.g. "30 Nov").
 */
function formatDueDateLabel(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
  }).format(dt);
}

/**
 * Formats a Date value as DD/MM/YYYY in Asia/Kolkata timezone.
 */
function formatDateIST(value) {
  if (!value) return '';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(dt);
}

function getQstClientNameDisplay(client, fallback = '') {
  if (!client) return fallback;
  if (client.companyShortName && client.companyShortName.trim().length >= 5) {
    return client.companyShortName.trim();
  }
  if (client.companyName && client.companyName.trim().length >= 5) {
    return client.companyName.trim();
  }
  return client.companyName || client.companyShortName || fallback;
}

function parseOldVehicleNumber(raw) {
  try {
    if (!Array.isArray(raw) || raw.length === 0) return '';
    const isPlain = raw.every(
      (val) =>
        typeof val === 'string' &&
        !val.includes('[') &&
        !val.includes(']') &&
        !val.includes('"')
    );
    if (isPlain) return raw.map((v) => v.trim()).filter(Boolean).join(', ');

    let combined = raw.join('').replace(/"\s*"/g, '","');
    if (!combined.startsWith('[')) combined = '[' + combined;
    if (!combined.endsWith(']')) combined = combined + ']';
    const parsed = JSON.parse(combined);
    return Array.isArray(parsed)
      ? parsed.map((v) => String(v).trim()).filter(Boolean).join(', ')
      : '';
  } catch {
    return '';
  }
}

/**
 * Maps a populated Ticket document to the 39-column export row.
 */
function flattenTicketForReport(ticket) {
  const isClosed =
    Boolean(ticket.isTicketClosed) ||
    String(ticket.ticketStatus || '').trim().toLowerCase() === 'work done';

  return {
    TicketID: String(ticket._id),
    Assignee: ticket.assignee?.name || ticket.assigneeNameString || '',
    Creator: ticket.creator?.name || 'super admin',
    CreatedAt: formatDateIST(ticket.createdAt),
    'Vehicle Availability Date': formatDateIST(ticket.ticketAvailabilityDate),
    UpdatedAt: formatDateIST(ticket.updatedAt),
    DueDate: formatDateIST(ticket.dueDate),
    isTicketClosed: isClosed ? 'Closed' : 'Open',
    issueFound: ticket.issueFoundRef?.issueFoundName || ticket.issueFound || '',
    resolution: ticket.resolutionRef?.ResolutionName || ticket.resolution || '',
    noOfVehicles: ticket.noOfVehicles ?? '',
    oldVehicleNumber: parseOldVehicleNumber(ticket.oldVehicleNumber),
    VehicleNumber: Array.isArray(ticket.vehicleNumbers)
      ? ticket.vehicleNumbers
          .map((v) => (typeof v === 'string' ? v : v?.vehicleNumber || ''))
          .filter(Boolean)
          .join(', ')
      : '',
    reasonForTicketClosure: ticket.reasonForTicketClosure || '',
    subjectLine: ticket.subjectLine || '',
    Technician: ticket.technician?.name || ticket.technicianNameString || '',
    TicketStatus: ticket.ticketStatus || '-',
    TaskType: ticket.taskType?.taskName || ticket.taskTypeString || '',
    CustomerCharges: ticket.customerCharges ?? 0,
    'Customer conveyance': ticket.customerConveyance ?? 0,
    TechnicianCharges: ticket.technicianCharges ?? 0,
    TotalTechCharges: ticket.totalTechCharges ?? 0,
    TotalCustomerCharges: ticket.totalCustomerCharges ?? 0,
    techConveyance: ticket.techConveyance ?? 0,
    customerConveyance: ticket.customerConveyance ?? 0,
    CourierCharges: ticket.courierCharges ?? 0,
    MaterialCharges: ticket.materialCharges ?? 0,
    TechIFSC: ticket.techIFSCCode || '',
    TechAccountNumber: ticket.techAccountNumber || '',
    AccountHolderName: ticket.accountHolderName || '',
    QSTClientName: getQstClientNameDisplay(
      ticket.qstClientName,
      ticket.qstClientNameString || ''
    ),
    QSTClientProject: ticket.qstClientProjectName || '',
    QSTClientTicketNumber: ticket.qstClientTicketNumber || '',
    Location: ticket.location || '',
    State: ticket.state || '',
    Description: ticket.description || '',
    IMEINumber: ticket.imeiNumbers?.[0] || '',
    SimNumber: Array.isArray(ticket.simNumbers) ? ticket.simNumbers.join(', ') : '',
    DeviceType: ticket.deviceType?.deviceName || ticket.devicetypeNameString || '',
  };
}

/**
 * Builds pivot structure grouped by Assignee -> TicketStatus -> TaskType.
 */
function buildPivotModel(rows) {
  const assigneesSet = new Set();
  const statusTaskMap = new Map(); // status -> Set(taskType)
  const counts = new Map(); // `${assignee}||${status}||${taskType}` -> count

  for (const row of rows) {
    const assignee = row.Assignee || 'Unassigned';
    const status = row.TicketStatus || 'Unknown';
    const task = row.TaskType || 'Unknown';

    assigneesSet.add(assignee);
    if (!statusTaskMap.has(status)) {
      statusTaskMap.set(status, new Set());
    }
    statusTaskMap.get(status).add(task);

    const key = `${assignee}||${status}||${task}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }

  const assignees = Array.from(assigneesSet).sort((a, b) =>
    a.localeCompare(b, 'en', { sensitivity: 'base' })
  );
  const statuses = Array.from(statusTaskMap.keys()).sort((a, b) =>
    a.localeCompare(b, 'en', { sensitivity: 'base' })
  );
  const statusGroups = statuses.map((status) => ({
    status,
    tasks: Array.from(statusTaskMap.get(status)).sort((a, b) =>
      a.localeCompare(b, 'en', { sensitivity: 'base' })
    ),
  }));

  return { assignees, statusGroups, counts };
}

function applyThinBorder(cell) {
  cell.border = {
    top: { style: 'thin', color: { argb: 'FFD0D7DE' } },
    left: { style: 'thin', color: { argb: 'FFD0D7DE' } },
    bottom: { style: 'thin', color: { argb: 'FFD0D7DE' } },
    right: { style: 'thin', color: { argb: 'FFD0D7DE' } },
  };
}

function styleHeaderCell(cell, bgArgb = 'FFD9E1F2', align = 'center') {
  cell.font = { bold: true, size: 10 };
  cell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: bgArgb },
  };
  cell.alignment = { horizontal: align, vertical: 'middle' };
  applyThinBorder(cell);
}

/**
 * Queries tickets for yesterday's (or targetDate's) due date in IST and builds the Excel buffer.
 */
async function generateDailyDueDateReport({ targetDate } = {}) {
  const reportDateStr = getReportDateYMD(targetDate);
  const dueDateLabel = formatDueDateLabel(reportDateStr);

  const startOfDayIST = new Date(`${reportDateStr}T00:00:00.000+05:30`);
  const endOfDayIST = new Date(`${reportDateStr}T23:59:59.999+05:30`);

  const tickets = await Ticket.find({
    dueDate: { $gte: startOfDayIST, $lte: endOfDayIST },
  })
    .populate('qstClientName', 'companyShortName companyName')
    .populate('assignee', 'name')
    .populate('taskType', 'taskName')
    .populate('deviceType', 'deviceName')
    .populate('technician', 'name')
    .populate('resolutionRef', 'ResolutionName')
    .populate('issueFoundRef', 'issueFoundName')
    .populate('creator', 'name')
    .sort({ createdAt: -1 })
    .lean();

  const flattenedRows = tickets.map(flattenTicketForReport);
  const { assignees, statusGroups, counts } = buildPivotModel(flattenedRows);

  const wb = new ExcelJS.Workbook();
  wb.creator = 'AlgoMatix CRM';
  wb.created = new Date();

  const ws = wb.addWorksheet(`Due Date ${dueDateLabel}`);

  // Rows 1 & 2 remain blank (matching template)
  // Row 3: Pivot title row
  ws.getCell(3, 1).value = 'Count of TicketID';
  ws.getCell(3, 2).value = 'Column Labels';
  styleHeaderCell(ws.getCell(3, 1), 'FFD9E1F2', 'left');
  styleHeaderCell(ws.getCell(3, 2), 'FFD9E1F2', 'left');

  // Build column layout for Left Pivot (starts col 1) and Right Pivot
  // Left Pivot: [Row Labels] + for each status: [...tasks, `${status} Total`] + [Grand Total]
  const leftCols = [];
  leftCols.push({ type: 'label', row4: '', row5: 'Row Labels' });
  for (const grp of statusGroups) {
    grp.tasks.forEach((task, idx) => {
      leftCols.push({
        type: 'count',
        status: grp.status,
        task,
        row4: idx === 0 ? grp.status : '',
        row5: task,
      });
    });
    leftCols.push({
      type: 'statusTotal',
      status: grp.status,
      row4: `${grp.status} Total`,
      row5: '',
    });
  }
  leftCols.push({ type: 'grandTotal', row4: 'Grand Total', row5: '' });

  // Separator column index (1-based)
  const rightStartCol = leftCols.length + 2;

  // Right Pivot: [Due Date: DD MMM / Type of task] + for each status: [...tasks, (Total if >1 task)] + [Grand Total]
  const rightCols = [];
  rightCols.push({
    type: 'label',
    row4: `Due Date: ${dueDateLabel}`,
    row5: 'Type of task',
  });
  for (const grp of statusGroups) {
    grp.tasks.forEach((task, idx) => {
      rightCols.push({
        type: 'count',
        status: grp.status,
        task,
        row4: idx === 0 ? grp.status : '',
        row5: task,
      });
    });
    if (grp.tasks.length > 1) {
      rightCols.push({
        type: 'statusTotal',
        status: grp.status,
        row4: '',
        row5: 'Total',
      });
    }
  }
  rightCols.push({ type: 'grandTotal', row4: 'Grand Total', row5: '' });

  // Write Pivot Headers (Rows 4 & 5)
  leftCols.forEach((col, i) => {
    const cIdx = i + 1;
    const c4 = ws.getCell(4, cIdx);
    const c5 = ws.getCell(5, cIdx);
    c4.value = col.row4;
    c5.value = col.row5;
    styleHeaderCell(c4, 'FFD9E1F2', i === 0 ? 'left' : 'center');
    styleHeaderCell(c5, 'FFEDEDED', i === 0 ? 'left' : 'center');
  });

  rightCols.forEach((col, i) => {
    const cIdx = rightStartCol + i;
    const c4 = ws.getCell(4, cIdx);
    const c5 = ws.getCell(5, cIdx);
    c4.value = col.row4;
    c5.value = col.row5;
    styleHeaderCell(c4, 'FFD9E1F2', i === 0 ? 'left' : 'center');
    styleHeaderCell(c5, 'FFEDEDED', i === 0 ? 'left' : 'center');
  });

  // Helper to compute cell value for a pivot column and assignee
  const getPivotCellValue = (col, assignee) => {
    if (col.type === 'label') return assignee;
    if (col.type === 'count') {
      const val = counts.get(`${assignee}||${col.status}||${col.task}`) || 0;
      return val > 0 ? val : null;
    }
    if (col.type === 'statusTotal') {
      const grp = statusGroups.find((g) => g.status === col.status);
      const sum = (grp?.tasks || []).reduce(
        (acc, t) => acc + (counts.get(`${assignee}||${col.status}||${t}`) || 0),
        0
      );
      return sum > 0 ? sum : null;
    }
    if (col.type === 'grandTotal') {
      let sum = 0;
      for (const grp of statusGroups) {
        for (const t of grp.tasks) {
          sum += counts.get(`${assignee}||${grp.status}||${t}`) || 0;
        }
      }
      return sum > 0 ? sum : null;
    }
    return null;
  };

  // Write Assignee rows starting at Row 6
  let currentRow = 6;
  for (const assignee of assignees) {
    leftCols.forEach((col, i) => {
      const cell = ws.getCell(currentRow, i + 1);
      cell.value = getPivotCellValue(col, assignee);
      cell.alignment = { horizontal: i === 0 ? 'left' : 'right', vertical: 'middle' };
      if (col.type === 'statusTotal' || col.type === 'grandTotal') {
        cell.font = { bold: true };
      }
      applyThinBorder(cell);
    });

    rightCols.forEach((col, i) => {
      const cell = ws.getCell(currentRow, rightStartCol + i);
      cell.value = getPivotCellValue(col, assignee);
      cell.alignment = { horizontal: i === 0 ? 'left' : 'right', vertical: 'middle' };
      if (col.type === 'statusTotal' || col.type === 'grandTotal') {
        cell.font = { bold: true };
      }
      applyThinBorder(cell);
    });

    currentRow++;
  }

  // Grand Total row
  const getColumnGrandTotal = (col) => {
    if (col.type === 'label') return 'Grand Total';
    let total = 0;
    for (const assignee of assignees) {
      total += getPivotCellValue(col, assignee) || 0;
    }
    return total;
  };

  leftCols.forEach((col, i) => {
    const cell = ws.getCell(currentRow, i + 1);
    cell.value = getColumnGrandTotal(col);
    styleHeaderCell(cell, 'FFD9E1F2', i === 0 ? 'left' : 'right');
  });

  rightCols.forEach((col, i) => {
    const cell = ws.getCell(currentRow, rightStartCol + i);
    cell.value = getColumnGrandTotal(col);
    styleHeaderCell(cell, 'FFD9E1F2', i === 0 ? 'left' : 'right');
  });

  currentRow++;

  // Raw Ticket Data Table Header
  TICKET_COLUMNS.forEach((header, idx) => {
    const cell = ws.getCell(currentRow, idx + 1);
    cell.value = header;
    styleHeaderCell(cell, 'FF1F4E78', 'left');
    cell.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
  });
  currentRow++;

  // Raw Ticket Data Rows
  for (const row of flattenedRows) {
    TICKET_COLUMNS.forEach((colName, idx) => {
      const cell = ws.getCell(currentRow, idx + 1);
      cell.value = row[colName] !== undefined && row[colName] !== null ? row[colName] : '';
    });
    currentRow++;
  }

  // Set sensible column widths
  const maxCols = Math.max(TICKET_COLUMNS.length, rightStartCol + rightCols.length - 1);
  for (let c = 1; c <= maxCols; c++) {
    let maxLen = 12;
    ws.getColumn(c).eachCell({ includeEmpty: false }, (cell) => {
      const val = cell.value !== null && cell.value !== undefined ? String(cell.value) : '';
      if (val.length + 2 > maxLen) {
        maxLen = Math.min(val.length + 2, 40);
      }
    });
    ws.getColumn(c).width = maxLen;
  }

  const buffer = await wb.xlsx.writeBuffer();
  const filename = `Daily_Ticket_Report_DueDate_${reportDateStr}.xlsx`;

  return {
    buffer,
    filename,
    reportDateStr,
    dueDateLabel,
    ticketCount: flattenedRows.length,
    assigneeCount: assignees.length,
  };
}

module.exports = {
  generateDailyDueDateReport,
  getReportDateYMD,
};
