/**
 * Create a Site Incharge (Site Manager) login for each of TSPL, GAP, LIPL and
 * WORKSHOP — the four site petty-cash accounts created by seed-site-cash-users.ts —
 * and for SITE-001, 002, 003 and 005, which had no Site Manager, so HO could not
 * allocate cash to them. Those four carry placeholder names until the real
 * managers are known. (SITE-004's login comes from seed-role-users.ts.)
 *
 * Unlike those (CUSTODIAN: raise/edit vouchers only), these get the SITE_MGR
 * finance role at their own site, which grants:
 *   - accept/reject HO fund allocations to that site (src/lib/cash-transfer.ts
 *     decidersFor/siteManagersBySite looks for an active SITE_MGR at the site)
 *   - create/view/edit/delete petty cash entries at that site (PettyCash:EDIT
 *     also gates delete in src/app/api/fin/site-petty-cash/route.ts)
 *   - the new "My Site Team" self-service screen (src/app/api/site-team/route.ts):
 *     their site's employees, this month's attendance, upcoming holidays.
 *
 * Email convention: site.incharge<sitecode>@voltcore.in (lowercase, letters and digits only),
 * matching the existing SITE_INCHARGE_SITE004_USER_* naming.
 *
 * It also makes sure the SITE_MGR role holds the petty cash permissions this needs
 * (on some databases it did not, and managers could not accept cash). Missing ones
 * are added; none are removed.
 *
 * Passwords: generated once per login and appended to .env (git-ignored) as
 * SITE_INCHARGE_<SITE>_USER_EMAIL/PASSWORD. Re-runs reuse those.
 *
 * Re-runnable; upserts everything by natural key.
 *
 *   npx tsx scripts/seed-site-incharge-mgrs.ts                      # every site below
 *   npx tsx scripts/seed-site-incharge-mgrs.ts SITE-001 SITE-002    # only these sites
 */
import { readFileSync, appendFileSync } from 'fs'
import { join } from 'path'
import { randomBytes } from 'crypto'
import { PrismaClient } from '@prisma/client'
import { PrismaClient as SuperadminClient } from '../node_modules/@prisma/superadmin-client'
import bcrypt from 'bcryptjs'

const ENV_PATH = join(process.cwd(), '.env')
function loadEnv() {
  try {
    for (const line of readFileSync(ENV_PATH, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/)
      if (!m || process.env[m[1]]) continue
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '').trim()
    }
  } catch {}
}
loadEnv()

const TENANT_SLUG = 'voltcore'
const ORG_ROLE_NAME = 'Site Incharge (Operations)' // same role as site.incharge@ (SITE-004); shared, site comes from FinUserRole
const MODULE_ACCESS = [
  'inventory', 'fin-petty-cash-site', 'site-team',
  'procurement-material-tracking', 'procurement-po-register',
  'self-service',
].join(',')

const SITES: Array<{ siteCode: string; envKey: string; firstName: string; lastName: string; phone?: string; gender?: string; empCode: string }> = [
  { siteCode: 'TSPL', envKey: 'SITE_INCHARGE_TSPL_USER', firstName: 'Ramesh', lastName: 'Patel', phone: '9000000201', gender: 'Male', empCode: 'SIM-TSPL' },
  { siteCode: 'GAP', envKey: 'SITE_INCHARGE_GAP_USER', firstName: 'Vikram', lastName: 'Singh', phone: '9000000202', gender: 'Male', empCode: 'SIM-GAP' },
  { siteCode: 'LIPL', envKey: 'SITE_INCHARGE_LIPL_USER', firstName: 'Anil', lastName: 'Mehta', phone: '9000000203', gender: 'Male', empCode: 'SIM-LIPL' },
  { siteCode: 'WORKSHOP', envKey: 'SITE_INCHARGE_WORKSHOP_USER', firstName: 'Sanjay', lastName: 'Rao', phone: '9000000204', gender: 'Male', empCode: 'SIM-WORKSHOP' },
  { siteCode: 'SITE-001', envKey: 'SITE_INCHARGE_SITE001_USER', firstName: 'Site Incharge', lastName: 'SITE-001', empCode: 'SIM-SITE001' },
  { siteCode: 'SITE-002', envKey: 'SITE_INCHARGE_SITE002_USER', firstName: 'Site Incharge', lastName: 'SITE-002', empCode: 'SIM-SITE002' },
  { siteCode: 'SITE-003', envKey: 'SITE_INCHARGE_SITE003_USER', firstName: 'Site Incharge', lastName: 'SITE-003', empCode: 'SIM-SITE003' },
  { siteCode: 'SITE-005', envKey: 'SITE_INCHARGE_SITE005_USER', firstName: 'Site Incharge', lastName: 'SITE-005', empCode: 'SIM-SITE005' },
]
const ONLY = process.argv.slice(2)
const unknown = ONLY.filter((c) => !SITES.some((s) => s.siteCode === c))
if (unknown.length) throw new Error(`Not in this script's site list: ${unknown.join(', ')}`)
const SELECTED = ONLY.length ? SITES.filter((s) => ONLY.includes(s.siteCode)) : SITES

const SITE_MGR_PERMISSIONS = ['PETTYCASH_VIEW', 'PETTYCASH_CREATE', 'PETTYCASH_EDIT'] // accepting HO cash needs CREATE

const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } })
const sadb = new SuperadminClient({ datasources: { db: { url: process.env.SUPERADMIN_DATABASE_URL! } } })

function newPassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  const bytes = randomBytes(12)
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('') + '@7'
}

