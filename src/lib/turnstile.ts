/** The registration form's Turnstile action; the server refuses tokens minted for any other. */
export const TURNSTILE_ACTION = 'register';

/**
 * Public site key of the Mirror Academy widget (public by design, safe in code).
 * NEXT_PUBLIC_TURNSTILE_SITE_KEY overrides it. Local development skips the widget,
 * since the widget only works on its registered hostnames.
 */
export const TURNSTILE_SITE_KEY =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ||
  (process.env.NODE_ENV === 'production' ? '0x4AAAAAAGczTKMbrHSHso-O' : '');
