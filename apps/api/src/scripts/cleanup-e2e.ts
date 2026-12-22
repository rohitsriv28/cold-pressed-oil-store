import { connectDatabase, disconnectDatabase } from '../db/mongo.ts'
import { AnnouncementModel } from '../models/content.ts'
import { OrderModel } from '../models/order.ts'
import { UserModel } from '../models/user.ts'
import { changeOrderStatus } from '../services/order.service.ts'

const uri = process.env.MONGODB_URI

if (uri === undefined) {
  throw new Error('MONGODB_URI is required.')
}

await connectDatabase(uri, { autoIndex: true })

const owner = await UserModel.findOne({ role: 'OWNER' })

if (owner === null) {
  throw new Error('No owner account found.')
}

const staleOrders = await OrderModel.find({
  customerNote: /automated end-to-end suite/i,
  status: { $in: ['PLACED', 'AWAITING_CONFIRMATION', 'CONFIRMED', 'PROCESSING', 'PACKED'] },
})

for (const order of staleOrders) {
  await changeOrderStatus(order.id, 'CANCELLED', owner.id, 'E2E cleanup')
  process.stdout.write(`Cancelled ${order.orderNumber}\n`)
}

process.stdout.write(`Cleaned up ${staleOrders.length} stale E2E order(s).\n`)

const removedAnnouncements = await AnnouncementModel.deleteMany({ message: /^E2E / })

process.stdout.write(`Removed ${removedAnnouncements.deletedCount ?? 0} E2E announcement(s).\n`)

await disconnectDatabase()
