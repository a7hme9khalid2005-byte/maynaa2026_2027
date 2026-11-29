import { PrismaClient } from '@prisma/client'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.join(__dirname, '../.env') })

const prisma = new PrismaClient()

async function clearShipments() {
  console.log('🗑️ جاري حذف بيانات الشحنات من قاعدة البيانات MongoDB Atlas...')

  // 1. حذف الفواتير والمستندات ومراحل الشحن المرتبطة بالشحنات أولاً
  await prisma.shipmentMilestone.deleteMany({})
  await prisma.invoice.deleteMany({})
  await prisma.document.deleteMany({})

  // 2. حذف كافة سجلات الشحنات
  const deleteResult = await prisma.shipment.deleteMany({})

  console.log(`✅ تم حذف ${deleteResult.count} شحنة بنجاح من قاعدة البيانات!`)
  process.exit(0)
}

clearShipments().catch((err) => {
  console.error('خطأ أثناء الحذف:', err.message)
  process.exit(1)
})
