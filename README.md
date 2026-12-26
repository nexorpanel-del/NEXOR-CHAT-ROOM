# NEXOR CHAT ROOM
React + Vite + Supabase Auth and Realtime chat.

1. Copy .env.example to .env and set Supabase URL and publishable/anon key.
2. npm install
3. npm run dev
4. npm run build

Tables expected: profiles (id, username, is_admin, is_verified, is_vip), messages (id, user_id, content, created_at). Enable Realtime on messages and secure RLS policies. Never expose service_role key in client code. Deploy on Vercel/Netlify and set both env vars there.
