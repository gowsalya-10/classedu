import { createClient } from '@/lib/supabase/server';

export type Role = 'staff' | 'representative' | 'student';

export interface Membership {
  class_id: string;
  user_id: string;
  role: Role;
  created_at: string;
}

export async function getCurrentMembership(): Promise<Membership | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data: membership } = await supabase
    .from('class_members')
    .select('*')
    .eq('user_id', user.id)
    .single();

  return membership as Membership | null;
}

export async function isStaff(): Promise<boolean> {
  const membership = await getCurrentMembership();
  return membership?.role === 'staff';
}

export async function isRepresentative(): Promise<boolean> {
  const membership = await getCurrentMembership();
  return membership?.role === 'representative';
}

export async function isStudent(): Promise<boolean> {
  const membership = await getCurrentMembership();
  return membership?.role === 'student';
}
