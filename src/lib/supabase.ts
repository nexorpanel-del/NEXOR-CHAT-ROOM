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

// Some embedded Android WebViews can deny localStorage access before React mounts.
// Use persistent storage when available and a memory fallback when it is blocked.
const authStorage = (() => {
  const memory = new Map<string, string>();
  const fallback = {
    getItem: (key: string) => memory.has(key) ? memory.get(key)! : null,
    setItem: (key: string, value: string) => { memory.set(key, value); },
    removeItem: (key: string) => { memory.delete(key); }
  };
  try {
    if (typeof window === 'undefined') return fallback;
    const storage = window.localStorage;
    const probe = '__nexor_auth_storage_test__';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    return fallback;
  }
})();

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storage: authStorage
  },
  realtime: {
    params: { eventsPerSecond: 10 }
  }
});
