import { defineConfig, loadEnv } from 'vite';

// Khi chạy local (npm run dev), proxy /api/sb sang Supabase giống như Netlify Function.
// Đọc SUPABASE_URL / SUPABASE_ANON_KEY từ file .env.local (không có tiền tố VITE_ nên không lọt vào bundle).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    server: {
      proxy: {
        '/api/sb': {
          target: env.SUPABASE_URL || 'http://localhost',
          changeOrigin: true,
          rewrite: p => p.replace(/^\/api\/sb/, ''),
          configure: proxy => proxy.on('proxyReq', pr => {
            pr.setHeader('apikey', env.SUPABASE_ANON_KEY || '');
            const a = pr.getHeader('authorization');
            if (!a || a === 'Bearer proxy') pr.setHeader('authorization', 'Bearer ' + (env.SUPABASE_ANON_KEY || ''));
          })
        }
      }
    }
  };
});
