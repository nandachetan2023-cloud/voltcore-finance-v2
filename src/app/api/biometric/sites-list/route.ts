import { NextRequest, NextResponse } from 'next/server'
import { superadminDb } from '@/lib/superadmin-db'

export const dynamic = 'force-dynamic'

// GET: List all active biometric sites for the current tenant (from superadmin DB)
export async function GET(request: NextRequest) {
  try {
    const tenantId = request.cookies.get('erp_tenant_id')?.value
    const role = request.cookies.get('erp_user_role')?.value

    // Superadmin: return all active sites across all tenants
    if ((role === 'superadmin' || role === 'admin') && !tenantId) {
      // Superadmin: return all sites
      if (role === 'superadmin') {
        const sites = await superadminDb.biometricSiteConfig.findMany({
          where: { isActive: true },
          orderBy: { createdAt: 'asc' },
          select: { id: true, siteId: true, siteName: true, tenantId: true },
        })
        return NextResponse.json({ success: true, data: sites })
      }

      // Admin with no tenant context — return empty
      return NextResponse.json({ success: true, data: [] })
    }

    if (!tenantId) {
      return NextResponse.json({ success: true, data: [] })
    }

    // Fetch biometric sites from superadmin database
    const sites = await superadminDb.biometricSiteConfig.findMany({
      where: {
        tenantId,
        isActive: true,
      },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        siteId: true,
        siteName: true,
      },
    })

    return NextResponse.json({
      success: true,
      data: sites,
    })
  } catch (error) {
    console.error('Error fetching biometric sites:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch biometric sites' },
      { status: 500 }
    )
  }
}
