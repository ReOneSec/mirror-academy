import type { NextRequest } from 'next/server';

/** The visitor's IP. On Vercel, x-vercel-forwarded-for and x-real-ip are set by Vercel itself. */
export function clientIp(request: NextRequest): string {
  const first = (v: string | null) => v?.split(',')[0]?.trim() || '';
  return (
    first(request.headers.get('x-vercel-forwarded-for')) ||
    first(request.headers.get('x-real-ip')) ||
    first(request.headers.get('x-forwarded-for')) ||
    'unknown'
  );
}

// Used only when the database counter can't be reached (migration 010 not run, or Supabase down).
const memory = new Map<string, { count: number; resetAt: number }>();
function memoryHit(key: string, limit: number, windowSeconds: number): boolean {
  const now = Date.now();
  const entry = memory.get(key);
  if (!entry || now > entry.resetAt) {
    memory.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return true;
  }
  entry.count++;
  return entry.count <= limit;
}

/**
 * True when this request is within the limit. Counts are kept in Supabase (migration 010),
 * so they hold across deploys and server instances.
 */
export async function allowRequest(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && serviceKey) {
    try {
      const { createClient } = await import('@supabase/supabase-js');
      const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const { data, error } = await supabase.rpc('hit_rate_limit', {
        p_key: key,
        p_limit: limit,
        p_window_seconds: windowSeconds,
      });
      if (!error && typeof data === 'boolean') return data;
    } catch {
      // fall through to the in-memory counter
    }
  }
  return memoryHit(key, limit, windowSeconds);
}
