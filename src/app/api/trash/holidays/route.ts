import { NextRequest, NextResponse } from 'next/server';
import { getDbForRequest } from '@/lib/db';
import { denyWithoutModule } from '@/lib/module-guard';

export const dynamic = 'force-dynamic';

/**
 * Every handler here is gated on the 'trash' module grant. The Recycle Bin is
 * an admin screen ("Admin > Deleted Items"): it lists soft-deleted records and
 * can restore them or destroy them for good. 'trash' belongs to no MODULE_TREE
 * group, so only an account granted every module passes the guard - exactly
 * the reachability the screen itself already has.
 *
 * Reads the tenant database the request's cookie selects. This used the global
 * `db` client (DATABASE_URL), so a record soft-deleted in the tenant database
 * never showed up in the bin, and restore and permanent-delete looked for it
 * in the wrong place.
 */

// GET - Fetch deleted holidays
export async function GET(request: NextRequest) {
  try {
    const denied = denyWithoutModule(request, 'trash')
    if (denied) return denied

    const db = getDbForRequest(request);

    const deletedHolidays = await db.holiday.findMany({
      where: { isActive: false },
      orderBy: { updatedAt: 'desc' },
      include: {
        Branch: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({ success: true, data: deletedHolidays });
  } catch (error) {
    console.error('Error fetching deleted holidays:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch deleted holidays' },
      { status: 500 }
    );
  }
}

// POST - Restore a holiday
export async function POST(request: NextRequest) {
  try {
    const denied = denyWithoutModule(request, 'trash')
    if (denied) return denied

    const db = getDbForRequest(request);

    const { id } = await request.json();

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Holiday ID is required' },
        { status: 400 }
      );
    }

    const restored = await db.holiday.update({
      where: { id: parseInt(id) },
      data: { isActive: true, updatedAt: new Date() },
    });

    return NextResponse.json({ success: true, data: restored });
  } catch (error) {
    console.error('Error restoring holiday:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to restore holiday' },
      { status: 500 }
    );
  }
}

// DELETE - Permanently delete a holiday
export async function DELETE(request: NextRequest) {
  try {
    const denied = denyWithoutModule(request, 'trash')
    if (denied) return denied

    const db = getDbForRequest(request);

    const { id } = await request.json();

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Holiday ID is required' },
        { status: 400 }
      );
    }

    await db.holiday.delete({
      where: { id: parseInt(id) },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error permanently deleting holiday:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to permanently delete holiday' },
      { status: 500 }
    );
  }
}
