import { dateAIso, formatoLegible } from './fechas';

export interface CambioCampo {
  campo: string;
  anterior: string;
  nuevo: string;
}

/** Representación en texto de un valor, para comparar y auditar. */
export function valorATexto(valor: unknown): string {
  if (valor === null || valor === undefined) return '';
  if (valor instanceof Date) return formatoLegible(dateAIso(valor));
  if (typeof valor === 'boolean') return valor ? 'SI' : 'NO';
  return String(valor);
}

/**
 * Compara el estado anterior con los cambios pedidos y devuelve SOLO los
 * campos que realmente cambian. Respeta el orden de `cambios`.
 *
 * @param etiquetas nombre legible de cada campo (si falta, se usa la clave)
 */
export function calcularCambios(
  anterior: Record<string, unknown>,
  cambios: Record<string, unknown>,
  etiquetas: Record<string, string> = {},
): CambioCampo[] {
  const resultado: CambioCampo[] = [];
  for (const clave of Object.keys(cambios)) {
    const antes = valorATexto(anterior[clave]);
    const despues = valorATexto(cambios[clave]);
    if (antes !== despues) {
      resultado.push({
        campo: etiquetas[clave] ?? clave,
        anterior: antes,
        nuevo: despues,
      });
    }
  }
  return resultado;
}
