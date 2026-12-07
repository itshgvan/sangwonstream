import { createClient } from '@supabase/supabase-js';

// Trình duyệt KHÔNG biết URL hay key của Supabase.
// Mọi request đi qua /api/sb (Netlify Function), nơi key được gắn từ biến môi trường phía server.
export const API = location.origin + '/api/sb';
export const sb = createClient(API, 'proxy', {
  auth: { storageKey: 'sangwon-auth', persistSession: true, autoRefreshToken: true }
});
