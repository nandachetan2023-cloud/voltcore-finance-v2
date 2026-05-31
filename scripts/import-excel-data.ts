import * as xlsx from 'xlsx';
import { PrismaClient } from '@prisma/client';

const DB_TENANT = 'postgresql://postgres:postgres@localhost:5432/erp_finance_dev?schema=public&sslmode=disable';
const DB_DEFAULT = 'postgresql://postgres:postgres@localhost:5432/erp?schema=public&sslmode=disable';

const prisma = new PrismaClient({ datasources: { db: { url: DB_TENANT } } });
const prismaDefault = new PrismaClient({ datasources: { db: { url: DB_DEFAULT } } });

function excelSerialToDate(serial: number): string {
  if (typeof serial !== 'number') return String(serial);
  const utc_days = Math.floor(serial - 25569);
  return new Date(utc_days * 86400 * 1000).toISOString();
}

function parseDate(val: any): string | null {
  if (!val || val === 'NA' || val === '-' || val === '') return null;
  if (typeof val === 'number') {
    const d = excelSerialToDate(val);
    return d;
  }
  const s = val.toString().trim();
  if (s.length === 5 && /^\d+$/.test(s)) return excelSerialToDate(parseInt(s));
  const m = s.match(/(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{2,4})/);
  if (m) {
    const [_, dd, mm, yy] = m;
    const y = yy.length === 2 ? 2000 + parseInt(yy) : parseInt(yy);
    return `${y}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}T00:00:00.000Z`;
  }
  return null;
}

function num(val: any): number {
  if (!val || val === 'NA' || val === '-' || val === '') return 0;
  const s = val.toString().replace(/,/g, '').trim();
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
}

async function upsertInvoice(billNo: string, data: {
  trackingNo?: string | null;
  poNo?: string | null;
  client?: string | null;
  area?: string | null;
  month?: string | null;
  billDate?: string | null;
  invoiceValue?: number;
  gstValue?: number;
  totalInvoiceValue?: number;
}): Promise<number> {
  // Try to find existing invoice by billNo
  const existing = await prisma.finInvoice.findFirst({ where: { invoiceNo: billNo } });
  if (existing) return existing.id;

  // Create new invoice
  const inv = await prisma.finInvoice.create({
    data: {
      invoiceNo: billNo,
      trackingNo: data.trackingNo || null,
      poNo: data.poNo || null,
      client: data.client || null,
      area: data.area || null,
      month: data.month || null,
      invoiceDate: data.billDate ? new Date(data.billDate) : new Date(),
      dueDate: new Date(),
      invoiceValue: data.invoiceValue || 0,
      gstValue: data.gstValue || 0,
      grandTotal: data.totalInvoiceValue || 0,
      siteId: 1,
      status: 'Pending',
    },
  });
  return inv.id;
}

async function importOutstanding() {
  console.log('\n=== OS DETAILS → FinOutstanding (299 records) ===');
  const wb = xlsx.readFile('C:/work/erp/fnancialappdata/ALL SITE(2024-2026) 09-05-2025.xlsx');
  const ws = wb.Sheets['OS DETAILS'];
  const rows = xlsx.utils.sheet_to_json(ws, { header: 1, defval: '' }) as any[][];

  let count = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r[3]) continue;
    try {
      const billNo = r[3].toString();
      const invoiceId = await upsertInvoice(billNo, {
        trackingNo: r[1]?.toString() || null,
        poNo: r[2]?.toString() || null,
        client: r[4]?.toString() || null,
        area: r[5]?.toString() || null,
        month: r[6]?.toString() || null,
        billDate: parseDate(r[7]),
        invoiceValue: num(r[8]),
        gstValue: num(r[9]),
        totalInvoiceValue: num(r[10]),
      });

      await prisma.finOutstanding.create({
        data: {
          invoiceId,
          trackingNo: r[1]?.toString() || null,
          poNo: r[2]?.toString() || null,
          billNo,
          client: r[4]?.toString() || null,
          area: r[5]?.toString() || null,
          month: r[6]?.toString() || null,
          billDate: parseDate(r[7]) ? new Date(parseDate(r[7])!) : new Date(),
          invoiceValue: num(r[8]),
          gstValue: num(r[9]),
          totalInvoiceValue: num(r[10]),
          tdsDeduction: num(r[11]),
          kpiDeduction: num(r[12]),
          safetyDeduction: num(r[13]),
          creditNote: num(r[14]),
          otherDeduction: num(r[15]),
          totalDeduction: num(r[16]),
          afterTdsBalance: num(r[17]),
          receivedAmount: num(r[18]),
          receivedAmount2: num(r[19]),
          receivedDate: parseDate(r[20]) ? new Date(parseDate(r[20])!) : null,
          voucherNo: r[21]?.toString() || null,
          roundoffAmount: num(r[22]),
          balanceAmount: num(r[23]),
          remarks: r[24]?.toString() || null,
          siteId: 1,
        },
      });
      count++;
    } catch (e: any) {
      console.error(`  Row ${i} error: ${e.message.substring(0, 100)}`);
    }
  }
  console.log(`  Inserted ${count} outstanding records`);
}

