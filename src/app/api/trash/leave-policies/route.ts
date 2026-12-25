import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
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

// GET - Fetch deleted leave policies
export async function GET(request: NextRequest) {
  try {
    const denied = denyWithoutModule(request, 'trash')
    if (denied) return denied

    const db = getDbForRequest(request);

    const deletedPolicies = await db.leavePolicy.findMany({
      where: { isActive: false },
      orderBy: { updatedAt: 'desc' },
    });

    return NextResponse.json({ success: true, data: deletedPolicies });
  } catch (error) {
    console.error('Error fetching deleted leave policies:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch deleted leave policies' },
      { status: 500 }
    );
  }
}

// POST - Restore a leave policy
export async function POST(request: NextRequest) {
  try {
    const denied = denyWithoutModule(request, 'trash')
    if (denied) return denied

    const db = getDbForRequest(request);

    const { id } = await request.json();

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Policy ID is required' },
        { status: 400 }
      );
    }

    const restored = await db.leavePolicy.update({
      where: { id: parseInt(id) },
      data: { isActive: true, updatedAt: new Date() },
    });

    return NextResponse.json({ success: true, data: restored });
  } catch (error) {
    console.error('Error restoring leave policy:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to restore leave policy' },
      { status: 500 }
    );
  }
}

// DELETE - Permanently delete a leave policy
export async function DELETE(request: NextRequest) {
  try {
    const denied = denyWithoutModule(request, 'trash')
    if (denied) return denied

    const db = getDbForRequest(request);

    const { id } = await request.json();

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Policy ID is required' },
        { status: 400 }
      );
    }

    await db.leavePolicy.delete({
      where: { id: parseInt(id) },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error permanently deleting leave policy:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to permanently delete leave policy' },
      { status: 500 }
    );
  }
}
