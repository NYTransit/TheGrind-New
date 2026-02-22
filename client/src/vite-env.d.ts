/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_STRIPE_PUBLIC_KEY: string
  readonly VITE_STRIPE_MONTHLY_PRICE_ID: string
  readonly VITE_STRIPE_ANNUAL_PRICE_ID: string
  readonly VITE_STRIPE_DISCOUNT_PRICE_ID: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}