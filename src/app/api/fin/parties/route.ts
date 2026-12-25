import { NextRequest, NextResponse } from 'next/server'
import { getDbForRequest } from '@/lib/db'
import { getAssignedSiteScope, hasPermission, isTenantAdmin } from '@/lib/fin-rbac'

export const dynamic = 'force-dynamic'

/**
 * The party master carries GSTINs, PANs, addresses, contacts, TDS rates and
 * contract values, and it used to be returned in full to any signed-in account.
 * FinParty has no siteId, so there is nothing to scope by; access is decided by
 * what the caller is entitled to see instead:
 *
 *   AP_VIEW / AR_VIEW, or tenant admin  -> the full records
 *   any other finance assignment        -> names only, enough for a dropdown
 *   no finance assignment at all        -> nothing
 *
 * The middle tier matters: Site Incharges hold neither AP_VIEW nor AR_VIEW but
 * do need party names for the site petty-cash import, so emptying the list for
 * them would break that screen while dropping the tax identifiers does not.
 */
const PARTY_NAME_FIELDS = {
  id: true, code: true, name: true, shortName: true, partyType: true, isActive: true,
} as const

export async function GET(request: NextRequest) {
  try {
    const pdb = getDbForRequest(request)
    const email = (request.cookies.get('erp_user_email')?.value || request.headers.get('x-actor-email') || '').trim()

    let full = isTenantAdmin(request)
    if (!full) {
      const [ap, ar] = await Promise.all([
        hasPermission(pdb, email, 'AP_VIEW'),
        hasPermission(pdb, email, 'AR_VIEW'),
      ])
      full = ap.allowed || ar.allowed
      if (!full) {
        const scope = await getAssignedSiteScope(pdb, email)
        if (!scope.assigned) return NextResponse.json({ success: true, data: [], fields: 'none' })
      }
    }

    const records = await pdb.finParty.findMany({
      orderBy: { name: 'asc' },
      ...(full ? {} : { select: PARTY_NAME_FIELDS }),
    })
    return NextResponse.json({ success: true, data: records, fields: full ? 'full' : 'names' })
  } catch (error) {
    console.error('Error fetching:', error)
    return NextResponse.json({ success: false, error: 'Failed to fetch data' }, { status: 500 })
  }
}

function isValidPartyName(name: string): boolean {
  return name.trim().length >= 2 && !/^\d+\.?\d*$/.test(name.trim())
}

function getFinancialTerms(body: Record<string, unknown>) {
  const hasCreditDays = Object.prototype.hasOwnProperty.call(body, 'creditDays')
  const hasContractValue = Object.prototype.hasOwnProperty.call(body, 'contractValue')
  const creditDays = body.creditDays === undefined || body.creditDays === null || body.creditDays === ''
    ? null
    : Number(body.creditDays)
  const contractValue = body.contractValue === undefined || body.contractValue === null || body.contractValue === ''
    ? null
    : Number(body.contractValue)

  if (creditDays !== null && (!Number.isInteger(creditDays) || creditDays < 0)) {
    return { error: 'Credit period must be a non-negative whole number of days' }
  }
  if (contractValue !== null && (!Number.isFinite(contractValue) || contractValue < 0)) {
    return { error: 'Contract value must be a non-negative number' }
  }

  return {
    data: {
      ...(hasCreditDays ? { creditDays } : {}),
      ...(hasContractValue ? { contractValue } : {}),
    },
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    if (!body.name || !isValidPartyName(body.name)) {
      return NextResponse.json({ success: false, error: 'Party name must be at least 2 characters and cannot be purely numeric' }, { status: 400 })
    }
    const terms = getFinancialTerms(body)
    if ('error' in terms) return NextResponse.json({ success: false, error: terms.error }, { status: 400 })
    const pdb = getDbForRequest(request)
    const record = await pdb.finParty.create({ data: { ...body, ...terms.data } })
    return NextResponse.json({ success: true, data: record }, { status: 201 })
  } catch (error) {
    console.error('Error creating:', error)
    return NextResponse.json({ success: false, error: 'Failed to create record' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, ...data } = body
    if (!id) return NextResponse.json({ success: false, error: 'id is required' }, { status: 400 })
    if (data.name && !isValidPartyName(data.name)) {
      return NextResponse.json({ success: false, error: 'Party name must be at least 2 characters and cannot be purely numeric' }, { status: 400 })
    }
    const terms = getFinancialTerms(data)
    if ('error' in terms) return NextResponse.json({ success: false, error: terms.error }, { status: 400 })
    const pdb = getDbForRequest(request)
    const record = await pdb.finParty.update({ where: { id }, data: { ...data, ...terms.data } })
    return NextResponse.json({ success: true, data: record })
  } catch (error) {
    console.error('Error updating:', error)
    return NextResponse.json({ success: false, error: 'Failed to update record' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const pdb = getDbForRequest(request)
    const ids = searchParams.get('ids')
    if (ids) {
      const idList = ids.split(',').map(Number).filter(Boolean)
      if (idList.length === 0) return NextResponse.json({ success: false, error: 'No valid ids' }, { status: 400 })
      const result = await pdb.finParty.deleteMany({ where: { id: { in: idList } } })
      return NextResponse.json({ success: true, deleted: result.count })
    }
    const id = searchParams.get('id')
    if (!id) return NextResponse.json({ success: false, error: 'id is required' }, { status: 400 })
    await pdb.finParty.delete({ where: { id: Number(id) } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting:', error)
    return NextResponse.json({ success: false, error: 'Failed to delete record' }, { status: 500 })
  }
}
