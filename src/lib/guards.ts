import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';

export async function requireAuth() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/sign-in');
  }

  return user;
}

export async function requireStaff() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/sign-in');
  }

  const { data: membership } = await supabase
    .from('class_members')
    .select('role')
    .eq('user_id', user.id)
    .single();

  if (membership?.role !== 'staff') {
    redirect('/');
  }

  return user;
}
