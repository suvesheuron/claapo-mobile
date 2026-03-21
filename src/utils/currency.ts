export function formatPaise(paise: number | null | undefined): string {
  if (paise == null) return '\u2014';
  return (paise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
}
