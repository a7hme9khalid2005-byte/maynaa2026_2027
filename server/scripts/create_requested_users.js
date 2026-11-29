import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.join(__dirname, '../.env') })

const prisma = new PrismaClient()

async function main() {
  console.log('🔄 Creating / Updating Requested Users in MongoDB Atlas...')
  const salt = await bcrypt.genSalt(10)
  const passwordHash = await bcrypt.hash('123456', salt)

  const users = [
    {
      // 1. مزود الخدمة
      email: 'ahmed1@meynaa.com',
      phone: '+966501111111',
      fullName: 'أحمد مزود الخدمة',
      role: 'PROVIDER',
      companyName: 'شركة أحمد للخدمات اللوجستية والشحن',
      crNumber: '1010111111',
    },
    {
      // 2. المستورد
      email: 'ahmed2@meynaa.com',
      phone: '+966502222222',
      fullName: 'أحمد المستورد',
      role: 'IMPORTER',
      companyName: 'مؤسسة أحمد للاستيراد والتجارة',
      crNumber: '1010222222',
    },
    {
      // 3. الادمن
      email: 'ahmed@meynaa.com',
      phone: '+966500000001',
      fullName: 'أحمد المدير العام',
      role: 'SUPER_ADMIN',
      companyName: 'إدارة منصة ميناء اللوجستية',
      crNumber: '1010000001',
    },
  ]

  for (const u of users) {
    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email: u.email }, { phone: u.phone }],
      },
    })

    if (existing) {
      await prisma.user.update({
        where: { id: existing.id },
        data: {
          fullName: u.fullName,
          role: u.role,
          passwordHash,
          status: 'ACTIVE',
          companyProfile: {
            upsert: {
              create: {
                companyNameAr: u.companyName,
                crNumber: u.crNumber,
                isVerified: true,
              },
              update: {
                companyNameAr: u.companyName,
                crNumber: u.crNumber,
                isVerified: true,
              },
            },
          },
        },
      })
      console.log(`✅ Updated existing user: ${u.email} (${u.role}) with password 123456`)
    } else {
      await prisma.user.create({
        data: {
          email: u.email,
          phone: u.phone,
          fullName: u.fullName,
          role: u.role,
          passwordHash,
          status: 'ACTIVE',
          companyProfile: {
            create: {
              companyNameAr: u.companyName,
              crNumber: u.crNumber,
              isVerified: true,
            },
          },
        },
      })
      console.log(`✅ Created new user: ${u.email} (${u.role}) with password 123456`)
    }
  }

  // Also ensure admin@meynaa.com, provider@meynaa.com, importer@meynaa.com have password 123456 as well
  const demoAccounts = ['admin@meynaa.com', 'provider@meynaa.com', 'importer@meynaa.com']
  for (const demoEmail of demoAccounts) {
    const d = await prisma.user.findUnique({ where: { email: demoEmail } })
    if (d) {
      await prisma.user.update({
        where: { id: d.id },
        data: { passwordHash },
      })
      console.log(`✅ Updated demo password for ${demoEmail} to 123456`)
    }
  }

  console.log('🎉 All users created and verified successfully!')
}

// Retry loop for resilient connection
async function runWithRetry(attempts = 3) {
  for (let i = 1; i <= attempts; i++) {
    try {
      await main()
      process.exit(0)
    } catch (err) {
      console.warn(`Attempt ${i} failed:`, err.message)
      if (i === attempts) {
        console.error('All attempts failed:', err)
        process.exit(1)
      }
      await new Promise((r) => setTimeout(r, 2000))
    }
  }
}

runWithRetry()