async function importMasterInvoices() {
  console.log('\n=== Master List Tax Invoice → FinInvoice (supplemental) ===');
  const wb = xlsx.readFile('C:/work/erp/fnancialappdata/Bill Details 25-26 Updated 02.05.2025 (1).xlsx');
  const ws = wb.Sheets['Master List Tax Invoice'];
  const rows = xlsx.utils.sheet_to_json(ws, { header: 1, defval: '' }) as any[][];

  let count = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r[3]) continue;
    try {
      const billNo = r[3].toString();
      const existing = await prisma.finInvoice.findFirst({ where: { invoiceNo: billNo } });
      if (existing) { count++; continue; }

      const monthRaw = r[6];
      let month: string | null = null;
      if (typeof monthRaw === 'number' && monthRaw > 40000) {
        month = excelSerialToDate(monthRaw).substring(0, 7);
      } else if (monthRaw) {
        month = monthRaw.toString();
      }

      await prisma.finInvoice.create({
        data: {
          invoiceNo: billNo,
          trackingNo: r[1]?.toString() || null,
          poNo: r[2]?.toString() || null,
          client: r[4]?.toString() || null,
          area: r[5]?.toString() || null,
          month,
          invoiceDate: parseDate(r[7]) ? new Date(parseDate(r[7])!) : new Date(),
          eInvoiceDate: parseDate(r[8]) ? new Date(parseDate(r[8])!) : null,
          invoiceValue: num(r[9]),
          gstValue: num(r[10]),
          grandTotal: num(r[11]),
          dueDate: new Date(),
          siteId: 1,
          status: 'Pending',
        },
      });
      count++;
    } catch (e: any) {
      console.error(`  Row ${i} error: ${e.message.substring(0, 100)}`);
    }
  }
  console.log(`  Inserted/skipped ${count} invoices`);
}

async function importCreditNotes() {
  console.log('\n=== Master List CR Note → FinCreditNote ===');
  const wb = xlsx.readFile('C:/work/erp/fnancialappdata/Bill Details 25-26 Updated 02.05.2025 (1).xlsx');
  const ws = wb.Sheets['Master List CR Note'];
  const rows = xlsx.utils.sheet_to_json(ws, { header: 1, defval: '' }) as any[][];

  let count = 0;
  for (let i = 3; i < rows.length; i++) {
    const r = rows[i];
    if (!r[3]) continue;
    try {
      // Find or create matching invoice
      const againstInvoice = r[5]?.toString();
      let invoiceId = 1;
      if (againstInvoice) {
        const inv = await prisma.finInvoice.findFirst({ where: { invoiceNo: { contains: againstInvoice } } });
        if (inv) invoiceId = inv.id;
      }

      await prisma.finCreditNote.create({
        data: {
          creditNoteNo: r[3].toString(),
          trackingNo: r[1]?.toString() || null,
          poNo: r[2]?.toString() || null,
          client: r[4]?.toString() || null,
          creditNoteAgainstInvoiceNo: againstInvoice || null,
          area: r[6]?.toString() || null,
          monthWork: r[7]?.toString() || null,
          date: parseDate(r[8]) ? new Date(parseDate(r[8])!) : new Date(),
          invoiceValue: num(r[9]),
          gstValue: num(r[10]),
          totalInvoiceValue: num(r[11]),
          amount: num(r[12]),
          afterTdsBalance: num(r[13]),
          receivedAmount: num(r[14]),
          receivedDate: parseDate(r[15]) ? new Date(parseDate(r[15])!) : null,
          voucherNo: r[16]?.toString() || null,
          debitAmount: num(r[17]),
          holdAmount: num(r[18]),
          reason: r[24]?.toString() || null,
          remarks: r[25]?.toString() || null,
          paymentDueDate: parseDate(r[26]) ? new Date(parseDate(r[26])!) : null,
          invoiceId,
          siteId: 1,
          status: 'Issued',
        },
      });
      count++;
    } catch (e: any) {
      console.error(`  Row ${i} error: ${e.message.substring(0, 100)}`);
    }
  }
  console.log(`  Inserted ${count} credit notes`);
}

