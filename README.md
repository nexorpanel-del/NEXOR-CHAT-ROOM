# NEXOR CHAT ROOM

Premium real-time community chat built with React, Vite and Supabase.

## Website
https://nexorpanel-del.github.io/NEXOR-CHAT-ROOM/

## Backend
The website and Android client share the same Supabase project:
- Supabase Auth email/password
- Profiles, role, blue verification and VIP expiry
- Public chat rooms and private VIP LOUNGE
- Messages, replies, edits, moderation and online presence
- Row Level Security protects owner controls and VIP-only room access

## Android / Sketchware Pro
See [Android integration guide](docs/ANDROID_INTEGRATION.md) for a Java 7-compatible REST bridge using the same Auth and database. Do not put a service-role key in the APK.

## Local development
1. Install Node.js 24+
2. `npm install`
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (or the public publishable key) in your local environment.
4. `npm run dev`
5. `npm run build`

Never expose a Supabase service-role or secret key in client-side code.
