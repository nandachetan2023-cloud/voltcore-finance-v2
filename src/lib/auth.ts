import { superadminDb } from '@/lib/superadmin-db'
import bcrypt from 'bcryptjs'
import { intersectAccess } from '@/lib/module-access'

export type UserRole = 'superadmin' | 'admin' | 'demo'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: UserRole
  tenantId: string
  tenantSlug: string
  tenantName: string
  dbUrl: string
  allowedModules: string
  orgRoleName?: string   // the assigned OrgRole name e.g. "HR Manager"
  phone?: string
  employeeId?: number
  employeeCode?: string  // the employee's code e.g. "EMP001"
  onboardingStatus?: string // none | pending | submitted | approved
}

/**
 * A tenant user's role and the modules they may use. The signed-in user's access
 * is worked out here both at login and on every request (src/lib/session-user.ts).
 */
export async function resolveAccess(user: {
  allowedModules: string; orgRoleId: string | null; createdBySuperadmin: boolean; tenant: unknown
}): Promise<{ modules: string; orgRoleName?: string; role: UserRole }> {
  // An assigned OrgRole is authoritative; otherwise the user's own field applies.
  let modules = user.allowedModules
  let orgRoleName: string | undefined
  if (user.orgRoleId) {
    const orgRole = await superadminDb.orgRole.findUnique({
      where: { id: user.orgRoleId },
      select: { moduleAccess: true, name: true },
    })
    if (orgRole) {
      modules = orgRole.moduleAccess
      orgRoleName = orgRole.name
    }
  }
  // The tenant-wide cap set by the superadmin is an absolute ceiling, even for
  // full admins: effective = intersection(role access, tenant cap).
  modules = intersectAccess(modules, (user.tenant as { enabledModules?: string }).enabledModules || 'all')
  // Full access, or a user the superadmin created = admin; anyone else is restricted ("demo").
  return { modules, orgRoleName, role: modules === 'all' || user.createdBySuperadmin ? 'admin' : 'demo' }
}

// ── Authenticate against superadmin DB ──────────────────────────
export async function authenticateUser(email: string, password: string): Promise<{
  user: AuthUser | null
  passwordHash?: string // for the session token; never sent to the browser
  error?: string
}> {
  // 1. Check if it's the superadmin login
  try {
    const sa = await superadminDb.superAdminUser.findUnique({
      where: { email },
    })
    if (sa && sa.isActive) {
      const valid = await bcrypt.compare(password, sa.password)
      if (valid) {
        return {
          user: {
            id: sa.id,
            name: sa.name,
            email: sa.email,
            role: 'superadmin',
            tenantId: '',
            tenantSlug: 'superadmin',
            tenantName: 'Super Admin',
            dbUrl: '',
            allowedModules: 'all',
          },
          passwordHash: sa.password,
        }
      }
    }
  } catch (e) {
    console.error('SuperAdmin auth error:', e)
  }

  // 2. Check tenant users - select only needed fields to avoid onboardingStatus column missing in stale DB
  try {
    const tenantUser = await superadminDb.tenantUser.findFirst({
      where: { email, isActive: true },
      select: {
        id: true,
        tenantId: true,
        name: true,
        email: true,
        password: true,
        phone: true,
        allowedModules: true,
        orgRoleId: true,
        employeeId: true,
        createdBySuperadmin: true,
        isActive: true,
        tenant: true,
      },
    })

    if (tenantUser && tenantUser.tenant.status === 'active') {
      const valid = await bcrypt.compare(password, tenantUser.password)
      if (valid) {
        // Update last active
        await superadminDb.tenantUser.update({
          where: { id: tenantUser.id },
          data: { lastActiveAt: new Date() },
        })

        const { modules, orgRoleName, role } = await resolveAccess(tenantUser)

        // Fetch employee code if linked
        let employeeCode: string | undefined
        if (tenantUser.employeeId && tenantUser.tenant.dbUrl) {
          try {
            const { getClientForUrl } = await import('@/lib/db')
            const tenantDb = getClientForUrl(tenantUser.tenant.dbUrl)
            const emp = await tenantDb.employee.findUnique({
              where: { id: tenantUser.employeeId },
              select: { employeeCode: true },
            }).catch(() => null)
            if (emp) employeeCode = emp.employeeCode
          } catch {}
        }

        return {
          user: {
            id: tenantUser.id,
            name: tenantUser.name,
            email: tenantUser.email,
            role,
            tenantId: tenantUser.tenantId,
            tenantSlug: tenantUser.tenant.slug,
            tenantName: tenantUser.tenant.name,
            dbUrl: tenantUser.tenant.dbUrl,
            allowedModules: modules,
            orgRoleName,
            phone: tenantUser.phone || undefined,
            employeeId: tenantUser.employeeId || undefined,
            employeeCode,
            onboardingStatus: (tenantUser as any).onboardingStatus || 'none',
          },
          passwordHash: tenantUser.password,
        }
      }
    }
  } catch (e) {
    console.error('Tenant auth error:', e)
  }

  return { user: null, error: 'Invalid credentials' }
}

// ── Create a new tenant user ─────────────────────────────────────
export async function createTenantUser(data: {
  tenantId: string
  name: string
  email: string
  password: string
  phone?: string
  allowedModules?: string
}) {
  const hash = await bcrypt.hash(data.password, 12)
  return superadminDb.tenantUser.create({
    data: {
      tenantId: data.tenantId,
      name: data.name,
      email: data.email,
      password: hash,
      phone: data.phone || '',
      allowedModules: data.allowedModules || 'all',
    },
  })
}
