import { createClient } from '@supabase/supabase-js';

// The publishable key is public by design. RLS policies protect database access.
const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL ||
  'https://xupptsvdkrwzggptsqlv.supabase.co';

const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_DpjffyB-OVh7KmqCArAJiA_4mjMq3lS';

if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY.startsWith('sb_publishable_')) {
  throw new Error('NEXOR CHAT configuration error: Supabase URL or publishable key is missing.');
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storage: window.localStorage
  },
  realtime: {
    params: { eventsPerSecond: 10 }
  }
});
