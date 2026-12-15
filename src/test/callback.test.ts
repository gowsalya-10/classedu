import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(),
}));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn(),
}));

import { GET } from '@/app/auth/callback/route';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

function setupMocks(email = 'student@college.edu') {
  const supabase = {
    auth: {
      exchangeCodeForSession: vi.fn().mockResolvedValue({
        data: { user: { id: 'user-1', email } },
        error: null,
      }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
    },
  };

  const queryBuilder = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockResolvedValue({ data: [], error: null }),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
  };

  const adminSupabase = {
    from: vi.fn().mockReturnValue(queryBuilder),
  };

  (createClient as ReturnType<typeof vi.fn>).mockResolvedValue(supabase);
  (createAdminClient as ReturnType<typeof vi.fn>).mockReturnValue(adminSupabase);

  return { supabase, adminSupabase };
}

describe('GET /auth/callback', () => {
  const originalAllowedDomain = process.env.ALLOWED_EMAIL_DOMAIN;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.ALLOWED_EMAIL_DOMAIN = 'college.edu';
  });

  afterEach(() => {
    process.env.ALLOWED_EMAIL_DOMAIN = originalAllowedDomain;
  });

  it('redirects to a valid local next path on same origin', async () => {
    setupMocks('student@college.edu');
    const req = new Request(
      'https://app.college.edu/auth/callback?code=abc&next=%2Fannouncements%3Ftab%3Dcareers'
    );
    const res = await GET(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'https://app.college.edu/announcements?tab=careers'
    );
  });

  it('rejects external redirect URLs and falls back to /', async () => {
    setupMocks('student@college.edu');
    const req = new Request(
      'https://app.college.edu/auth/callback?code=abc&next=https%3A%2F%2Fevil.com%2Fsteal'
    );
    const res = await GET(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://app.college.edu/');
  });

  it('rejects protocol-relative redirects such as //example.com', async () => {
    setupMocks('student@college.edu');
    const req = new Request(
      'https://app.college.edu/auth/callback?code=abc&next=%2F%2Fexample.com'
    );
    const res = await GET(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://app.college.edu/');
  });

  it('signs out and redirects with error for lookalike email domains', async () => {
    const { supabase } = setupMocks('attacker@evilcollege.edu');
    const req = new Request(
      'https://app.college.edu/auth/callback?code=abc&next=%2Fadmin'
    );
    const res = await GET(req);
    expect(supabase.auth.signOut).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toMatch(
      /^https:\/\/app\.college\.edu\/auth\/sign-in\?error=/
    );
  });
});
