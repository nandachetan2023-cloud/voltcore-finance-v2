import { NextRequest, NextResponse } from 'next/server'
import { authenticateUser } from '@/lib/auth'
import { SessionConfigError, startSession, startSuperadminSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, password } = body

    if (!email || !password) {
      return NextResponse.json(
        { success: false, error: 'Email and password are required' },
        { status: 400 }
      )
    }

    // Check if SUPERADMIN_DATABASE_URL is configured
    if (!process.env.SUPERADMIN_DATABASE_URL) {
      console.error('SUPERADMIN_DATABASE_URL is not configured')
      return NextResponse.json(
        { success: false, error: 'Server configuration error. Please contact administrator.' },
        { status: 500 }
      )
    }

    const { user, passwordHash, error } = await authenticateUser(email, password)

    if (!user) {
      return NextResponse.json(
        { success: false, error: error || 'Invalid credentials' },
        { status: 401 }
      )
    }

    // The database URL holds the database password: it stays on the server.
    const { dbUrl: _dbUrl, ...publicUser } = user
    const response = NextResponse.json({ success: true, user: publicUser })
    if (user.role === 'superadmin') startSuperadminSession(request, response, user.id, passwordHash!)
    else startSession(request, response, user.id, passwordHash!)

    return response
  } catch (error: any) {
    console.error('Login error:', error)
    
    // Return specific error messages for common issues
    if (error instanceof SessionConfigError) {
      return NextResponse.json(
        { success: false, error: 'The server is not set up for sign-in: SESSION_SECRET is missing' },
        { status: 500 }
      )
    }
    if (error.code === 'P2021') {
      return NextResponse.json(
        { success: false, error: 'Database not configured. Please run database migrations.' },
        { status: 500 }
      )
    }
    
    return NextResponse.json(
      { success: false, error: 'Login failed. Please try again.' },
      { status: 500 }
    )
  }
}
