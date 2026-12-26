import type { NextRequest } from 'next/server'
import { superadminDb } from '@/lib/superadmin-db'
import { SESSION_COOKIE, passwordMark, readToken } from '@/lib/session'
import { type UserRole, resolveAccess } from '@/lib/auth'

export interface SessionUser {
  email: string; role: UserRole; tenantId: string; dbUrl: string; allowedModules: string; employeeId: number | null
}

/**
 * The signed-in tenant user, read fresh on every request: disabling a login,
 * changing its role or resetting its password takes effect at once.
 */
export async function getSessionUser(request: NextRequest): Promise<SessionUser | null> {
  const token = readToken('tenant', request.cookies.get(SESSION_COOKIE)?.value)
  if (!token) return null
  const user = await superadminDb.tenantUser.findUnique({
    where: { id: token.id },
    select: {
      email: true, password: true, isActive: true, tenantId: true, allowedModules: true, orgRoleId: true,
      employeeId: true, createdBySuperadmin: true, tenant: true,
    },
  })
  if (!user || !user.isActive || user.tenant.status !== 'active' || passwordMark(user.password) !== token.pw) return null
  const { role, modules } = await resolveAccess(user)
  return { email: user.email, role, tenantId: user.tenantId, dbUrl: user.tenant.dbUrl, allowedModules: modules, employeeId: user.employeeId }
}
