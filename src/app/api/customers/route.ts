import { NextRequest, NextResponse } from 'next/server'
import { db, getDbForRequest } from '@/lib/db'
import { requireFinPermission } from '@/lib/fin-rbac'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const denied = await requireFinPermission(getDbForRequest(request), request, 'AR_VIEW', 'AR')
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
    const denied = await requireFinPermission(getDbForRequest(request), request, 'AR_CREATE', 'AR')
    if (denied) return denied

    const body = await request.json()
    const record = await db.customer.create({ data: body })
    return NextResponse.json({ success: true, data: record }, { status: 201 })
  } catch (error) {
    console.error('Error creating customer:', error)
    return NextResponse.json({ success: false, error: 'Failed to create customer' }, { status: 500 })
  }
}
