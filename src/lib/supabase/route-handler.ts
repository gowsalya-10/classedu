import { createServerClient, parseCookieHeader } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function updateSession(request: NextRequest) {
  const response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return parseCookieHeader(request.headers.get('Cookie') ?? '');
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set({
              name,
              value,
              ...options,
            });
          });
        },
      },
    }
  );

  // Refresh the session if necessary and redirect signed-out users away from
  // protected routes while keeping /auth/* public.
  const { data } = await supabase.auth.getClaims();
  const pathname = request.nextUrl.pathname;
  const isPublicAuthRoute = pathname === '/auth' || pathname.startsWith('/auth/');

  if (!data?.claims && !isPublicAuthRoute) {
    const signInUrl = request.nextUrl.clone();
    signInUrl.pathname = '/auth/sign-in';
    signInUrl.search = '';
    return NextResponse.redirect(signInUrl);
  }

  return response;
}
