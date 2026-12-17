import type { AuthChangeEvent, Session, SupabaseClient, User } from '@supabase/supabase-js';
import { requireSupabase, supabase } from '../../lib/supabase';

export async function getSession(client: SupabaseClient = requireSupabase()): Promise<Session | null> {
  const { data, error } = await client.auth.getSession();
  if (error) {
    throw error;
  }
  return data.session;
}

export async function signInAnonymously(
  client: SupabaseClient = requireSupabase(),
): Promise<User> {
  const { data, error } = await client.auth.signInAnonymously();
  if (error || !data.user) {
    throw error ?? new Error('Could not create anonymous session.');
  }
  return data.user;
}

export async function checkIsAdmin(
  userId: string,
  client: SupabaseClient = requireSupabase(),
): Promise<boolean> {
  const { data, error } = await client
    .from('admin_users')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    return false;
  }
  return Boolean(data);
}

export async function signInAdmin(
  email: string,
  password: string,
  client: SupabaseClient = requireSupabase(),
): Promise<User> {
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    throw error ?? new Error('Invalid email or password.');
  }

  const isAdmin = await checkIsAdmin(data.user.id, client);
  if (!isAdmin) {
    await client.auth.signOut();
    throw new Error('This account does not have administrator privileges.');
  }

  return data.user;
}

export async function signOut(client: SupabaseClient | null = supabase): Promise<void> {
  if (!client) {
    return;
  }
  const { error } = await client.auth.signOut();
  if (error) {
    throw error;
  }
}

export function onAuthStateChange(
  callback: (event: AuthChangeEvent, session: Session | null) => void,
  client: SupabaseClient | null = supabase,
): () => void {
  if (!client) {
    return () => {};
  }
  const { data } = client.auth.onAuthStateChange(callback);
  return () => data.subscription.unsubscribe();
}
