import { NextRequest, NextResponse } from 'next/server'
import { getDbForRequest } from '@/lib/db'
import { hasPermission, isTenantAdmin } from '@/lib/fin-rbac'

export const dynamic = 'force-dynamic'

// The item master is reference data that store, procurement AND sales screens
// all read (site-store, stock-ledger, scrap-entry, grn-3way-match,
// sales-orders, sales-quotations), so any one of their VIEW permissions is
// enough. Gating on Inventory alone would blank the item dropdowns for a
// sales-only role.
const ITEM_READERS = ['INVENTORY_VIEW', 'PURCHASE_VIEW', 'AR_VIEW'] as const

export async function GET(request: NextRequest) {
  try {
    // Reads the tenant database the request's cookie selects; this used the
    // global `db` client (DATABASE_URL), so the item list came back empty.
    const db = getDbForRequest(request)

    if (!isTenantAdmin(request)) {
      const email = (request.cookies.get('erp_user_email')?.value || '').trim()
      const held = await Promise.all(ITEM_READERS.map((code) => hasPermission(db, email, code)))
      if (!held.some((h) => h.allowed)) {
        return NextResponse.json(
          { success: false, error: `Requires one of ${ITEM_READERS.join(', ')}` },
          { status: 403 },
        )
      }
    }

    const items = await db.item.findMany({
      orderBy: { name: 'asc' },
      where: { isDeleted: false, isActive: true },
    })
    return NextResponse.json({ success: true, data: items })
  } catch (error) {
    console.error('Error fetching items:', error)
    return NextResponse.json({ success: false, error: 'Failed to fetch items' }, { status: 500 })
  }
}
