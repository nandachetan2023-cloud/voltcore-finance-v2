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
 * POST /api/superadmin/auth — it holds a SuperAdminUser id, which is verified
 * against the superadmin DB on every request (so deactivating an account takes
 * effect immediately). The `erp_user_role` cookie is deliberately NOT trusted
 * here: it is a plain value an HTTP client can set for itself, httpOnly only
 * stops page scripts from reading it, so it proves nothing about the caller.
 */
import { NextRequest, NextResponse } from 'next/server'
import { superadminDb } from '@/lib/superadmin-db'

export const SUPERADMIN_COOKIE = 'erp_superadmin_auth'

export interface Superadmin {
  id: string
  email: string
  name: string
}

/** The signed-in superadmin, or null. */
export async function getSuperadmin(request: NextRequest): Promise<Superadmin | null> {
  const id = request.cookies.get(SUPERADMIN_COOKIE)?.value?.trim()
  if (!id) return null
  try {
    const sa = await superadminDb.superAdminUser.findUnique({
      where: { id },
      select: { id: true, email: true, name: true, isActive: true },
    })
    if (!sa || !sa.isActive) return null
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