async function main() {
  const tenant = await sadb.tenant.findUnique({ where: { slug: TENANT_SLUG } })
  if (!tenant) throw new Error(`Tenant "${TENANT_SLUG}" not found.`)
  if (tenant.dbUrl !== process.env.DATABASE_URL) {
    throw new Error(`Tenant "${TENANT_SLUG}" points at a different DB than DATABASE_URL — refusing to seed a mismatched pair.`)
  }

  const siteMgrRole = await db.finRole.findUnique({ where: { code: 'SITE_MGR' } })
  if (!siteMgrRole) throw new Error('FinRole SITE_MGR missing — run scripts/seed-fin-rbac.ts first.')

  const permissions = await db.finPermission.findMany({ where: { code: { in: SITE_MGR_PERMISSIONS } }, select: { id: true } })
  if (permissions.length !== SITE_MGR_PERMISSIONS.length) throw new Error('Petty cash permissions missing — run scripts/seed-fin-rbac.ts first.')
  const granted = await db.finRolePermission.createMany({ data: permissions.map((p) => ({ roleId: siteMgrRole.id, permissionId: p.id })), skipDuplicates: true })
  if (granted.count) console.log(`Added ${granted.count} missing petty cash permission(s) to the Site Manager role`)

  const orgRole = await sadb.orgRole.upsert({
    where: { tenantId_name: { tenantId: tenant.id, name: ORG_ROLE_NAME } },
    update: { moduleAccess: MODULE_ACCESS, isActive: true },
    create: { tenantId: tenant.id, name: ORG_ROLE_NAME, level: 35, maxUsers: 0, moduleAccess: MODULE_ACCESS, color: '#00e676', isActive: true },
  })

  const dept = await db.department.upsert({ where: { name: 'Project Execution' }, update: {}, create: { name: 'Project Execution', code: 'PROJ' } })
  const desig = await db.designation.upsert({ where: { name: 'Site Incharge' }, update: {}, create: { name: 'Site Incharge' } })

  const results: Array<{ site: string; email: string; password: string; fresh: boolean }> = []

  for (const s of SELECTED) {
    const finSite = await db.finSite.findUnique({ where: { siteCode: s.siteCode } })
    if (!finSite) throw new Error(`FinSite ${s.siteCode} not found — run scripts/seed-site-cash-users.ts first.`)

    const email = `site.incharge${s.siteCode.toLowerCase().replace(/[^a-z0-9]/g, '')}@voltcore.in`
    const existingEmp = await db.employee.findUnique({ where: { employeeCode: s.empCode }, select: { id: true, email: true } })
    if (existingEmp && existingEmp.email && existingEmp.email !== email) {
      throw new Error(`Employee ${s.empCode} already belongs to ${existingEmp.email} — pick another code.`)
    }

    const branch = await db.branch.upsert({ where: { name: finSite.name }, update: {}, create: { name: finSite.name, address: `Site Code: ${finSite.siteCode}` } })
    const hr = {
      firstName: s.firstName, lastName: s.lastName, email, phone: s.phone ?? null, gender: s.gender ?? null,
      departmentId: dept.id, designationId: desig.id, branchId: branch.id,
      employmentStatus: 'Active', employmentType: 'Fixed', isActive: true, isDeleted: false, updatedAt: new Date(),
    }
    const employee = await db.employee.upsert({
      where: { employeeCode: s.empCode },
      update: hr,
      create: { employeeCode: s.empCode, dateOfJoining: new Date(), ...hr },
    })

    const envEmail = `${s.envKey}_EMAIL`, envPass = `${s.envKey}_PASSWORD`
    const fresh = !process.env[envPass]
    const password = process.env[envPass] || newPassword()
    const fullName = `${s.firstName} ${s.lastName}`
    await sadb.tenantUser.upsert({
      where: { tenantId_email: { tenantId: tenant.id, email } },
      update: { name: fullName, password: await bcrypt.hash(password, 10), allowedModules: MODULE_ACCESS, orgRoleId: orgRole.id, employeeId: employee.id, isActive: true, onboardingStatus: 'approved' },
      create: { tenantId: tenant.id, email, name: fullName, password: await bcrypt.hash(password, 10), phone: s.phone, allowedModules: MODULE_ACCESS, orgRoleId: orgRole.id, employeeId: employee.id, isActive: true, onboardingStatus: 'approved', createdBySuperadmin: false },
    })
    if (fresh) {
      appendFileSync(ENV_PATH, `\n# Site Incharge login for ${s.siteCode} (scripts/seed-site-incharge-mgrs.ts)\n${envEmail}=${email}\n${envPass}=${password}\n`)
      process.env[envPass] = password
    }

    const assignment = await db.finUserRole.findFirst({ where: { userEmail: email, roleId: siteMgrRole.id, siteCode: s.siteCode } })
    if (assignment) await db.finUserRole.update({ where: { id: assignment.id }, data: { userName: fullName, isActive: true } })
    else await db.finUserRole.create({ data: { userEmail: email, userName: fullName, roleId: siteMgrRole.id, siteCode: s.siteCode, isActive: true } })

    results.push({ site: s.siteCode, email, password, fresh })
  }

  console.log('\n✅ Site Incharge (Site Manager) logins ready:\n')
  for (const r of results) {
    console.log(`  ${r.site.padEnd(10)} ${r.email}   password ${r.fresh ? 'new, saved to .env' : 'unchanged (from .env)'}`)
  }
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1 })
  .finally(async () => { await db.$disconnect(); await sadb.$disconnect() })
