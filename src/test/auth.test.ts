import { describe, it, expect } from 'vitest';
import {
  DEFAULT_ALLOWED_EMAIL_DOMAIN,
  isAllowedEmailDomain,
  getDomainFromEmail,
  getSafeRedirectPath,
} from '@/lib/auth';

describe('isAllowedEmailDomain', () => {
  it('allows only the configured SECE email domain', () => {
    expect(DEFAULT_ALLOWED_EMAIL_DOMAIN).toBe('sece.ac.in');
    expect(
      isAllowedEmailDomain('student@sece.ac.in', DEFAULT_ALLOWED_EMAIL_DOMAIN)
    ).toBe(true);
    expect(
      isAllowedEmailDomain('student@other.ac.in', DEFAULT_ALLOWED_EMAIL_DOMAIN)
    ).toBe(false);
    expect(
      isAllowedEmailDomain('student@cs.sece.ac.in', DEFAULT_ALLOWED_EMAIL_DOMAIN)
    ).toBe(false);
  });

  it('allows any email when allowedDomain is empty or whitespace', () => {
    expect(isAllowedEmailDomain('anyone@anywhere.com', '')).toBe(true);
    expect(isAllowedEmailDomain('anyone@anywhere.com', '   ')).toBe(true);
    expect(isAllowedEmailDomain('anyone@anywhere.com', undefined)).toBe(true);
  });

  it('allows an email matching the exact allowed domain', () => {
    expect(isAllowedEmailDomain('student@college.edu', 'college.edu')).toBe(true);
  });

  it('handles a leading @ in allowedDomain', () => {
    expect(isAllowedEmailDomain('student@college.edu', '@college.edu')).toBe(true);
    expect(isAllowedEmailDomain('student@evilcollege.edu', '@college.edu')).toBe(false);
  });

  it('normalizes case and surrounding whitespace', () => {
    expect(isAllowedEmailDomain('  Student@COLLEGE.EDU  ', '  @College.Edu  ')).toBe(true);
    expect(isAllowedEmailDomain('student@college.edu', ' COLLEGE.EDU ')).toBe(true);
  });

  it('rejects lookalike domains and subdomain spoofing', () => {
    expect(isAllowedEmailDomain('attacker@evilcollege.edu', 'college.edu')).toBe(false);
    expect(isAllowedEmailDomain('attacker@college.edu.evil.com', 'college.edu')).toBe(false);
    expect(isAllowedEmailDomain('user@cs.college.edu', 'college.edu')).toBe(false);
    expect(isAllowedEmailDomain('student@gmail.com', 'college.edu')).toBe(false);
  });

  it('rejects emails whose local part contains the domain or malformed emails', () => {
    expect(isAllowedEmailDomain('college.edu@otherschool.com', 'college.edu')).toBe(false);
    expect(isAllowedEmailDomain('notanemail', 'college.edu')).toBe(false);
    expect(isAllowedEmailDomain('@college.edu', 'college.edu')).toBe(false);
    expect(isAllowedEmailDomain('', 'college.edu')).toBe(false);
  });
});

describe('getDomainFromEmail', () => {
  it('returns the domain part of a valid email', () => {
    expect(getDomainFromEmail('user@college.edu')).toBe('college.edu');
    expect(getDomainFromEmail('  user@college.edu  ')).toBe('college.edu');
  });

  it('returns empty string for invalid emails', () => {
    expect(getDomainFromEmail('notanemail')).toBe('');
    expect(getDomainFromEmail('a@b@c')).toBe('');
    expect(getDomainFromEmail('@college.edu')).toBe('');
    expect(getDomainFromEmail('user@')).toBe('');
    expect(getDomainFromEmail('')).toBe('');
  });
});

describe('getSafeRedirectPath', () => {
  it('accepts valid local paths on the same origin', () => {
    expect(getSafeRedirectPath('/', 'https://app.college.edu')).toBe('/');
    expect(getSafeRedirectPath('/announcements', 'https://app.college.edu')).toBe(
      '/announcements'
    );
    expect(
      getSafeRedirectPath('/announcements?cat=careers#top', 'https://app.college.edu')
    ).toBe('/announcements?cat=careers#top');
    expect(getSafeRedirectPath('  /admin  ', 'https://app.college.edu')).toBe('/admin');
  });

  it('defaults to / for missing or empty values', () => {
    expect(getSafeRedirectPath(null, 'https://app.college.edu')).toBe('/');
    expect(getSafeRedirectPath(undefined, 'https://app.college.edu')).toBe('/');
    expect(getSafeRedirectPath('', 'https://app.college.edu')).toBe('/');
    expect(getSafeRedirectPath('   ', 'https://app.college.edu')).toBe('/');
  });

  it('rejects external URLs and protocol-relative redirects', () => {
    expect(getSafeRedirectPath('https://evil.com/phish', 'https://app.college.edu')).toBe('/');
    expect(getSafeRedirectPath('http://evil.com', 'https://app.college.edu')).toBe('/');
    expect(getSafeRedirectPath('//example.com', 'https://app.college.edu')).toBe('/');
    expect(getSafeRedirectPath('///example.com', 'https://app.college.edu')).toBe('/');
    expect(getSafeRedirectPath('/\\example.com', 'https://app.college.edu')).toBe('/');
    expect(getSafeRedirectPath('javascript:alert(1)', 'https://app.college.edu')).toBe('/');
  });
});
