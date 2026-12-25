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


/**
 * Recycle bin for employees.
 *
 * /api/employees soft-deletes an employee (isDeleted = true) and frees the
 * email + employee code for reuse by suffixing them with `.deleted.<ts>`.
 * Restoring puts the original values back when they are still free, and
 * otherwise keeps the suffixed ones so a unique index is never violated.
 */

const fullName = (e: any) => [e.firstName, e.middleName, e.lastName].filter(Boolean).join(' ').trim()

const stripDeletedSuffix = (value: string | null | undefined) =>
  typeof value === 'string' ? value.replace(/\.deleted\.\d+$/, '') : value

// GET - Fetch deleted employees
export async function GET(request: NextRequest) {
  try {
    const denied = denyWithoutModule(request, 'trash')
    if (denied) return denied

    const db = getDbForRequest(request);

    // Only what the Recycle Bin renders - a name, the code and department it
    // shows as the row's detail, and the date it sorts by. This used to spread
    // the whole employee row, so a bin listing carried salary, bank, ID-proof
    // and address columns that nothing on the screen reads.
    const deletedEmployees = await db.employee.findMany({
      where: { isDeleted: true },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        employeeCode: true,
        email: true,
        firstName: true,
        middleName: true,
        lastName: true,
        updatedAt: true,
        Department: { select: { name: true } },
      },
    });

    const data = deletedEmployees.map((e) => ({
      id: e.id,
      name: fullName(e),
      email: stripDeletedSuffix(e.email),
      employeeCode: stripDeletedSuffix(e.employeeCode),
      updatedAt: e.updatedAt,
      Department: e.Department,
    }));

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching deleted employees:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch deleted employees' },
      { status: 500 }
    );
  }
}

// POST - Restore an employee
export async function POST(request: NextRequest) {
  try {
    const denied = denyWithoutModule(request, 'trash')
    if (denied) return denied

    const db = getDbForRequest(request);

    const { id } = await request.json();

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Employee ID is required' },
        { status: 400 }
      );
    }

    const employeeId = parseInt(id);
    const existing = await db.employee.findUnique({ where: { id: employeeId } });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Employee not found' },
        { status: 404 }
      );
    }

    const originalEmail = stripDeletedSuffix(existing.email) ?? null;
    const originalCode = stripDeletedSuffix(existing.employeeCode) ?? existing.employeeCode;

    const emailTaken = originalEmail
      ? await db.employee.findFirst({ where: { email: originalEmail, id: { not: employeeId } } })
      : null
    const codeTaken = originalCode
      ? await db.employee.findFirst({ where: { employeeCode: originalCode, id: { not: employeeId } } })
      : null

    const restored = await db.employee.update({
      where: { id: employeeId },
      data: {
        isDeleted: false,
        isActive: true,
        employmentStatus: 'active',
        email: emailTaken ? existing.email : originalEmail,
        employeeCode: codeTaken ? existing.employeeCode : originalCode,
        updatedAt: new Date(),
      },
    })

    // The screen only reads success here, so the restored row is reported by
    // identity alone rather than echoed in full.
    return NextResponse.json({
      success: true,
      data: {
        id: restored.id,
        name: fullName(restored),
        email: restored.email,
        employeeCode: restored.employeeCode,
      },
    });
  } catch (error) {
    console.error('Error restoring employee:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to restore employee' },
      { status: 500 }
    );
  }
}

// DELETE - Permanently delete an employee
export async function DELETE(request: NextRequest) {
  try {
    const denied = denyWithoutModule(request, 'trash')
    if (denied) return denied

    const db = getDbForRequest(request);

    const { id } = await request.json();

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Employee ID is required' },
        { status: 400 }
      );
    }

    await db.employee.delete({ where: { id: parseInt(id) } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error permanently deleting employee:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to permanently delete employee' },
      { status: 500 }
    );
  }
}
