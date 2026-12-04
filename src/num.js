/** "1.234,56" | "1234,5" | "1.500" | "1234.56" | 1234.56 → número */
export function num(v) {
  if (typeof v === 'number') return v;
  v = String(v ?? '').trim();
  if (!v || v === '-') return 0;
  if (/,\d{1,2}$/.test(v) || /\.\d{3}(\.|,|$)/.test(v)) v = v.replace(/\./g, '').replace(',', '.');
  return parseFloat(v.replace(/[^\d.\-]/g, '')) || 0;
}