async function importFollowUps() {
  console.log('\n=== Client Follow Up Data → FinFollowUp ===');
  const wb = xlsx.readFile('C:/work/erp/fnancialappdata/Client Follow Up Data.xlsx');
  const ws = wb.Sheets['Sheet1'];
  const rows = xlsx.utils.sheet_to_json(ws, { header: 1, defval: '' }) as any[][];

  let count = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r[1]) continue;
    try {
      // Find matching invoice by invoiceNo
      const invoiceText = r[3]?.toString() || '';
      const firstInvoiceNo = invoiceText.split(',')[0].trim();
      const inv = firstInvoiceNo
        ? await prisma.finInvoice.findFirst({ where: { invoiceNo: { contains: firstInvoiceNo } } })
        : null;

      await prisma.finFollowUp.create({
        data: {
          clientName: r[1]?.toString() || null,
          balanceAmount: num(r[2]),
          invoiceNo: invoiceText || null,
          contactNo: r[4]?.toString() || null,
          contactPerson: r[5]?.toString() || null,
          matterDiscussed: r[6]?.toString() || null,
          callBackDate: parseDate(r[7]) ? new Date(parseDate(r[7])!) : null,
          remarks: r[8]?.toString() || null,
          followUpDate: new Date(),
          mode: 'Call',
          status: 'Pending',
          invoiceId: inv?.id || 1,
        },
      });
      count++;
    } catch (e: any) {
      console.error(`  Row ${i} error: ${e.message.substring(0, 100)}`);
    }
  }
  console.log(`  Inserted ${count} follow-ups`);
}

async function importWorkOrders() {
  console.log('\n=== Work Orders → FinPurchaseOrder ===');
  const wb = xlsx.readFile('C:/work/erp/fnancialappdata/Work order Format new (4) (1) (1) (5)bANK (1) SP.xlsx');
  const ws = wb.Sheets['Sheet1'];
  const rows = xlsx.utils.sheet_to_json(ws, { header: 1, defval: '' }) as any[][];

  let count = 0;
  let skipped = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r[1]) continue;
    try {
      const poNo = r[2]?.toString() || `WO-${i}`;
      // Check duplicate
      const existing = await prisma.finPurchaseOrder.findFirst({ where: { poNo } });
      if (existing) { skipped++; continue; }

      await prisma.finPurchaseOrder.create({
        data: {
          poNo,
          vendorName: r[1].toString(),
          descriptionOfWork: r[3]?.toString() || null,
          orderInitiationDate: parseDate(r[4]) ? new Date(parseDate(r[4])!) : null,
          orderCompletionDate: parseDate(r[5]) ? new Date(parseDate(r[5])!) : null,
          orderBidPercent: r[6]?.toString() || null,
          bgAmount: num(r[7]),
          bgSource: r[8]?.toString() || null,
          totalAmount: num(r[9]),
          unexecutedWorkAmount: num(r[10]),
          amountBookedLastFY: num(r[11]),
          amountBookedCurrentFY: num(r[12]),
          amountToBeBookedByEndFY: num(r[13]),
          billRaisedAmount: num(r[14]),
          amountReceivedOutOfBill: num(r[15]),
          workDoneNotBilled: num(r[16]),
          delayExtensionLetter: r[17]?.toString() || null,
          reasonOfDelay: r[18]?.toString() || null,
          subcontractedTo: r[19]?.toString() || null,
          revisionNo: 1,
          vendorId: '',
          siteId: 1,
          date: new Date(),
          subtotal: num(r[9]),
          taxAmount: 0,
          status: 'Active',
        },
      });
      count++;
    } catch (e: any) {
      console.error(`  Row ${i} error: ${e.message.substring(0, 100)}`);
    }
  }
  console.log(`  Inserted ${count}, skipped ${skipped} (duplicate poNo)`);
}

