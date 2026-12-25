/**
 * Sample site petty cash entries, including Room Rent with its room details, for
 * showing the screens on a database that is not a *mockdemo one.
 *
 * Fills only site cash books with fewer than 20 entries, so books already in use
 * (and the HO book) are never touched. Every entry it adds has a voucher number
 * starting SAMPLE- and can be removed again with --remove.
 *
 * Sample entries count towards balances and reports while they are there: do not
 * use this on a database that holds a company's real records. The database name
 * must be typed out in --db, so it cannot run on the wrong one by accident.
 *
 *   DATABASE_URL=<...>/finance npx tsx scripts/seed-sample-site-cash.ts --db=finance            # show what would change
 *   DATABASE_URL=<...>/finance npx tsx scripts/seed-sample-site-cash.ts --db=finance --apply
 *   DATABASE_URL=<...>/finance npx tsx scripts/seed-sample-site-cash.ts --db=finance --remove --apply
 */
import { PrismaClient } from '@prisma/client'
import { headId } from '../src/lib/cash-book'
import { RECEIPT_HEAD, RECEIVED, ROOM_RENT_HEAD, SPENT } from '../src/lib/site-petty-cash'

const db = new PrismaClient()
const APPLY = process.argv.includes('--apply')
const REMOVE = process.argv.includes('--remove')
const DB_NAME = process.argv.find(a => a.startsWith('--db='))?.slice(5)
const PREFIX = 'SAMPLE-'
const CREATED_BY = 'sample-data'
const IN_USE = 20

// [days ago, head, amount, mode, paid to / purpose]
const ENTRIES: [number, string, number, string, string][] = [
  [60, RECEIPT_HEAD, 60000, 'NEFT', 'Received from Head Office'],
  [58, ROOM_RENT_HEAD, 6500, 'UPI', 'Rakesh Kumar'],
  [55, 'Food & Snacks', 1850, 'Cash', 'Team meals'],
  [50, 'Travel Expenses', 2400, 'Cash', 'Auto and bus fare to site'],
  [44, 'Diesel', 3200, 'Cash', 'Diesel for generator'],
  [38, 'Stationery Expenses', 640, 'Cash', 'Registers and pens'],
  [30, RECEIPT_HEAD, 40000, 'NEFT', 'Received from Head Office'],
  [28, ROOM_RENT_HEAD, 6500, 'UPI', 'Rakesh Kumar'],
  [27, ROOM_RENT_HEAD, 4800, 'Cash', 'Santosh Yadav'],
  [20, 'Repair & Maintenance', 2750, 'Cash', 'Drill machine repair'],
  [12, 'Medical Expenses', 980, 'Cash', 'First aid supplies'],
  [5, 'Electricity Bill', 1760, 'UPI', 'Site office electricity'],
]
const daysAgo = (n: number) => { const d = new Date(); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() - n); return d }

/** Made-up room details; the same person keeps the same room. IFSC codes start with DEMO. */
function roomDetails(person: string, amount: number, date: Date, siteNo: number, paidBy: string) {
  const first = person === 'Rakesh Kumar'
  const owner = first ? 'Harish Agarwal' : 'Sunita Devi'
  return {
    roomNo: first ? 'A-101' : 'B-204', area: first ? '180' : '140', personName: person, totalPerson: first ? 4 : 2,
    actualRent: first ? amount : amount + 500, totalRent: first ? amount : amount + 500, companyPaid: amount,
    roomOwnerName: owner, paymentGivenPersonName: owner,
    ifscCode: first ? 'DEMO0001001' : 'DEMO0001002', accountNo: `0000${first ? 11 : 22}${String(siteNo).padStart(6, '0')}`,
    mobileNo: first ? '9000000301' : '9000000302', paidBy, roomBookingDate: new Date(date.getTime() - 5 * 86400000),
  }
}

async function main() {
  const [{ name }] = await db.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`
  if (DB_NAME !== name) throw new Error(`Connected to "${name}" but --db says "${DB_NAME ?? '(missing)'}" — nothing was changed`)
  const mine = { voucherNo: { startsWith: PREFIX }, createdBy: CREATED_BY }

  if (REMOVE) {
    const n = APPLY ? (await db.finCashEntry.deleteMany({ where: mine })).count : await db.finCashEntry.count({ where: mine })
    console.log(`${name}: ${n} sample entries ${APPLY ? 'removed' : 'would be removed (dry run, add --apply)'}`)
    return
  }

  const books = await db.finCashBook.findMany({
    where: { kind: 'SITE', status: 'Active' }, orderBy: { code: 'asc' },
    select: { id: true, code: true, siteId: true, site: { select: { siteCode: true } }, _count: { select: { entries: true } } },
  })
  const managers = await db.finUserRole.findMany({ where: { isActive: true, siteCode: { not: null }, role: { code: 'SITE_MGR' } }, select: { siteCode: true, userName: true }, orderBy: { id: 'asc' } })
  let total = 0
  for (const book of books) {
    const loaded = await db.finCashEntry.count({ where: { ...mine, bookId: book.id } })
    if (loaded || book._count.entries >= IN_USE) { console.log(`skip ${book.code.padEnd(10)} ${loaded ? 'sample entries already loaded' : `${book._count.entries} entries, in use`}`); continue }
    const job = book.siteId ? await db.finJob.findFirst({ where: { siteId: book.siteId }, orderBy: { id: 'asc' }, select: { id: true } }) : null
    const paidBy = managers.find(m => m.siteCode === book.site?.siteCode)?.userName || 'Site Manager'
    if (APPLY) await db.$transaction(async tx => {
      for (const [i, [ago, head, amount, paymentMode, description]] of ENTRIES.entries()) {
        const received = head === RECEIPT_HEAD
        const date = daysAgo(ago)
        await tx.finCashEntry.create({ data: {
          voucherNo: `${PREFIX}${book.code}-${String(i + 1).padStart(4, '0')}`, bookId: book.id, date, amount, paymentMode, description,
          type: received ? RECEIVED : SPENT, headId: await headId(tx, 'SITE', head, received), jobId: job?.id ?? null,
          remarks: 'Sample data', createdBy: CREATED_BY,
          ...(head === ROOM_RENT_HEAD ? { houseRent: { create: roomDetails(description, amount, date, book.siteId ?? book.id, paidBy) } } : {}),
        } })
      }
    }, { timeout: 30000 })
    total += ENTRIES.length
    console.log(`add  ${book.code.padEnd(10)} ${ENTRIES.length} entries`)
  }
  console.log(`${name}: ${total} sample entries ${APPLY ? 'added' : 'would be added (dry run, add --apply)'}`)
}

main().catch(e => { console.error(e.message); process.exitCode = 1 }).finally(() => db.$disconnect())
