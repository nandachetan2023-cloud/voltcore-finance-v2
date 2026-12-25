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

export async function POST(request: NextRequest) {
  try {
    const db = getDbForRequest(request)
    const denied = await requireFinPermission(db, request, 'AR_CREATE', 'AR')
    if (denied) return denied

    const body = await request.json()
    const record = await db.customer.create({ data: body })
    return NextResponse.json({ success: true, data: record }, { status: 201 })
  } catch (error) {
    console.error('Error creating customer:', error)
    return NextResponse.json({ success: false, error: 'Failed to create customer' }, { status: 500 })
  }
}