async function runImport(prisma: PrismaClient, label: string) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`=== ${label} ===`);

  await prisma.finOutstanding.deleteMany();
  await prisma.finFollowUp.deleteMany();
  await prisma.finCreditNote.deleteMany();
  await prisma.finPurchaseOrder.deleteMany();
  await prisma.finInvoice.deleteMany();
  console.log('Cleared records');

  const siteCount = await prisma.finSite.count();
  if (siteCount === 0) {
    await prisma.finSite.create({ data: { id: 1, siteCode: 'MAIN', name: 'Main Site', budget: 0, status: 'Active' } });
    await prisma.$executeRawUnsafe("ALTER SEQUENCE \"FinSite_id_seq\" RESTART WITH 2");
    console.log('Created default site');
  }
  const invCount = await prisma.finInvoice.count();
  if (invCount === 0) {
    await prisma.finInvoice.create({
      data: { id: 1, invoiceNo: 'DEFAULT', invoiceDate: new Date(), dueDate: new Date(), siteId: 1, status: 'Pending' },
    });
    await prisma.$executeRawUnsafe("ALTER SEQUENCE \"FinInvoice_id_seq\" RESTART WITH 2");
    console.log('Created default invoice');
  }

  // Override upsertInvoice closures by redefining them
  // Re-run all imports within this scope
  const upsertInvoiceLocal = async (billNo: string, data: any) => {
    const existing = await prisma.finInvoice.findFirst({ where: { invoiceNo: billNo } });
    if (existing) return existing.id;
    const inv = await prisma.finInvoice.create({
      data: {
        invoiceNo: billNo,
        trackingNo: data.trackingNo || null,
        poNo: data.poNo || null,
        client: data.client || null,
        area: data.area || null,
        month: data.month || null,
        invoiceDate: data.billDate ? new Date(data.billDate) : new Date(),
        dueDate: new Date(),
        invoiceValue: data.invoiceValue || 0,
        gstValue: data.gstValue || 0,
        grandTotal: data.totalInvoiceValue || 0,
        siteId: 1,
        status: 'Pending',
      },
    });
    return inv.id;
  };

  // Parse OS DETAILS
  const wb = xlsx.readFile('C:/work/erp/fnancialappdata/ALL SITE(2024-2026) 09-05-2025.xlsx');
  const ws = wb.Sheets['OS DETAILS'];
  const osRows = xlsx.utils.sheet_to_json(ws, { header: 1, defval: '' }) as any[][];
  let count = 0;
  for (let i = 1; i < osRows.length; i++) {
    const r = osRows[i];
    if (!r[3]) continue;
    try {
      const invoiceId = await upsertInvoiceLocal(r[3].toString(), {
        trackingNo: r[1]?.toString(), poNo: r[2]?.toString(), client: r[4]?.toString(),
        area: r[5]?.toString(), month: r[6]?.toString(), billDate: parseDate(r[7]),
        invoiceValue: num(r[8]), gstValue: num(r[9]), totalInvoiceValue: num(r[10]),
      });
      await prisma.finOutstanding.create({
        data: {
          invoiceId, trackingNo: r[1]?.toString() || null, poNo: r[2]?.toString() || null,
          billNo: r[3].toString(), client: r[4]?.toString() || null, area: r[5]?.toString() || null,
          month: r[6]?.toString() || null, billDate: parseDate(r[7]) ? new Date(parseDate(r[7])!) : new Date(),
          invoiceValue: num(r[8]), gstValue: num(r[9]), totalInvoiceValue: num(r[10]),
          tdsDeduction: num(r[11]), kpiDeduction: num(r[12]), safetyDeduction: num(r[13]),
          creditNote: num(r[14]), otherDeduction: num(r[15]), totalDeduction: num(r[16]),
          afterTdsBalance: num(r[17]), receivedAmount: num(r[18]), receivedAmount2: num(r[19]),
          receivedDate: parseDate(r[20]) ? new Date(parseDate(r[20])!) : null,
          voucherNo: r[21]?.toString() || null, roundoffAmount: num(r[22]),
          balanceAmount: num(r[23]), remarks: r[24]?.toString() || null, siteId: 1,
        },
      });
      count++;
    } catch (e: any) { console.error(`  OS Row ${i} error: ${e.message.substring(0, 80)}`); }
  }
  console.log(`Outstanding: ${count}`);

  // Master List Invoices
  count = 0;
  const wb2 = xlsx.readFile('C:/work/erp/fnancialappdata/Bill Details 25-26 Updated 02.05.2025 (1).xlsx');
  const miWs = wb2.Sheets['Master List Tax Invoice'];
  const miRows = xlsx.utils.sheet_to_json(miWs, { header: 1, defval: '' }) as any[][];
  for (let i = 1; i < miRows.length; i++) {
    const r = miRows[i];
    if (!r[3]) continue;
    try {
      const existing = await prisma.finInvoice.findFirst({ where: { invoiceNo: r[3].toString() } });
      if (existing) { count++; continue; }
      const monthRaw = r[6];
      let month: string | null = typeof monthRaw === 'number' && monthRaw > 40000 ? excelSerialToDate(monthRaw).substring(0, 7) : monthRaw?.toString() || null;
      await prisma.finInvoice.create({
        data: {
          invoiceNo: r[3].toString(), trackingNo: r[1]?.toString() || null, poNo: r[2]?.toString() || null,
          client: r[4]?.toString() || null, area: r[5]?.toString() || null, month,
          invoiceDate: parseDate(r[7]) ? new Date(parseDate(r[7])!) : new Date(),
          eInvoiceDate: parseDate(r[8]) ? new Date(parseDate(r[8])!) : null,
          invoiceValue: num(r[9]), gstValue: num(r[10]), grandTotal: num(r[11]),
          dueDate: new Date(), siteId: 1, status: 'Pending',
        },
      });
      count++;
    } catch (e: any) { console.error(`  MI Row ${i} error: ${e.message.substring(0, 80)}`); }
  }
  console.log(`Invoices: ${count}`);

  // Credit Notes
  count = 0;
  const cnWs = wb2.Sheets['Master List CR Note'];
  const cnRows = xlsx.utils.sheet_to_json(cnWs, { header: 1, defval: '' }) as any[][];
  for (let i = 3; i < cnRows.length; i++) {
    const r = cnRows[i];
    if (!r[3]) continue;
    try {
      const againstInvoice = r[5]?.toString();
      let invoiceId = 1;
      if (againstInvoice) {
        const inv = await prisma.finInvoice.findFirst({ where: { invoiceNo: { contains: againstInvoice } } });
        if (inv) invoiceId = inv.id;
      }
      await prisma.finCreditNote.create({
        data: {
          creditNoteNo: r[3].toString(), trackingNo: r[1]?.toString() || null, poNo: r[2]?.toString() || null,
          client: r[4]?.toString() || null, creditNoteAgainstInvoiceNo: againstInvoice || null,
          area: r[6]?.toString() || null, monthWork: r[7]?.toString() || null,
          date: parseDate(r[8]) ? new Date(parseDate(r[8])!) : new Date(),
          invoiceValue: num(r[9]), gstValue: num(r[10]), totalInvoiceValue: num(r[11]), amount: num(r[12]),
          afterTdsBalance: num(r[13]), receivedAmount: num(r[14]),
          receivedDate: parseDate(r[15]) ? new Date(parseDate(r[15])!) : null,
          voucherNo: r[16]?.toString() || null, debitAmount: num(r[17]), holdAmount: num(r[18]),
          reason: r[24]?.toString() || null, remarks: r[25]?.toString() || null,
          paymentDueDate: parseDate(r[26]) ? new Date(parseDate(r[26])!) : null,
          invoiceId, siteId: 1, status: 'Issued',
        },
      });
      count++;
    } catch (e: any) { console.error(`  CN Row ${i} error: ${e.message.substring(0, 80)}`); }
  }
  console.log(`Credit Notes: ${count}`);

  // Follow-ups
  count = 0;
  const fuWb = xlsx.readFile('C:/work/erp/fnancialappdata/Client Follow Up Data.xlsx');
  const fuWs = fuWb.Sheets['Sheet1'];
  const fuRows = xlsx.utils.sheet_to_json(fuWs, { header: 1, defval: '' }) as any[][];
  for (let i = 1; i < fuRows.length; i++) {
    const r = fuRows[i];
    if (!r[1]) continue;
    try {
      const invoiceText = r[3]?.toString() || '';
      const firstInv = invoiceText.split(',')[0].trim();
      const inv = firstInv ? await prisma.finInvoice.findFirst({ where: { invoiceNo: { contains: firstInv } } }) : null;
      await prisma.finFollowUp.create({
        data: {
          clientName: r[1]?.toString() || null, balanceAmount: num(r[2]), invoiceNo: invoiceText || null,
          contactNo: r[4]?.toString() || null, contactPerson: r[5]?.toString() || null,
          matterDiscussed: r[6]?.toString() || null, callBackDate: parseDate(r[7]) ? new Date(parseDate(r[7])!) : null,
          remarks: r[8]?.toString() || null, followUpDate: new Date(), mode: 'Call', status: 'Pending',
          invoiceId: inv?.id || 1,
        },
      });
      count++;
    } catch (e: any) { console.error(`  FU Row ${i} error: ${e.message.substring(0, 80)}`); }
  }
  console.log(`Follow-ups: ${count}`);

  // Work Orders
  count = 0;
  let skipped = 0;
  const woWb = xlsx.readFile('C:/work/erp/fnancialappdata/Work order Format new (4) (1) (1) (5)bANK (1) SP.xlsx');
  const woWs = woWb.Sheets['Sheet1'];
  const woRows = xlsx.utils.sheet_to_json(woWs, { header: 1, defval: '' }) as any[][];
  for (let i = 1; i < woRows.length; i++) {
    const r = woRows[i];
    if (!r[1]) continue;
    try {
      const poNo = r[2]?.toString() || `WO-${i}`;
      const existing = await prisma.finPurchaseOrder.findFirst({ where: { poNo } });
      if (existing) { skipped++; continue; }
      await prisma.finPurchaseOrder.create({
        data: {
          poNo, vendorName: r[1].toString(), descriptionOfWork: r[3]?.toString() || null,
          orderInitiationDate: parseDate(r[4]) ? new Date(parseDate(r[4])!) : null,
          orderCompletionDate: parseDate(r[5]) ? new Date(parseDate(r[5])!) : null,
          orderBidPercent: r[6]?.toString() || null, bgAmount: num(r[7]), bgSource: r[8]?.toString() || null,
          totalAmount: num(r[9]), unexecutedWorkAmount: num(r[10]), amountBookedLastFY: num(r[11]),
          amountBookedCurrentFY: num(r[12]), amountToBeBookedByEndFY: num(r[13]),
          billRaisedAmount: num(r[14]), amountReceivedOutOfBill: num(r[15]), workDoneNotBilled: num(r[16]),
          delayExtensionLetter: r[17]?.toString() || null, reasonOfDelay: r[18]?.toString() || null,
          subcontractedTo: r[19]?.toString() || null,
          revisionNo: 1, vendorId: '', siteId: 1, date: new Date(), subtotal: num(r[9]), taxAmount: 0, status: 'Active',
        },
      });
      count++;
    } catch (e: any) { console.error(`  WO Row ${i} error: ${e.message.substring(0, 80)}`); }
  }
  console.log(`Purchase Orders: ${count} (${skipped} skipped)`);

  // Petty Cash from HO Expenses
  count = 0;
  try {
    const pcWb = xlsx.readFile('C:/work/erp/fnancialappdata/Ho Expenses Personal 24-25 (All Month).xlsx');
    let pcIdx = 0;
    for (const name of pcWb.SheetNames) {
      if (name.startsWith('Sheet')) continue;
      const ws = pcWb.Sheets[name];
      const rows = xlsx.utils.sheet_to_json(ws, { header: 1, defval: '' }) as any[][];
      for (let i = 2; i < rows.length; i++) {
        const r = rows[i];
        if (!r[1]) continue;
        const dt = parseDate(r[1]);
        if (!dt) continue;
        const debit = num(r[7]);
        const credit = num(r[8]);
        if (debit === 0 && credit === 0) continue;
        const type = debit > 0 ? 'Debit' : 'Credit';
        const amount = debit > 0 ? debit : credit;
        try {
          await prisma.finPettyCash.create({
            data: {
              voucherNo: `PC-HO-${++pcIdx}`,
              date: new Date(dt),
              description: r[6]?.toString() || r[5]?.toString() || 'HO expense',
              amount,
              type,
              category: r[2]?.toString() || 'Miscellaneous',
              authorizedBy: r[5]?.toString() || null,
              balance: 0,
            },
          });
          count++;
        } catch (e: any) { /* skip duplicates */ }
      }
    }
    console.log(`Petty Cash (HO): ${count}`);
  } catch (e: any) { console.error(`Petty Cash HO error: ${e.message}`); }

  // Petty Cash from EXP MAR 26 (site expenses cash book)
  count = 0;
  try {
    const expWb = xlsx.readFile('C:/work/erp/fnancialappdata/EXP MAR 26 (1).xlsx');
    const expWs = expWb.Sheets['EXP MAR 26'];
    const expRows = xlsx.utils.sheet_to_json(expWs, { header: 1, defval: '' }) as any[][];
    let pcIdx2 = 0;
    for (let i = 5; i < expRows.length; i++) {
      const r = expRows[i];
      if (!r[0] && !r[1]) continue;
      const dt = parseDate(r[0]);
      if (!dt && !r[1]) continue;
      const debit = num(r[3]);
      const credit = num(r[4]);
      if (debit === 0 && credit === 0 && !r[1]) continue;
      const type = debit > 0 ? 'Debit' : 'Credit';
      const amount = debit > 0 ? debit : credit;
      try {
        await prisma.finPettyCash.create({
          data: {
            voucherNo: `PC-SITE-${++pcIdx2}`,
            date: dt ? new Date(dt) : new Date(),
            description: r[1]?.toString() || 'Site expense',
            amount: amount || (debit || credit || 0),
            type: type || 'Debit',
            category: 'Site Expense',
            authorizedBy: r[2]?.toString() || null,
            balance: 0,
          },
        });
        count++;
      } catch (e: any) { /* skip duplicates */ }
    }
    console.log(`Petty Cash (Site EXP MAR 26): ${count}`);
  } catch (e: any) { console.error(`Petty Cash EXP error: ${e.message}`); }

  // Expense Claims from Site Expenses
  count = 0;
  try {
    const seWb = xlsx.readFile('C:/work/erp/fnancialappdata/Copy of Jan 2026 Site Expenses.xlsx');
    for (const sheetName of ['Final sheet', 'ABF', 'Advance', 'PROJECT EXPENSES']) {
      const ws = seWb.Sheets[sheetName];
      if (!ws) continue;
      const rows = xlsx.utils.sheet_to_json(ws, { header: 1, defval: '' }) as any[][];
      let claimIdx = 0;
      for (let i = 2; i < rows.length; i++) {
        const r = rows[i];
        if (!r[0] && !r[3]) continue;
        const dt = parseDate(r[0]);
        if (!dt && num(r[3]) === 0) continue;
        try {
          await prisma.finExpenseClaim.create({
            data: {
              claimNo: `CLM-SE-${sheetName.substring(0,3)}-${++claimIdx}`,
              siteId: 1,
              submittedBy: r[1]?.toString() || 'Site',
              date: dt ? new Date(dt) : new Date(),
              totalAmount: num(r[3]),
              status: 'Submitted',
              remarks: r[2]?.toString() || null,
            },
          });
          count++;
        } catch (e: any) { /* skip */ }
      }
    }
    console.log(`Expense Claims (Site): ${count}`);
  } catch (e: any) { console.error(`Expense Claims error: ${e.message}`); }
}

async function main() {
  console.log('=== Excel Data Import ===');
  console.log(`Tenant DB: erp_finance_dev`);
  console.log(`Default DB: erp`);

  await runImport(prisma, 'Tenant DB (erp_finance_dev)');
  await runImport(prismaDefault, 'Default DB (erp)');

  console.log('\n=== Import Complete ===');
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
    await prismaDefault.$disconnect();
  });
