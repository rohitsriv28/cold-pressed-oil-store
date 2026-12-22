import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { OrderDocument } from '../models/order.ts'
import { formatBusinessDateTime } from '@swarika/shared'
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MARGIN = 48

function money(minor: number): string {
  return `NPR ${(minor / 100).toFixed(2)}`
}

/**
 * Renders a compact A4 invoice. Stored on disk (or mounted volume) and served
 * by the API; no third-party PDF service is involved.
 */
export async function generateInvoicePdf(
  order: OrderDocument,
  store: { storeName: string; phone: string; email: string; addressLine: string },
  invoiceDir: string,
): Promise<{ path: string; fileName: string; invoiceNumber: string }> {
  const document = await PDFDocument.create()
  const page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT])
  const regular = await document.embedFont(StandardFonts.Helvetica)
  const bold = await document.embedFont(StandardFonts.HelveticaBold)

  const invoiceNumber = order.invoiceNumber ?? order.orderNumber
  let y = PAGE_HEIGHT - MARGIN

  page.drawText(store.storeName, {
    x: MARGIN,
    y,
    size: 22,
    font: bold,
    color: rgb(0.16, 0.29, 0.22),
  })
  y -= 20
  page.drawText('Cold-pressed oils, bottled in Nepal.', {
    x: MARGIN,
    y,
    size: 9,
    font: regular,
    color: rgb(0.35, 0.35, 0.35),
  })
  y -= 14
  page.drawText(`${store.addressLine}`, { x: MARGIN, y, size: 9, font: regular })
  y -= 12
  page.drawText(`${store.phone}  |  ${store.email}`, { x: MARGIN, y, size: 9, font: regular })

  page.drawText('INVOICE', {
    x: PAGE_WIDTH - MARGIN - 80,
    y: PAGE_HEIGHT - MARGIN,
    size: 18,
    font: bold,
  })
  page.drawText(invoiceNumber, {
    x: PAGE_WIDTH - MARGIN - 140,
    y: PAGE_HEIGHT - MARGIN - 20,
    size: 11,
    font: regular,
  })
  page.drawText(formatBusinessDateTime(order.createdAt), {
    x: PAGE_WIDTH - MARGIN - 160,
    y: PAGE_HEIGHT - MARGIN - 34,
    size: 9,
    font: regular,
  })

  y -= 28
  page.drawText('Billed to', { x: MARGIN, y, size: 9, font: bold })
  y -= 14
  page.drawText(order.customer.fullName, { x: MARGIN, y, size: 10, font: bold })
  y -= 12
  page.drawText(order.customer.phone, { x: MARGIN, y, size: 9, font: regular })
  y -= 12
  page.drawText(
    `${order.address.area}, ${order.address.city}, ${order.address.district}, ${order.address.province}`,
    { x: MARGIN, y, size: 9, font: regular, maxWidth: 240 },
  )
  y -= 12
  page.drawText(order.address.street, { x: MARGIN, y, size: 9, font: regular, maxWidth: 240 })

  page.drawText('Order', { x: PAGE_WIDTH - 220, y: PAGE_HEIGHT - 130, size: 9, font: bold })
  page.drawText(order.orderNumber, {
    x: PAGE_WIDTH - 220,
    y: PAGE_HEIGHT - 144,
    size: 9,
    font: regular,
  })
  page.drawText('Payment', { x: PAGE_WIDTH - 220, y: PAGE_HEIGHT - 162, size: 9, font: bold })
  page.drawText('Cash on delivery', {
    x: PAGE_WIDTH - 220,
    y: PAGE_HEIGHT - 176,
    size: 9,
    font: regular,
  })

  y -= 34
  const columns = { item: MARGIN, qty: 360, price: 420, total: 490 }

  page.drawLine({
    start: { x: MARGIN, y: y + 12 },
    end: { x: PAGE_WIDTH - MARGIN, y: y + 12 },
    thickness: 0.7,
    color: rgb(0.8, 0.8, 0.8),
  })
  page.drawText('Item', { x: columns.item, y, size: 9, font: bold })
  page.drawText('Qty', { x: columns.qty, y, size: 9, font: bold })
  page.drawText('Price', { x: columns.price, y, size: 9, font: bold })
  page.drawText('Total', { x: columns.total, y, size: 9, font: bold })
  y -= 14
  page.drawLine({
    start: { x: MARGIN, y: y + 8 },
    end: { x: PAGE_WIDTH - MARGIN, y: y + 8 },
    thickness: 0.4,
    color: rgb(0.85, 0.85, 0.85),
  })

  for (const item of order.items) {
    y -= 18
    const label = `${item.productName} - ${item.variantLabel}`.slice(0, 52)

    page.drawText(label, { x: columns.item, y, size: 9, font: regular })
    page.drawText(String(item.quantity), { x: columns.qty, y, size: 9, font: regular })
    page.drawText(money(item.unitPriceMinor), { x: columns.price, y, size: 9, font: regular })
    page.drawText(money(item.lineTotalMinor), { x: columns.total, y, size: 9, font: regular })
  }

  y -= 26
  const totalsX = 380
  const valueX = 490

  page.drawText('Subtotal', { x: totalsX, y, size: 9, font: regular })
  page.drawText(money(order.totals.subtotalMinor), { x: valueX, y, size: 9, font: regular })
  y -= 14

  if (order.totals.discountMinor > 0) {
    page.drawText(`Discount (${order.promoCode ?? 'promo'})`, {
      x: totalsX,
      y,
      size: 9,
      font: regular,
    })
    page.drawText(`-${money(order.totals.discountMinor)}`, { x: valueX, y, size: 9, font: regular })
    y -= 14
  }

  page.drawText('Delivery', { x: totalsX, y, size: 9, font: regular })
  page.drawText(money(order.totals.deliveryFeeMinor), { x: valueX, y, size: 9, font: regular })
  y -= 18
  page.drawLine({
    start: { x: totalsX, y: y + 10 },
    end: { x: PAGE_WIDTH - MARGIN, y: y + 10 },
    thickness: 0.4,
    color: rgb(0.85, 0.85, 0.85),
  })
  page.drawText('Total', { x: totalsX, y, size: 10, font: bold })
  page.drawText(money(order.totals.totalMinor), { x: valueX, y, size: 10, font: bold })

  y -= 40
  page.drawText('Thank you for choosing cold-pressed. Please keep this invoice for your records.', {
    x: MARGIN,
    y,
    size: 8,
    font: regular,
    color: rgb(0.4, 0.4, 0.4),
  })

  const bytes = await document.save()
  const directory = resolve(invoiceDir)
  const fileName = `${order.orderNumber}.pdf`

  await mkdir(directory, { recursive: true })
  await writeFile(join(directory, fileName), bytes)

  if (order.invoiceNumber === null || order.invoiceNumber === undefined) {
    order.invoiceNumber = invoiceNumber
    order.invoiceGeneratedAt = new Date()
    await order.save()
  }

  return { path: join(directory, fileName), fileName, invoiceNumber }
}
