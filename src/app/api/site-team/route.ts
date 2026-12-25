import { NextRequest, NextResponse } from 'next/server'
import { getDbForRequest } from '@/lib/db'
import { siteManagerSites } from '@/lib/cash-book'

export const dynamic = 'force-dynamic'

const actorFor = (request: NextRequest) =>
  request.cookies.get('erp_user_email')?.value || request.headers.get('x-actor-email') || ''

// GET: the Site Manager's own site's employees, their attendance this month, and upcoming holidays.
// Scope comes from FinUserRole (role SITE_MGR), never from a client-supplied site code.
export async function GET(request: NextRequest) {
  const db = getDbForRequest(request)
  try {
    const actor = actorFor(request)
    if (!actor) return NextResponse.json({ success: false, error: 'Not signed in' }, { status: 401 })

    const sites = await siteManagerSites(db, actor)
    if (sites !== 'all' && sites.length === 0) {
      return NextResponse.json({ success: false, error: 'You are not a Site Manager for any site.' }, { status: 403 })
    }

    const finSites = await db.finSite.findMany({
      where: sites === 'all' ? {} : { siteCode: { in: sites } },
      select: { siteCode: true, name: true },
    })
    const branchNames = finSites.map((s: { name: string }) => s.name)
    const branches = await db.branch.findMany({ where: { name: { in: branchNames } }, select: { id: true, name: true } })
    const branchIds = branches.map((b: { id: number }) => b.id)

    if (branchIds.length === 0) {
      return NextResponse.json({ success: true, site: finSites[0] ?? null, employees: [], holidays: [] })
    }

    const employees = await db.employee.findMany({
      where: { branchId: { in: branchIds }, isDeleted: false, isActive: true },
      select: {
        id: true, employeeCode: true, firstName: true, lastName: true, phone: true,
        branchId: true, employmentStatus: true,
        Designation: { select: { name: true } },
      },
      orderBy: { firstName: 'asc' },
    })
    const employeeIds = employees.map((e: { id: number }) => e.id)

    const now = new Date()
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59)
    const logs = employeeIds.length
      ? await db.attendanceLog.findMany({
          where: { employeeId: { in: employeeIds }, logDate: { gte: monthStart, lte: monthEnd } },
          select: { employeeId: true, logDate: true, status: true },
        })
      : []
    const today = new Date(); today.setHours(0, 0, 0, 0)
    const byEmployee = new Map<number, { present: number; late: number; absent: number; halfDay: number; todayStatus: string | null }>()
    for (const e of employees) byEmployee.set(e.id, { present: 0, late: 0, absent: 0, halfDay: 0, todayStatus: null })
    for (const log of logs) {
      const stat = byEmployee.get(log.employeeId)
      if (!stat) continue
      if (log.status === 'present') stat.present++
      else if (log.status === 'late') stat.late++
      else if (log.status === 'absent') stat.absent++
      else if (log.status === 'half_day' || log.status === 'half-day') stat.halfDay++
      const logDay = new Date(log.logDate); logDay.setHours(0, 0, 0, 0)
      if (logDay.getTime() === today.getTime()) stat.todayStatus = log.status
    }

    const holidays = await db.holiday.findMany({
      where: {
        isActive: true,
        date: { gte: now },
        OR: [{ applicableTo: 'all' }, { branchId: { in: branchIds } }],
      },
      orderBy: { date: 'asc' },
      take: 10,
      select: { id: true, name: true, date: true, type: true },
    })

    return NextResponse.json({
      success: true,
      site: finSites.length === 1 ? finSites[0] : { siteCode: 'all', name: 'All your sites' },
      employees: employees.map((e: any) => ({
        id: e.id, employeeCode: e.employeeCode, name: `${e.firstName} ${e.lastName}`.trim(),
        designation: e.Designation?.name ?? null, phone: e.phone, employmentStatus: e.employmentStatus,
        attendance: byEmployee.get(e.id),
      })),
      holidays,
    })
  } catch (e) {
    console.error('site-team error:', e)
    return NextResponse.json({ success: false, error: 'Failed to load site team' }, { status: 500 })
  }
}
