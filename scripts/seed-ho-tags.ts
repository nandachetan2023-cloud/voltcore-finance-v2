/**
 * The HO petty cash "Site" and "Category" masters from the client's letter.
 *
 * Both dropdowns on the HO Petty Cash form read Master Setup › Sites: an entry
 * stores categorySiteId and locationSiteId, which both point at FinSite, and the
 * form matches by name. So the two lists below are one master, and a name that
 * is missing cannot be picked at all.
 *
 * The account types are NOT here: HO_ACCOUNT_TYPES (src/lib/ho-petty-cash.ts)
 * already carries all 27 from the letter, and headId() creates each FinCashHead
 * row the first time an entry uses it.
 *
 * Idempotent and dry-run by default: it only ever adds a missing name, and
 * reports anything whose name differs. Add --apply to save.
 */
import { PrismaClient } from '@prisma/client'

const APPLY = process.argv.includes('--apply')
const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } })

/** Letter: "Create sites". */
const SITES = ['BALCO', 'FRP', 'GAP', 'ABF', 'WORKSHOP', 'OFFICE', 'HILTI', 'ATMASTCO', 'GUEST HOUSE', 'VR MOVERS']

/** Letter: "Categories". Overlaps the sites above; the union is what must exist. */
const CATEGORIES = ['BALCO', 'ADITYA ALUMINIUM LAPANGA', 'HILTI', 'WORKSHOP', 'HO', 'VEDANTA', 'VR MOVERS', 'UNITED', 'MACON']

/** A name already in the master under a different site code, kept as it is. */
const ALREADY: Record<string, string> = { BALCO: 'SITE-004' }

const codeFor = (name: string) => ALREADY[name] ?? name.replace(/\s+/g, '-')

async function main() {
  if (!APPLY) console.log('Dry run — nothing is saved. Add --apply to make these changes.\n')

  const wanted = [...new Set([...SITES, ...CATEGORIES])]
  const existing = await db.finSite.findMany({ select: { id: true, siteCode: true, name: true } })
  const byName = new Map(existing.map((s) => [s.name.toLowerCase(), s]))

  let added = 0
  for (const name of wanted) {
    const found = byName.get(name.toLowerCase())
    if (found) {
      console.log(`· ${name.padEnd(26)} already in Master Setup as ${found.siteCode}`)
      continue
    }
    const code = codeFor(name)
    const taken = existing.find((s) => s.siteCode === code)
    if (taken) {
      console.warn(`⚠ ${name.padEnd(26)} site code ${code} is taken by "${taken.name}" — skipped, rename it by hand`)
      continue
    }
    added++
    console.log(`${APPLY ? '✓' : '·'} ${name.padEnd(26)} create as ${code}`)
    if (APPLY) await db.finSite.create({ data: { siteCode: code, name, status: 'Active' } })
  }

  console.log(`\n${added ? `${APPLY ? 'Added' : 'Would add'} ${added} name(s).` : 'Every name from the letter is already in Master Setup.'}`)
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => db.$disconnect())
