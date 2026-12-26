/**
 * The gate in front of every API route. It discards any identity the caller
 * claims (cookies and headers), checks the signed session, and forwards the
 * request with the identity looked up from the superadmin database. The routes
 * go on reading `erp_user_email` and the rest from request.cookies, and can
 * trust them because nothing but this file sets them.
 */
import { NextRequest, NextResponse } from 'next/server'
import { getSuperadmin } from '@/lib/superadmin-guard'
import { getSessionUser } from '@/lib/session-user'
import { IDENTITY_COOKIES, SessionConfigError, clearIdentityCookies, endSession, seal } from '@/lib/session'

export const config = { matcher: ['/api', '/api/:path*'] }

/** Need no login: signing in and out, resetting a password, and the login page's branding (empty without a session). */
const PUBLIC = new Set(['/api', '/api/auth/login', '/api/auth/logout', '/api/auth/forgot-password', '/api/auth/reset-password', '/api/tenant/branding'])
/** Check their own credentials: the cron key, and the superadmin session. */
const SELF_GUARDED = ['/api/cron/', '/api/superadmin/']
/** Also open to a scheduler that sends the cron key, as /api/cron/* is. */
const CRON_ALLOWED = new Set(['/api/sync/scheduler', '/api/biometric/sync'])

const IDENTITY_HEADERS = ['x-actor-email', 'x-user-role']

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname.replace(/\/+$/, '')
  try {
    const identity = await identify(request)
    const open = PUBLIC.has(path) || SELF_GUARDED.some((p) => path.startsWith(p)) || (CRON_ALLOWED.has(path) && hasCronKey(request))
    if (!identity && !open) {
      const denied = NextResponse.json({ success: false, error: 'Please sign in again' }, { status: 401, headers: { 'x-session-ended': '1' } })
      endSession(denied)
      return denied
    }

    const headers = new Headers(request.headers)
    for (const name of IDENTITY_HEADERS) headers.delete(name)
    const cookies = new Map(request.cookies.getAll().map((c) => [c.name, c.value]))
    for (const name of IDENTITY_COOKIES) cookies.delete(name)
    if (identity) {
      headers.set('x-actor-email', identity.erp_user_email)
      for (const [name, value] of Object.entries(identity)) if (value) cookies.set(name, value)
    }
    headers.set('cookie', [...cookies].map(([name, value]) => `${name}=${encodeURIComponent(value)}`).join('; '))

    const response = NextResponse.next({ request: { headers } })
    if (request.cookies.has('erp_tenant_db')) clearIdentityCookies(response)
    return response
  } catch (error) {
    console.error('Session check failed:', error)
    const message = error instanceof SessionConfigError ? 'The server is not set up for sign-in: SESSION_SECRET is missing' : 'Could not check your sign-in. Please try again'
    return NextResponse.json({ success: false, error: message }, { status: 503 })
  }
}

function hasCronKey(request: NextRequest) {
  const key = process.env.CRON_SECRET
  return !!key && request.headers.get('x-cron-key') === key
}

/** The identity cookies for this caller, or null when nobody is signed in. */
async function identify(request: NextRequest): Promise<Record<string, string> & { erp_user_email: string } | null> {
  const user = await getSessionUser(request)
  if (user) {
    return {
      erp_user_email: user.email,
      erp_user_role: user.role,
      erp_tenant_id: user.tenantId,
      erp_tenant_db: user.dbUrl ? seal(user.dbUrl) : '',
      erp_allowed_modules: user.allowedModules,
      erp_employee_id: user.employeeId ? String(user.employeeId) : '',
    }
  }
  // The superadmin dashboard also calls a few ordinary routes (the punch machine test).
  const superadmin = await getSuperadmin(request)
  return superadmin ? { erp_user_email: superadmin.email, erp_user_role: 'superadmin', erp_allowed_modules: 'all' } : null
}
