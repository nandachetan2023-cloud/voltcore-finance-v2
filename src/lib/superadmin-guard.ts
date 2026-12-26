/**
 * Auth guard for the /api/superadmin/* routes.
 *
 * These routes administer the whole platform — every tenant, every tenant user
 * and their password hashes, the tenant connection strings — so they must never
 * answer an unauthenticated caller. Until this guard existed they all did:
 * `GET /api/superadmin/users` returned every user on the deployment and
 * `PUT` re-hashed any password, with no check at all.
 *
 * The identity comes from the `erp_superadmin_auth` cookie set by
 * POST /api/superadmin/auth — a signed token (src/lib/session.ts) naming a
 * SuperAdminUser, which is checked against the superadmin DB on every request, so
 * deactivating the account or changing its password takes effect immediately.
 */
import { NextRequest, NextResponse } from 'next/server'
import { superadminDb } from '@/lib/superadmin-db'
import { SUPERADMIN_COOKIE, passwordMark, readToken } from '@/lib/session'

export interface Superadmin {
  id: string
  email: string
  name: string
}

/** The signed-in superadmin, or null. */
export async function getSuperadmin(request: NextRequest): Promise<Superadmin | null> {
  const token = readToken('superadmin', request.cookies.get(SUPERADMIN_COOKIE)?.value)
  if (!token) return null
  try {
    const sa = await superadminDb.superAdminUser.findUnique({
      where: { id: token.id },
      select: { id: true, email: true, name: true, isActive: true, password: true },
    })
    if (!sa || !sa.isActive || passwordMark(sa.password) !== token.pw) return null
    return { id: sa.id, email: sa.email, name: sa.name }
  } catch (e) {
    console.error('Superadmin guard lookup failed:', e)
    return null
  }
}

/**
 * Guard for a superadmin route handler. Returns a 401 response to return as-is
 * when the caller is not a signed-in superadmin, or null when the request may
 * proceed:
 *
 *   const denied = await requireSuperadmin(request)
 *   if (denied) return denied
 */
export async function requireSuperadmin(request: NextRequest): Promise<NextResponse | null> {
  const sa = await getSuperadmin(request)
  if (sa) return null
  return NextResponse.json(
    { success: false, error: 'Superadmin sign-in required' },
    { status: 401 },
  )
}
