import { NextRequest, NextResponse } from 'next/server'
import { getDbForRequest } from '@/lib/db'
import { requireFinPermission } from '@/lib/fin-rbac'

export const dynamic = 'force-dynamic'

// Reads the tenant database the request's cookie selects. This used the
// global `db` client (DATABASE_URL) instead, so every one of these handlers
// queried voltcore_erp while the tenant's data lives elsewhere - the lists
// came back empty and the writes would have hit the wrong database.

export async function GET(request: NextRequest) {
  try {
    const db = getDbForRequest(request)
    const denied = await requireFinPermission(db, request, 'AR_VIEW', 'AR')
    if (denied) return denied

    const records = await db.customer.findMany({ orderBy: { name: 'asc' } })
    return NextResponse.json({ success: true, data: records })
  } catch (error) {
    console.error('Error fetching customers:', error)
    return NextResponse.json({ success: false, error: 'Failed to fetch customers' }, { status: 500 })
  }
}

// Customer.updatedAt carries no @updatedAt and no @default, so Prisma treats
// it as required on create. The old handler passed the request body straight
// through, which meant every POST failed with a generic 500 - a validation
// problem reported as a server fault.
const OPTIONAL_FIELDS = ['contactPerson', 'email', 'phone', 'address', 'city', 'state', 'pincode'] as const

export async function POST(request: NextRequest) {
  try {
    const db = getDbForRequest(request)
    const denied = await requireFinPermission(db, request, 'AR_CREATE', 'AR')
    if (denied) return denied

    let body: any
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ success: false, error: 'A JSON body is required' }, { status: 400 })
    }

    const name = typeof body?.name === 'string' ? body.name.trim() : ''
    if (!name) {
      return NextResponse.json({ success: false, error: 'name is required' }, { status: 400 })
    }

    // Only the model's own columns, so an unknown key is ignored rather than
    // throwing, and updatedAt is always supplied.
    const data: Record<string, unknown> = { name, updatedAt: new Date() }
    for (const field of OPTIONAL_FIELDS) {
      const value = body?.[field]
      if (typeof value === 'string' && value.trim()) data[field] = value.trim()
    }

    const record = await db.customer.create({ data: data as any })
    return NextResponse.json({ success: true, data: record }, { status: 201 })
  } catch (error) {
    console.error('Error creating customer:', error)
    return NextResponse.json({ success: false, error: 'Failed to create customer' }, { status: 500 })
  }
}
