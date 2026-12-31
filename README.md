# NEXOR CHAT

A Persian RTL messenger web client and Android REST/Realtime bridge backed by one Supabase project.

## Live deployment

- GitHub repository: https://github.com/nexorpanel-del/NEXOR-CHAT-ROOM
- GitHub Pages: https://nexorpanel-del.github.io/NEXOR-CHAT-ROOM/
- Supabase project URL: https://xupptsvdkrwzggptsqlv.supabase.co

## Stack

- React 18 + TypeScript + Vite
- Tailwind CSS 3
- Supabase Auth, PostgreSQL, RLS, Realtime and Storage
- Android Java 7 REST bridge + OkHttp WebSocket bridge

## Features wired to Supabase

- Phone OTP sign-in flow in the web app
- User profiles, handles, profile images, blue verification and VIP expiry
- Private one-to-one conversations
- Public/private groups and channels
- Hashed, expiring invitation tokens
- Realtime messages and membership changes
- Private attachment storage and public avatars
- Online heartbeat
- Owner panel: verification, VIP, bans, reports and audit history
- Java 7 API helper for the same Auth, REST tables, Storage and Realtime backend

## Supabase setup still required

Phone OTP is a real provider-backed flow; it does not generate fake codes. In Supabase Dashboard:

1. Open Authentication → Sign In / Providers → Phone and enable phone sign-in.
2. Configure an SMS provider (Twilio, MessageBird, Vonage, or another provider Supabase supports) and its credentials.
3. Set SMS OTP expiry/rate limits and CAPTCHA/rate protections for production.
4. Confirm the correct countries/phone-number format are allowed.
5. Test with a phone number you control.

The existing owner account was placed in public.admin_roles as the single owner. That Auth user currently has no confirmed phone. Use the temporary legacy sign-in path on the website, then the Profile → connect phone panel to verify a number on the same account before signing out. This preserves the owner's Auth UUID. Do not create a separate phone account for the owner. Do not change roles by directly editing profiles.role; owner RPCs check the protected owner registry.

## Local web development

Requires Node.js 24+.

```bash
npm install
cp .env.example .env
npm run dev
npm run build
```

Only the public publishable key is used by browser and APK clients. Never put a Supabase service_role, secret key, database password, SMS provider secret, or private key in this repository.

## GitHub Pages

The existing Actions workflow builds the Vite app using:
- VITE_SUPABASE_URL
- VITE_SUPABASE_PUBLISHABLE_KEY

The workflow publishes the Vite dist directory. Push to main and check Actions → Deploy NEXOR Chat Room to GitHub Pages. The first page load uses the repository base path /NEXOR-CHAT-ROOM/.

## Android APK download

The site includes a "دانلود APK" link to the latest Android package hosted in GitHub Releases.

- Capacitor config: `capacitor.config.ts`
- APK build workflow: `.github/workflows/build-apk.yml`
- Release asset URL: https://github.com/nexorpanel-del/NEXOR-CHAT-ROOM/releases/latest/download/NEXOR-CHAT.apk
- To trigger a build manually: GitHub → Actions → Build NEXOR CHAT APK → Run workflow.
- A push to main affecting app files also triggers a new APK build and updates the `apk-latest` release asset.
- GitHub Actions builds a debug-signed APK for easy sideloading. It is not a Play Store production-signed bundle.

The APK wraps the same React client and uses the existing Supabase project. It does not include Supabase service secrets or create a separate backend.

## Android

Read docs/ANDROID_INTEGRATION.md. The API class uses Java 7 syntax and Android Keystore AES-GCM session persistence on Android 6+. For live updates, add OkHttp 3.14.9 and wire the Realtime callbacks to your Sketchware adapter/UI.

## Security notes

- All new messaging tables have RLS enabled.
- Private message reads are restricted to conversation members.
- Private groups/channels require membership; invite tokens are stored as SHA-256 hashes.
- Private attachments use a private Storage bucket and membership-scoped policies.
- Owner-only operations use SECURITY DEFINER RPCs that independently verify the signed-in user against admin_roles.
- Do not confuse a GitHub Pages static site with a backend. Supabase supplies the backend and continues to run independently.
- The owner panel and real SMS delivery are only fully functional after the provider/account setup above is completed and tested.
