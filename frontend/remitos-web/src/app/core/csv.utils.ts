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

/** Helper interno compartido para descargar un texto CSV UTF-8 con BOM para Excel. */
function descargarArchivoCsv(csv: string, nombreArchivo: string): void {
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Descarga un archivo CSV UTF-8 (con BOM para Excel) con los remitos filtrados. */
export function exportarRemitosCsv(
  items: Remito[],
  nombreArchivo = `remitos_${new Date().toISOString().slice(0, 10)}.csv`,
): void {
  if (!items.length) return;
  descargarArchivoCsv(generarCsvRemitos(items), nombreArchivo);
}

const ENCABEZADOS_TRACKING_CSV = [
  'Orden de retiro',
  'N° Envío',
  'Operador',
  'Estado tracking',
  'Plazo (7 d.h.)',
  'Días hábiles',
  'Remito intercompany',
  'Remito proveedor',
  'Farmacia / Institución',
  'Localidad',
  'Provincia',
  'Afiliado',
] as const;

/** Descarga en CSV las órdenes de tracking filtradas, indicando si están En tiempo o Demoradas. */
export function exportarTrackingCsv(
  items: Remito[],
  nombreArchivo = `tracking_ordenes_${new Date().toISOString().slice(0, 10)}.csv`,
): void {
  if (!items.length) return;
  const filas = items.map((r) => {
    const dias = r.demoraDias ?? r.duracionHabiles ?? 0;
    return [
      r.logisticaOrdenRetiro ?? '',
      r.logisticaNumeroEnvio ?? '',
      r.logisticaOperador ?? '',
      r.logisticaEstado ?? 'SOLICITADO',
      dias > 7 ? 'Demorado' : 'En tiempo',
      dias,
      r.numero,
      r.remitoProveedor ?? '',
      r.farmacia?.nombre ?? '',
      r.localidad,
      r.provincia,
      r.afiliado?.nombre ?? '',
    ];
  });
  const csv = [ENCABEZADOS_TRACKING_CSV.map(escaparCeldaCsv).join(';')]
    .concat(filas.map((fila) => fila.map(escaparCeldaCsv).join(';')))
    .join('\r\n');
  descargarArchivoCsv(csv, nombreArchivo);
}
