import { NextResponse } from 'next/server'
import { endSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

export async function POST() {
  const response = NextResponse.json({ success: true })
  endSession(response)
  return response
}
