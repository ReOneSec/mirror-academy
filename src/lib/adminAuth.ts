import type { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/**
 * Who may use admin. Signing in is not enough: the account's email must be on this list.
 * Set ADMIN_EMAILS in Vercel (comma separated) to change it; the owner's address is the default.
 */
export function adminEmails(): string[] {
  const raw = process.env.ADMIN_EMAILS || 'mirrorexams@gmail.com';
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string | null | undefined): boolean {
  return Boolean(email) && adminEmails().includes(String(email).toLowerCase());
}

/** The signed-in admin, or null for anyone signed out or not on the admin list. */
export async function getAuthenticatedUser(request: NextRequest) {
  const user = await getSignedInUser(request);
  // A confirmed email only, so nobody can claim an address on the list by signing up with it.
  return user && user.email_confirmed_at && isAdminEmail(user.email) ? user : null;
}

async function getSignedInUser(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) return user;

    const authHeader = request.headers.get('Authorization');
    if (authHeader?.startsWith('Bearer ')) {
      const {
        data: { user: bearerUser },
      } = await supabase.auth.getUser(authHeader.slice(7).trim());
      if (bearerUser) return bearerUser;
    }
    return null;
  } catch (err) {
    console.error('Auth verification error:', err);
    return null;
  }
}
