import { getDbForRequest } from '@/lib/db'
import { requireFinPermission } from '@/lib/fin-rbac'
import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

// Reads the tenant database the request's cookie selects. This used the
// global `db` client (DATABASE_URL) instead, so every one of these handlers
// queried voltcore_erp while the tenant's data lives elsewhere - the lists
// came back empty and the writes would have hit the wrong database.

// GET: List all invoices
export async function GET(request: NextRequest) {
  try {
    const db = getDbForRequest(request)
    const denied = await requireFinPermission(db, request, 'AR_VIEW', 'AR')
    if (denied) return denied

    const invoices = await db.invoice.findMany({
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json({ success: true, data: invoices })
  } catch (error) {
    console.error('Error fetching invoices:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch invoices' },
      { status: 500 }
    )
  }
}

// POST: this legacy endpoint cannot create invoices; its form fields do not
// exist on the current model. Say so instead of failing with a generic 500.
export async function POST() {
  return NextResponse.json(
    { success: false, error: 'Creating invoices here is no longer supported. Use Finance > Sales.' },
    { status: 501 }
  )
}

// PUT: Update invoice by id
export async function PUT(request: NextRequest) {
  try {
    const db = getDbForRequest(request)
    const denied = await requireFinPermission(db, request, 'AR_EDIT', 'AR')
    if (denied) return denied

    const body = await request.json()
    const { id, ...data } = body

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'id is required' },
        { status: 400 }
      )
    }

    const existing = await db.invoice.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Invoice not found' },
        { status: 404 }
      )
    }

    const invoice = await db.invoice.update({
      where: { id },
      data,
    })

    return NextResponse.json({ success: true, data: invoice })
  } catch (error) {
    console.error('Error updating invoice:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to update invoice' },
      { status: 500 }
    )
  }
}

// DELETE: Delete invoice by id
export async function DELETE(request: NextRequest) {
  try {
    const db = getDbForRequest(request)
    const denied = await requireFinPermission(db, request, 'AR_DELETE', 'AR')
    if (denied) return denied

    const body = await request.json()
    const { id } = body

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'id is required' },
        { status: 400 }
      )
    }

    const existing = await db.invoice.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Invoice not found' },
        { status: 404 }
      )
    }

    await db.invoice.delete({ where: { id } })

    return NextResponse.json({ success: true, data: { id } })
  } catch (error) {
    console.error('Error deleting invoice:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to delete invoice' },
      { status: 500 }
    )
  }
}
