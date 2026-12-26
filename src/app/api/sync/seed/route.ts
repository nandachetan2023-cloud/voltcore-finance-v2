import { NextRequest, NextResponse } from 'next/server';
import { execSync } from 'child_process';
import { requireSuperadmin } from '@/lib/superadmin-guard';

export const dynamic = 'force-dynamic';

// prisma/seed.ts WIPES the database before filling it with sample data, so this
// never runs in production, and elsewhere only for a superadmin.
export async function POST(request: NextRequest) {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ success: false, error: 'Seeding wipes the database and is disabled in production' }, { status: 403 });
  }
  const denied = await requireSuperadmin(request);
  if (denied) return denied;
  try {
    console.log('🔄 Seed API called - running prisma/seed.ts');
    const output = execSync('npx tsx prisma/seed.ts', {
      cwd: process.cwd(),
      timeout: 60000,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    console.log(output.toString());
    return NextResponse.json({ success: true, message: 'Database seeded successfully' });
  } catch (error: any) {
    console.error('Seed failed:', error.message);
    return NextResponse.json(
      { success: false, error: error.message || 'Seed failed' },
      { status: 500 }
    );
  }
}
