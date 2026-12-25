/**
 * Demo room details (HouseRentEntry) for the Room Rent entries in the site cash
 * books of a *mockdemo database, so the Room Rent form shows data on Edit.
 *
 * Only entries without details are filled; details someone entered are kept, and
 * the cash entries themselves (amount, date, voucher) are never changed. Company
 * paid is always the entry's amount. IFSC codes (DEMO0...), account numbers and
 * mobile numbers are made up.
 *
 *   DATABASE_URL=<...>/erp_mockdemo npx tsx scripts/seed-demo-room-rent.ts           # show what would change
 *   DATABASE_URL=<...>/erp_mockdemo npx tsx scripts/seed-demo-room-rent.ts --apply   # save
 *
 * Run it after scripts/seed-demo-data.ts, which creates the entries.
 */
import { PrismaClient } from '@prisma/client'
import { ROOM_RENT_HEAD } from '../src/lib/site-petty-cash'

const db = new PrismaClient()
const APPLY = process.argv.includes('--apply')
const OCCUPANTS = ['Rakesh Kumar', 'Santosh Yadav', 'Mohan Lal', 'Dinesh Sahu', 'Imran Ansari', 'Pradeep Nayak', 'Bikash Das', 'Sunil Mahto']
const OWNERS = ['Harish Agarwal', 'Sunita Devi', 'Prakash Mishra', 'Kailash Gupta', 'Meena Patra', 'Ravindra Singh']
const DAY = 24 * 60 * 60 * 1000
const pick = <T,>(list: T[], n: number) => list[n % list.length]

async function main() {
  const [{ name }] = await db.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`
  if (!String(name).endsWith('mockdemo')) throw new Error(`Refusing to seed "${name}": this script only runs on a *mockdemo database`)

  const entries = await db.finCashEntry.findMany({
    where: { book: { kind: 'SITE' }, head: { name: ROOM_RENT_HEAD }, houseRent: null },
    select: { id: true, voucherNo: true, date: true, amount: true, description: true, book: { select: { code: true } } },
    orderBy: [{ bookId: 'asc' }, { date: 'asc' }, { id: 'asc' }],
  })
  const managers = await db.finUserRole.findMany({
    where: { isActive: true, siteCode: { not: null }, role: { code: 'SITE_MGR' } },
    select: { siteCode: true, userName: true }, orderBy: { id: 'asc' },
  })

  const rows = entries.map((e, i) => {
    const owner = pick(OWNERS, i)
    // Every third room costs more than the company pays; the occupants cover the rest.
    const rent = e.amount + (i % 3 === 2 ? 500 : 0)
    return {
      cashEntryId: e.id,
      roomNo: `${pick(['A', 'B', 'C'], i)}-${101 + (i % 8)}`,
      area: String(120 + (i % 6) * 20),
      // A real entry names the person in its description; generated ones say "demo voucher".
      personName: /demo voucher/i.test(e.description) ? pick(OCCUPANTS, i) : e.description,
      totalPerson: 2 + (i % 4),
      actualRent: rent,
      totalRent: rent,
      companyPaid: e.amount,
      roomOwnerName: owner,
      paymentGivenPersonName: owner,
      ifscCode: `DEMO0${String(1001 + (i % 6)).padStart(6, '0')}`,
      accountNo: `0000${String(12000000 + e.id)}`,
      mobileNo: `9000000${String(300 + i).padStart(3, '0')}`,
      paidBy: managers.find(m => m.siteCode === e.book.code)?.userName || 'Site Manager',
      roomBookingDate: new Date(e.date.getTime() - (5 + (i % 10)) * DAY),
    }
  })
  rows.forEach((r, i) => console.log(`${entries[i].voucherNo.padEnd(20)} ${r.roomNo}  ${r.personName.padEnd(14)} rent ${r.totalRent}  company ${r.companyPaid}  paid by ${r.paidBy}`))
  if (APPLY) await db.houseRentEntry.createMany({ data: rows })
  console.log(`\n${name}: ${rows.length} entries ${APPLY ? 'filled' : 'would be filled (dry run, add --apply to save)'}`)
}

main().catch(e => { console.error(e); process.exitCode = 1 }).finally(() => db.$disconnect())
