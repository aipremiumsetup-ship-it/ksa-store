import { loadEnv, defineConfig, Modules } from '@medusajs/framework/utils'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

// Production (REDIS_URL set): events, workflows, locks and cache run on Redis so jobs
// and webhooks survive restarts. Locally without Redis, Medusa's in-memory defaults are used.
const REDIS_URL = process.env.REDIS_URL
const redisModules = REDIS_URL
  ? [
      { resolve: '@medusajs/medusa/event-bus-redis', options: { redisUrl: REDIS_URL } },
      { resolve: '@medusajs/medusa/workflow-engine-redis', options: { redis: { redisUrl: REDIS_URL } } },
      { resolve: '@medusajs/medusa/caching', options: { providers: [{ resolve: '@medusajs/medusa/caching-redis', id: 'caching-redis', is_default: true, options: { redisUrl: REDIS_URL } }] } },
      { resolve: '@medusajs/medusa/locking', options: { providers: [{ resolve: '@medusajs/medusa/locking-redis', id: 'locking-redis', is_default: true, options: { redisUrl: REDIS_URL } }] } },
    ]
  : []

// WhatsApp loads only once its keys are set in the host's Variables, so the server can go live
// before the WhatsApp number is connected. Razorpay always loads (its region link needs it) and
// refuses online payments until its keys are set.
const whatsappProvider =
  process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN
    ? [
        {
          resolve: './src/modules/whatsapp',
          id: 'whatsapp',
          options: {
            channels: ['whatsapp'],
            phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID,
            accessToken: process.env.WHATSAPP_ACCESS_TOKEN,
          },
        },
      ]
    : []

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    redisUrl: REDIS_URL,
    workerMode: (process.env.MEDUSA_WORKER_MODE as 'shared' | 'worker' | 'server') || 'shared',
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
      jwtExpiresIn: '7d',
    },
    // Admin stays signed in for 7 days (Medusa's default is 10 hours). Sessions live in Redis when
    // REDIS_URL is set; without Redis (the free trial) a restart or redeploy still signs everyone out.
    sessionOptions: { ttl: 7 * 24 * 60 * 60 * 1000 },
  },
  admin: {
    disable: process.env.DISABLE_MEDUSA_ADMIN === 'true',
    backendUrl: process.env.MEDUSA_BACKEND_URL,
  },
  modules: [
    ...redisModules,
    { resolve: './src/modules/gst-invoice' },
    { resolve: './src/modules/product-review' },
    {
      resolve: '@medusajs/medusa/payment',
      options: {
        providers: [
          {
            resolve: './src/modules/razorpay',
            id: 'razorpay',
            options: {
              keyId: process.env.RAZORPAY_KEY_ID,
              keySecret: process.env.RAZORPAY_KEY_SECRET,
              webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET,
              autoCapture: true,
            },
          },
        ],
      },
    },
    {
      resolve: '@medusajs/medusa/fulfillment',
      options: {
        providers: [
          { resolve: '@medusajs/medusa/fulfillment-manual', id: 'manual' },
          {
            resolve: './src/modules/shiprocket',
            id: 'shiprocket',
            options: {
              email: process.env.SHIPROCKET_EMAIL,
              password: process.env.SHIPROCKET_PASSWORD,
              pickupLocation: process.env.SHIPROCKET_PICKUP_LOCATION || 'Primary',
              pickupPincode: process.env.SHIPROCKET_PICKUP_PINCODE || '110034',
              freeShippingAbove: 0, // 0 = free on every order (all products are above ₹999)
              shippingFee: 79,
              codFee: 49,
            },
          },
        ],
      },
    },
    {
      resolve: '@medusajs/medusa/notification',
      options: {
        providers: [
          { resolve: '@medusajs/medusa/notification-local', id: 'local', options: { channels: ['feed'] } },
          ...whatsappProvider,
        ],
      },
    },
  ],
})
