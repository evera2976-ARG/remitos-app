/** Formato del número de remito: R1209 + 8 dígitos. */
export const REGEX_REMITO = /^R1209\d{8}$/;

/** Completa el prefijo: 365 -> R120900000365; 120900000365 -> R120900000365. */
export function completarRemito(texto: string): string {
  const t = texto.trim().toUpperCase().replace(/\s+/g, '');
  if (/^\d{1,8}$/.test(t)) return 'R1209' + t.padStart(8, '0');
  if (/^1209\d{8}$/.test(t)) return 'R' + t;
  return t;
}
