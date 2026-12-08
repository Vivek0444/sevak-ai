'use client';

// Moderation login uses real Supabase accounts. Whether someone is an admin is decided in
// the database (the `admins` table + is_admin() from migration 009), so nothing secret
// lives in the website or app code, and the database itself refuses non-admin edits.

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from './supabase';

export async function signInAdmin(email: string, password: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) return error.message === 'Invalid login credentials' ? 'Wrong email or password.' : error.message;

  if (!(await isAdmin())) {
    await supabase.auth.signOut();
    return 'This account is not an admin. Ask the project owner to add it (see README → Admin login).';
  }
  return null;
}

export async function isAdmin(): Promise<boolean> {
  const { data: session } = await supabase.auth.getSession();
  if (!session.session) return false;
  const { data, error } = await supabase.rpc('is_admin');
  return !error && data === true;
}

export async function signOutAdmin() {
  await supabase.auth.signOut();
}

/** Redirects to /login unless the signed-in user is an admin. Returns true once confirmed.
 *  Pass enabled=false to skip the check (the read-only dashboard preview). */
export function useAdminGuard(enabled = true): boolean {
  const router = useRouter();
  const [ok, setOk] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    isAdmin().then((admin) => {
      if (cancelled) return;
      if (admin) setOk(true);
      else router.replace('/login');
    });
    return () => {
      cancelled = true;
    };
  }, [router, enabled]);

  return ok;
}
