/**
 * Indian mobile numbers as 10 digits. Autofill and paste often bring +91, 91 or a leading 0
 * ("+91 97324 24300", "09732424300"); those are dropped instead of cutting the number short.
 */
export function normalizeMobile(raw: string): string {
  let d = (raw ?? '').replace(/\D/g, '');
  if (d.length > 10 && d.startsWith('91')) d = d.slice(2);
  if (d.length > 10 && d.startsWith('0')) d = d.slice(1);
  return d.slice(0, 10);
}

export function isValidMobile(raw: string): boolean {
  return /^[6-9]\d{9}$/.test(normalizeMobile(raw));
}
