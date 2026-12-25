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
 */


// Designations are hard-deleted by /api/designations (the table carries no
// soft-delete flag), so there is nothing to restore from the recycle bin.
// The route still exists so the Trash screen never asks the API for a path
// that does not exist — an unmatched /api path answers with an HTML 404 page,
// and the client used to feed that page to res.json() ("Unexpected token '<'").

// GET - Fetch deleted designations
export async function GET(request: NextRequest) {
  const denied = denyWithoutModule(request, 'trash')
  if (denied) return denied

  return NextResponse.json({ success: true, data: [] });
}

// POST - Restore a designation
export async function POST(request: NextRequest) {
  try {
    const denied = denyWithoutModule(request, 'trash')
    if (denied) return denied

    const db = getDbForRequest(request);

    const { id } = await request.json();

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Designation ID is required' },
        { status: 400 }
      );
    }

    const existing = await db.designation.findUnique({ where: { id: parseInt(id) } });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Designation not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: existing });
  } catch (error) {
    console.error('Error restoring designation:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to restore designation' },
      { status: 500 }
    );
  }
}

// DELETE - Permanently delete a designation
export async function DELETE(request: NextRequest) {
  try {
    const denied = denyWithoutModule(request, 'trash')
    if (denied) return denied

    const db = getDbForRequest(request);

    const { id } = await request.json();

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Designation ID is required' },
        { status: 400 }
      );
    }

    await db.designation.delete({ where: { id: parseInt(id) } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error permanently deleting designation:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to permanently delete designation' },
      { status: 500 }
    );
  }
}
