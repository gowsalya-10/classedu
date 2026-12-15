export const DEFAULT_ALLOWED_EMAIL_DOMAIN = 'sece.ac.in';

/**
 * Validates that an email address belongs to the exact configured college domain.
 * Case and surrounding whitespace are normalized, and an optional leading `@` on
 * `allowedDomain` is ignored. If `allowedDomain` is empty/whitespace, all
 * domains are allowed.
 */
export function isAllowedEmailDomain(
  email: string,
  allowedDomain?: string | null
): boolean {
  const normalizedAllowed = (allowedDomain ?? '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
  if (!normalizedAllowed) return true; // Allow all if no domain restriction

  const emailDomain = getDomainFromEmail(email).trim().toLowerCase();
  if (!emailDomain) return false;

  return emailDomain === normalizedAllowed;
}

export function getDomainFromEmail(email: string): string {
  const trimmed = email.trim();
  const parts = trimmed.split('@');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return '';
  return parts[1];
}

/**
 * Validates a post-auth `next` redirect target so it can only resolve to a
 * relative path on the app's own origin. Rejects external URLs,
 * protocol-relative URLs (e.g. `//example.com`), backslash tricks (`/\example.com`),
 * and control characters, falling back to `/`.
 */
export function getSafeRedirectPath(
  next: string | null | undefined,
  origin = 'http://localhost'
): string {
  if (!next) return '/';

  const trimmed = next.trim();
  if (
    !trimmed ||
    /[\x00-\x1f\x7f]/.test(trimmed) ||
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\')
  ) {
    return '/';
  }

  try {
    const base = new URL(origin);
    const resolved = new URL(trimmed, base);
    if (resolved.origin !== base.origin || resolved.pathname.startsWith('//')) {
      return '/';
    }
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return '/';
  }
}
