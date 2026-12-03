import { test, expect } from '@playwright/test';

// Unauthenticated visitors are redirected to the sign-in page.
// The home page requires authentication (see src/app/page.tsx).
test('unauthenticated visit to / redirects to sign-in', async ({ page }) => {
  await page.goto('/');

  // Should land on the sign-in page (middleware + page-level redirect)
  await expect(page).toHaveURL(/\/auth\/sign-in/);
  await expect(page).toHaveTitle(/ClassEdu/);
  await expect(page.getByRole('heading', { name: 'Sign in to ClassEdu' })).toBeVisible();
});

test('sign-in page renders the Google sign-in button', async ({ page }) => {
  await page.goto('/auth/sign-in');

  await expect(page).toHaveTitle(/ClassEdu/);
  await expect(page.getByRole('heading', { name: 'Sign in to ClassEdu' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Sign in with Google/i })).toBeVisible();
});
