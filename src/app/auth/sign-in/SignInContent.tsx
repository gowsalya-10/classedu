'use client';

import { createClient } from '@/lib/supabase/client';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { DEFAULT_ALLOWED_EMAIL_DOMAIN } from '@/lib/auth';

export default function SignInContent() {
  const searchParams = useSearchParams();
  const urlError = searchParams.get('error');
  const [loading, setLoading] = useState(false);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);

  // Show redirect error from the auth callback, or any error that occurred
  // during the sign-in attempt.
  const error = runtimeError ?? (urlError ? decodeURIComponent(urlError) : null);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setRuntimeError(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          // This is a hint to Google, but we still validate on the server
          queryParams: {
            hd:
              process.env.NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN ||
              DEFAULT_ALLOWED_EMAIL_DOMAIN,
          },
        },
      });

      if (error) throw error;
    } catch (err) {
      setRuntimeError(err instanceof Error ? err.message : 'Failed to sign in');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <h1 className="text-3xl font-bold">Sign in to ClassEdu</h1>
          <p className="mt-2 text-muted-foreground">
            Use your college email to sign in
          </p>
        </div>

        <div className="space-y-4">
          <button
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 border border-input rounded-lg bg-background hover:bg-accent hover:text-accent-foreground transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="currentColor"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="currentColor"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="currentColor"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            {loading ? 'Signing in...' : 'Sign in with Google'}
          </button>

          {error && (
            <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-lg">
              {error}
            </div>
          )}

          <p className="text-sm text-muted-foreground text-center">
            Only college email addresses are allowed
          </p>
        </div>
      </div>
    </div>
  );
}
