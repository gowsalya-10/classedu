import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  DEFAULT_ALLOWED_EMAIL_DOMAIN,
  getSafeRedirectPath,
  isAllowedEmailDomain,
} from '@/lib/auth';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const safeNext = getSafeRedirectPath(
    requestUrl.searchParams.get('next'),
    requestUrl.origin
  );

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      return NextResponse.redirect(
        `${requestUrl.origin}/auth/sign-in?error=${encodeURIComponent(error.message)}`
      );
    }

    if (data.user) {
      const email = data.user.email ?? '';
      const allowedDomain =
        process.env.ALLOWED_EMAIL_DOMAIN || DEFAULT_ALLOWED_EMAIL_DOMAIN;

      // Validate email domain on the server
      if (!email || !isAllowedEmailDomain(email, allowedDomain)) {
        // Sign out the user since their domain is not allowed
        await supabase.auth.signOut();
        return NextResponse.redirect(
          `${requestUrl.origin}/auth/sign-in?error=${encodeURIComponent(
            `Your email domain is not allowed. Please use your college email address.`
          )}`
        );
      }

      // Handle join logic - check for invites or add to default class
      await handleJoinLogic(data.user.id, email);
    }
  }

  // Redirect to the validated local path or home
  return NextResponse.redirect(`${requestUrl.origin}${safeNext}`);
}

async function handleJoinLogic(userId: string, email: string) {
  const adminSupabase = createAdminClient();

  // Check if there's a pending invite for this email
  const { data: invites } = await adminSupabase
    .from('invites')
    .select('*')
    .eq('email', email)
    .is('accepted_at', null);

  if (invites && invites.length > 0) {
    // Apply the invite(s)
    for (const invite of invites) {
      const { error } = await adminSupabase.from('class_members').insert({
        class_id: invite.class_id,
        user_id: userId,
        role: invite.role,
      });

      if (!error) {
        // Mark the invite as accepted
        await adminSupabase
          .from('invites')
          .update({ accepted_at: new Date().toISOString() })
          .eq('id', invite.id);
      }
    }
  } else {
    // No invite, add to default class as student
    const { data: defaultClass } = await adminSupabase
      .from('classes')
      .select('id')
      .eq('id', '00000000-0000-0000-0000-000000000001')
      .single();

    if (defaultClass) {
      // Check if user is already a member
      const { data: existingMember } = await adminSupabase
        .from('class_members')
        .select('*')
        .eq('class_id', defaultClass.id)
        .eq('user_id', userId)
        .single();

      if (!existingMember) {
        await adminSupabase.from('class_members').insert({
          class_id: defaultClass.id,
          user_id: userId,
          role: 'student',
        });
      }
    }
  }
}
