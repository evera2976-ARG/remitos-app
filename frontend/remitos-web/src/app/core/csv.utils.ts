import { Remito } from './models';

const ENCABEZADOS_CSV = [
  'Remito intercompany',
  'Remito proveedor',
  'Farmacia / Institución',
  'Localidad',
  'Provincia',
  'Obra social',
  'Paciente',
  'Teléfono',
  'N° de serie',
  'Fecha remito',
  'Fecha remito proveedor',
  'Estado general',
  'Estado',
  'Presentado',
  'Demora (hábiles)',
  'Duración total (hábiles)',
  'Medido desde',
  'Observaciones',
  'Inconvenientes',
] as const;

/** Concatena las series de trazabilidad presentes en los ítems de un remito. */
function seriesDe(r: Remito): string {
  return r.items
    .map((it) => it.serieTrazabilidad)
    .filter((s): s is string => Boolean(s))
    .join(', ');
}

/**
 * Escapa una celda CSV para Excel (separador ';') y previene formula injection
 * anteponiendo apóstrofo si comienza con '=', '+', '-' o '@'.
 */
function escaparCeldaCsv(valor: unknown): string {
  let texto = String(valor === null || valor === undefined ? '' : valor);
  if (/^[=+\-@]/.test(texto)) texto = `'${texto}`;
  return `"${texto.replace(/"/g, '""')}"`;
}

/** Genera el contenido CSV completo (con separador ';') a partir de una lista de remitos. */
export function generarCsvRemitos(items: Remito[]): string {
  const filas = items.map((r) => [
    r.numero,
    r.remitoProveedor ?? '',
    r.farmacia?.nombre ?? '',
    r.localidad,
    r.provincia,
    r.afiliado?.obraSocial ?? '',
    r.afiliado?.nombre ?? '',
    r.telefono ?? '',
    seriesDe(r),
    r.fechaRemito ?? '',
    r.fechaRemitoProveedor ?? '',
    r.estadoGeneral ?? '',
    r.estado ?? '',
    r.presentado ? `SI${r.fechaPresentacion ? ` (${r.fechaPresentacion})` : ''}` : 'NO',
    r.demoraDias ?? '',
    r.duracionHabiles ?? '',
    r.medidoDesde || '',
    r.obsRed ?? '',
    r.inconvenientes ? 'SI' : 'NO',
  ]);

  return [ENCABEZADOS_CSV.map(escaparCeldaCsv).join(';')]
    .concat(filas.map((fila) => fila.map(escaparCeldaCsv).join(';')))
    .join('\r\n');
}

/** Descarga un archivo CSV UTF-8 (con BOM para Excel) con los remitos filtrados. */
export function exportarRemitosCsv(
  items: Remito[],
  nombreArchivo = `remitos_${new Date().toISOString().slice(0, 10)}.csv`,
): void {
  if (!items.length) return;
  const csv = generarCsvRemitos(items);
  // Se antepone BOM UTF-8 (\uFEFF) para que Excel abra acentos y eñes correctamente.
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
