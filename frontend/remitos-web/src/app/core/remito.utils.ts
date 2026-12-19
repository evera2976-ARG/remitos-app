/** Formato del número de remito intercompany: R1209 + 1 + 7 dígitos. */
export const REGEX_REMITO = /^R12091\d{7}$/;

/** Formato del número de remito del proveedor: R1213 + 8 dígitos. */
export const REGEX_REMITO_PROVEEDOR = /^R1213\d{8}$/;

export const MSG_REMITO_PROVEEDOR_INVALIDO =
  'El remito del proveedor debe ser R1213 seguido de 8 dígitos (ej. R1213-00000001) o sus últimos dígitos.';

export type TipoRemito = 'intercompany' | 'proveedor';

/** Quita espacios y guiones y pasa a mayúsculas. */
export function normalizarRemito(texto: string): string {
  return String(texto ?? '')
    .toUpperCase()
    .replace(/[\s\-\u2013\u2014]+/g, '');
}

/**
 * Expande últimos dígitos o prefijo corto al formato completo sin guiones:
 * - 'intercompany' (R1209): '25' -> 'R120910000025', 'R1209-25' -> 'R120910000025'
 * - 'proveedor'    (R1213): '25' -> 'R121300000025', 'R1213-25' -> 'R121300000025'
 */
export function completarRemito(texto: string, tipo: TipoRemito = 'intercompany'): string {
  const q = normalizarRemito(texto);
  if (!q) return '';

  if (tipo === 'intercompany') {
    if (/^\d{1,7}$/.test(q)) return 'R12091' + q.padStart(7, '0');
    if (/^1\d{7}$/.test(q)) return 'R1209' + q;
    const m = q.match(/^R1209(\d{1,7})$/);
    if (m) return 'R12091' + m[1].padStart(7, '0');
    return q;
  }

  if (/^\d{1,8}$/.test(q)) return 'R1213' + q.padStart(8, '0');
  const m = q.match(/^R1213(\d{1,7})$/);
  if (m) return 'R1213' + m[1].padStart(8, '0');
  return q;
}

/** Expande el campo si se trata de `remitoProveedor` y tiene contenido. */
export function expandirCampoFormulario(
  modelo: Record<string, any>,
  clave: string,
): void {
  if (clave === 'remitoProveedor' && modelo[clave]) {
    modelo[clave] = completarRemito(String(modelo[clave]), 'proveedor');
  }
}

/** Valida `remitoProveedor` solo cuando tiene valor (campo opcional). */
export function esRemitoProveedorValidoOpcional(valor: unknown): boolean {
  if (valor === null || valor === undefined) return true;
  const texto = String(valor).trim();
  if (!texto) return true;
  return REGEX_REMITO_PROVEEDOR.test(completarRemito(texto, 'proveedor'));
}
