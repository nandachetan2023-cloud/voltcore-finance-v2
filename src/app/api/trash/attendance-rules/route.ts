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

// GET - Fetch deleted attendance rules
export async function GET(request: NextRequest) {
  try {
    const denied = denyWithoutModule(request, 'trash')
    if (denied) return denied

    const db = getDbForRequest(request);

    const deletedRules = await db.attendanceRule.findMany({
      where: { isActive: false },
      orderBy: { updatedAt: 'desc' },
      include: {
        Shift: { select: { id: true, name: true } },
        Department: { select: { id: true, name: true } },
        Branch: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({ success: true, data: deletedRules });
  } catch (error) {
    console.error('Error fetching deleted attendance rules:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch deleted attendance rules' },
      { status: 500 }
    );
  }
}

// POST - Restore an attendance rule
export async function POST(request: NextRequest) {
  try {
    const denied = denyWithoutModule(request, 'trash')
    if (denied) return denied

    const db = getDbForRequest(request);

    const { id } = await request.json();

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Rule ID is required' },
        { status: 400 }
      );
    }

    const restored = await db.attendanceRule.update({
      where: { id: parseInt(id) },
      data: { isActive: true, updatedAt: new Date() },
    });

    return NextResponse.json({ success: true, data: restored });
  } catch (error) {
    console.error('Error restoring attendance rule:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to restore attendance rule' },
      { status: 500 }
    );
  }
}

// DELETE - Permanently delete an attendance rule
export async function DELETE(request: NextRequest) {
  try {
    const denied = denyWithoutModule(request, 'trash')
    if (denied) return denied

    const db = getDbForRequest(request);

    const { id } = await request.json();

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Rule ID is required' },
        { status: 400 }
      );
    }

    await db.attendanceRule.delete({
      where: { id: parseInt(id) },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error permanently deleting attendance rule:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to permanently delete attendance rule' },
      { status: 500 }
    );
  }
}
