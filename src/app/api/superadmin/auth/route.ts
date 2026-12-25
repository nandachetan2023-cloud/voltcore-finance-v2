import { NextRequest, NextResponse } from 'next/server'
import { superadminDb } from '@/lib/superadmin-db'
import bcrypt from 'bcryptjs'
import { SUPERADMIN_COOKIE, getSuperadmin } from '@/lib/superadmin-guard'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    const { email, password } = await request.json()
    if (!email || !password) {
      return NextResponse.json({ success: false, error: 'Email and password required' }, { status: 400 })
    }

    const sa = await superadminDb.superAdminUser.findUnique({ where: { email } })
    if (!sa || !sa.isActive) {
      return NextResponse.json({ success: false, error: 'Invalid credentials' }, { status: 401 })
    }

    const valid = await bcrypt.compare(password, sa.password)
    if (!valid) {
      return NextResponse.json({ success: false, error: 'Invalid credentials' }, { status: 401 })
    }

    const response = NextResponse.json({
      success: true,
      user: { id: sa.id, name: sa.name, email: sa.email, role: 'superadmin' },
    })

    const opts = { httpOnly: true, sameSite: 'lax' as const, path: '/', maxAge: 60 * 60 * 24 }
    response.cookies.set(SUPERADMIN_COOKIE, sa.id, opts)

    return response
  } catch (e) {
    return NextResponse.json({ success: false, error: 'Login failed' }, { status: 500 })
  }
}

// GET: is the caller's session still valid? The dashboard calls this on load,
// because its localStorage marker outlives the 24-hour session cookie and on its
// own would render a signed-in dashboard whose every API call answers 401.
export async function GET(request: NextRequest) {
  const sa = await getSuperadmin(request)
  if (!sa) return NextResponse.json({ success: false, error: 'Not signed in' }, { status: 401 })
  return NextResponse.json({ success: true, user: { ...sa, role: 'superadmin' } })
}

// DELETE: sign out. The dashboard's logout used to clear localStorage only,
// which left this cookie — the thing the /api/superadmin/* guard actually
// trusts — valid for its full 24 hours after the user thought they had left.
export async function DELETE() {
  const response = NextResponse.json({ success: true })
  response.cookies.set(SUPERADMIN_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 })
  return response
}
