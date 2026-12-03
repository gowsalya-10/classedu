import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockGetClaims = vi.fn();

vi.mock('@supabase/ssr', () => ({
  createServerClient: vi.fn(() => ({
    auth: {
      getClaims: mockGetClaims,
    },
  })),
  parseCookieHeader: vi.fn(() => []),
}));

import { updateSession } from '@/lib/supabase/route-handler';

describe('updateSession proxy guard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
  });

  it('redirects signed-out users on protected routes to /auth/sign-in', async () => {
    mockGetClaims.mockResolvedValue({ data: null });

    const req = new NextRequest('https://app.college.edu/announcements');
    const res = await updateSession(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://app.college.edu/auth/sign-in');
  });

  it('redirects signed-out users on /admin to /auth/sign-in', async () => {
    mockGetClaims.mockResolvedValue({ data: { claims: null } });

    const req = new NextRequest('https://app.college.edu/admin');
    const res = await updateSession(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://app.college.edu/auth/sign-in');
  });

  it('allows signed-out users on /auth/* routes', async () => {
    mockGetClaims.mockResolvedValue({ data: null });

    const req = new NextRequest('https://app.college.edu/auth/callback?code=123');
    const res = await updateSession(req);

    expect(res.status).toBe(200);
  });

  it('allows signed-in users through on protected routes', async () => {
    mockGetClaims.mockResolvedValue({
      data: { claims: { sub: 'user-1', email: 'student@college.edu' } },
    });

    const req = new NextRequest('https://app.college.edu/announcements');
    const res = await updateSession(req);

    expect(res.status).toBe(200);
  });
});
