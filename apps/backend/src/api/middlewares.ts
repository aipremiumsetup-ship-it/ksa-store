import { authenticate, configureStoreSearch, defineMiddlewares } from '@medusajs/framework/http'

export default defineMiddlewares({
  routes: [
    {
      method: ['POST'],
      matcher: '/store/search',
      middlewares: [configureStoreSearch({ allowed_indexes: { product: true } })],
    },
    // Webhooks need the exact bytes for signature checks.
    { method: ['POST'], matcher: '/hooks/whatsapp', bodyParser: { preserveRawBody: true } },
    { method: ['POST'], matcher: '/hooks/shiprocket', bodyParser: { preserveRawBody: true } },
    // Stock sheet upload as base64 JSON; a 2 MB workbook is ~2.7 MB encoded.
    { method: ['POST'], matcher: '/admin/stock-sync', bodyParser: { sizeLimit: '15mb' } },
    {
      method: ['GET'],
      matcher: '/store/orders/:id/invoice',
      middlewares: [authenticate('customer', ['session', 'bearer'])],
    },
  ],
})
