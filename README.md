# SMS Verify Hub

SMS Verify Hub is a working MVP for a temporary SMS verification app. It is built to support a HeroSMS affiliate application before HeroSMS API credentials are available.

## Apps

- `apps/api`: Node.js TypeScript backend with a local SMS provider and HeroSMS provider adapter.
- `apps/mobile`: Expo React Native app for Android-ready mobile UX and web preview.
- `apps/web`: Public landing page for the product and affiliate application materials.

## Run Locally

Use `npm.cmd` on this Windows machine because PowerShell blocks `npm.ps1`.

```powershell
npm.cmd install
npm.cmd run dev:api
npm.cmd run dev:web
npm.cmd --workspace apps/mobile run export:web
npm.cmd --workspace apps/mobile run preview:web
```

The backend defaults to `http://localhost:4000`. The stable mobile web preview runs at `http://127.0.0.1:8090` after `export:web` and `preview:web`.

Expo dev server (`npm.cmd run dev:mobile`, usually port `8081`) is useful for mobile development, but if it shows a blank page on Windows, use the static preview flow above.

The API stores wallet, activation history, and admin users in `data/state.json` by default. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` for the seeded backend admin account. Set `EXPO_PUBLIC_ADMIN_EMAIL` and `EXPO_PUBLIC_ADMIN_PASSWORD` to require sign-in for the mobile app; without both values, the mobile app opens with a local admin session for quick previews.

## Provider Mode

The app uses a local provider by default. It returns countries, services, phone numbers, activation states, and OTP codes after a short delay. The HeroSMS adapter exists at `apps/api/src/providers/heroSmsProvider.ts` and intentionally throws `HeroSMS provider not configured` until real credentials and API documentation are added.

## Compliance Positioning

Visible copy intentionally frames the product as a temporary second number for legitimate verification. It avoids claims about bypassing verification, fraudulent accounts, spam, or mass registration.

## Render Deployment

This repo includes `render.yaml` for Render Blueprint deploys:

- `sms-hub-api`: Node/Express API in local provider mode.
- `sms-hub-web`: public landing page.
- `sms-hub-mobile`: Expo web app wired to the deployed API URL.

In Render, create a new Blueprint from `https://github.com/luanewb/sms-hub`
and select the `main` branch. Render will create the API and both static sites.
