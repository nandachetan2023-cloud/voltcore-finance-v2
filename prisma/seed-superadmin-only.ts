/**
 * Minimal seed script for superadmin database only.
 * Creates the superadmin login account.
 * Everything else (tenants, users, etc.) is managed through the superadmin UI.
 * 
 * Reads SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD from .env (password at least
 * 12 characters). Creating the account is safe to re-run. Pass --reset-password
 * to re-hash the .env password onto an account that already exists; without it
 * an existing account is left alone, so running this against a deployment never
 * silently changes the live superadmin's password.
 *
 * Run: bun run db:seed   (or: npx tsx prisma/seed-superadmin-only.ts)
 */

import { PrismaClient as SuperAdminClient } from '@prisma/superadmin-client'
import bcrypt from 'bcryptjs'

const superadminDb = new SuperAdminClient({
  datasources: { db: { url: process.env.SUPERADMIN_DATABASE_URL } },
})

async function main() {
  console.log('🌱 Seeding superadmin database...\n')

  // Create the superadmin login account
  const superAdminEmail = process.env.SUPERADMIN_EMAIL || 'admin@techpioneerhub.in'
  const superAdminPassword = process.env.SUPERADMIN_PASSWORD || ''
  const resetPassword = process.argv.includes('--reset-password')

  const existingSA = await superadminDb.superAdminUser.findUnique({
    where: { email: superAdminEmail },
  })

  if (!existingSA) {
    if (superAdminPassword.length < 12) {
      throw new Error('Set SUPERADMIN_PASSWORD (at least 12 characters) in .env before creating the superadmin login.')
    }
    const hash = await bcrypt.hash(superAdminPassword, 12)
    await superadminDb.superAdminUser.create({
      data: {
        email: superAdminEmail,
        password: hash,
        name: 'Super Admin',
        isActive: true,
      },
    })
    console.log('✅ SuperAdmin account created')
    console.log(`   Email:    ${superAdminEmail}`)
    console.log('   Password: SUPERADMIN_PASSWORD from .env')
  } else if (resetPassword) {
    if (superAdminPassword.length < 12) {
      throw new Error('Set SUPERADMIN_PASSWORD (at least 12 characters) in .env before resetting the password.')
    }
    await superadminDb.superAdminUser.update({
      where: { id: existingSA.id },
      data: { password: await bcrypt.hash(superAdminPassword, 12), isActive: true },
    })
    console.log('✅ SuperAdmin password reset from .env')
    console.log(`   Email:    ${superAdminEmail}`)
  } else {
    console.log('ℹ️  SuperAdmin account already exists (password not changed)')
    console.log(`   Email:    ${superAdminEmail}`)
    console.log('   Pass --reset-password to re-hash SUPERADMIN_PASSWORD onto it.')
  }

  console.log('\n🎉 Seed complete!')
  console.log('\n📋 Next steps:')
  console.log('   1. Login at /superadmin with the credentials above')
  console.log('   2. Create tenants (companies) from the superadmin dashboard')
  console.log('   3. Create users for each tenant')
  console.log('   4. Assign roles and modules to users')
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await superadminDb.$disconnect()
  })
