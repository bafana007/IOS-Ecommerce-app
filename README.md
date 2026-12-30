# CartWithPaypal — iOS React Native app

Native iOS storefront built from the supplied CartWithPaypal React/Vite repository.

## SDK versions

- Expo SDK **58** (`expo ~58.0.0`)
- React Native **0.88.0**
- React **19.3.0**
- Minimum iOS **16.4** (Expo SDK 58 baseline)
- Node.js **22.13+** recommended by Expo SDK 58

Expo's SDK 58 compatibility table and release notes: https://docs.expo.dev/versions/v58.0.0/ and https://expo.dev/changelog/sdk-58.

## What's included

- Native iOS screens: Home, Shop, Cart, Account / sign-in, Checkout.
- Search and category filters for the source catalogue.
- Product imagery copied from the original repository.
- Firebase Authentication using React Native AsyncStorage persistence.
- Firebase Realtime Database cart sync and order creation.
- Supabase catalogue read, with Firebase and built-in catalogue fallbacks.
- Guest cart saved locally.
- Payment-on-delivery order creation.

## Setup

1. Install Node.js 22.13 or later and Xcode 26.4 or later.
2. Extract this project and run `npm install`.
3. Copy `.env.example` to `.env` and fill in the Firebase and Supabase **public client** settings from the existing web project's environment. Do not add Firebase service-account JSON, Supabase service-role keys, PayPal secrets, or PayFast merchant keys to this mobile app.
4. Run `npx expo install --fix` to align Expo packages with SDK 58, then `npx expo-doctor`.
5. Run `npx expo prebuild -p ios` and `npx expo run:ios` (requires macOS + Xcode), or run `npx expo start --dev-client` with an SDK 58 development build installed.

## Backend compatibility and payment notes

The original project has Firebase Realtime Database and Supabase integration. The native app uses those same services directly. The original `/api/*` server functions are not bundled into this mobile app; deploy them separately and set `EXPO_PUBLIC_API_BASE_URL` if/when mobile API calls are added.

The website's PayPal implementation relies on the browser PayPal JS SDK and client-side capture. Its PayFast implementation submits an HTML form. Those flows are browser-specific and have deliberately not been faked in React Native. The native checkout currently places unpaid payment-on-delivery orders. To activate PayPal, add server-side PayPal create-order and capture endpoints and open the returned approval URL with Expo WebBrowser / a deep-link return. To activate PayFast, add a server-created hosted checkout URL or a supported mobile handoff. Never put payment secrets in `EXPO_PUBLIC_*` variables.

## Important backend configuration

- Firebase Authentication must have Email/Password enabled.
- Firebase Realtime Database rules must allow authenticated users to read/write their own `users/{uid}/cart` and create valid orders under `orders/`, matching the original web project's `database.rules.json`.
- Supabase product reads depend on the existing `products` table and public approved-product RLS policy.
- Product images in this app use the bundled original images as local assets. Products with remote image URLs can be wired to React Native's `Image` remote URI source if your catalogue uses them.

## Project structure

```
App.js                 Native navigation and screens
src/backend.js         Firebase + Supabase setup and data functions
src/catalog.js         Original built-in 29-product catalogue
assets/images/         Product images copied from the web project
app.json               Expo / iOS configuration
.env.example           Public app configuration template
```
