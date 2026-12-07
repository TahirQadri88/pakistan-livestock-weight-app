// One mobile-number rule shared by the app and the Worker (worker/src/index.js imports this file).
// Pakistan: 11 digits 03XXXXXXXXX, shown as "03XX XXXXXXX". Any other country: "+" and 8 to 15 digits, never starting 92.
// normalizeMobile(cc, text): cc is the chosen country code ("92", "971", ... or "" for other); a number written with + or 00 ignores cc.
// Returns { n, mobile } (n is what the server matches on) or null.
export function normalizeMobile(cc, text) {
  const d = String(text ?? '').replace(/[\s\-.()]/g, '');
  const canon = digits => {
    const pk = /^92(3\d{9})$/.exec(digits);
    if (pk) return { n: '0' + pk[1], mobile: `0${pk[1].slice(0, 3)} ${pk[1].slice(3)}` };
    return /^[1-9]\d{7,14}$/.test(digits) && !digits.startsWith('92') ? { n: '+' + digits, mobile: '+' + digits } : null;
  };
  if (d.startsWith('+') || d.startsWith('00')) { const x = d.replace(/^\+|^00/, ''); return /^\d+$/.test(x) ? canon(x) : null; }
  if (!/^\d+$/.test(d)) return null;
  if (cc === '92') { const x = /^0?(3\d{9})$/.exec(d) || /^92(3\d{9})$/.exec(d); return x ? canon('92' + x[1]) : null; }
  return cc ? canon(cc + d.replace(/^0/, '')) : null;
}
