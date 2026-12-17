import { loadEnv, defineConfig, Modules } from '@medusajs/framework/utils'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    redisUrl: process.env.REDIS_URL,
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
    },
  },
  modules: [
    { resolve: './src/modules/gst-invoice' },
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
              freeShippingAbove: 999,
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
          {
            resolve: './src/modules/whatsapp',
            id: 'whatsapp',
            options: {
              channels: ['whatsapp'],
              phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID,
              accessToken: process.env.WHATSAPP_ACCESS_TOKEN,
            },
          },
        ],
      },
    },
  ],
})
