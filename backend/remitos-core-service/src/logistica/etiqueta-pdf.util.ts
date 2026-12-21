/**
 * Utilidad pura para generar una etiqueta de envío en formato PDF 1.4 válido
 * sin dependencias externas (usa fuentes estándar Type1 Helvetica).
 */

export interface DatosEtiquetaPdf {
  operador: string;
  ordenRetiro: string;
  numeroEnvio: string;
  numeroInterno: string;
  numeroProveedor: string | null;
  farmacia: string | null;
  localidad: string | null;
  provincia: string | null;
  afiliado: string | null;
  estado: string;
  fecha: string;
}

/** Escapa caracteres reservados en strings literales de PDF y normaliza acentos básicos. */
function limpiarTextoPdf(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[^\x20-\x7E]/g, ' ');
}

/** Construye un documento PDF A5/etiqueta (420x595 pt) listo para abrir en el navegador. */
export function generarEtiquetaPdf(datos: DatosEtiquetaPdf): Buffer {
  const destino = [datos.farmacia, datos.localidad, datos.provincia]
    .filter(Boolean)
    .join(' - ') || 'Sin destino asignado';

  const lineas: Array<{ x: number; y: number; size: number; bold?: boolean; text: string }> = [
    { x: 36, y: 545, size: 16, bold: true, text: `ETIQUETA LOGISTICA - ${datos.operador}` },
    { x: 36, y: 522, size: 10, text: `Estado actual: ${datos.estado}   |   Emitida: ${datos.fecha}` },
    { x: 36, y: 485, size: 12, bold: true, text: `ORDEN DE RETIRO: ${datos.ordenRetiro}` },
    { x: 36, y: 465, size: 12, bold: true, text: `NRO. ENVIO / TRACKING: ${datos.numeroEnvio}` },
    { x: 36, y: 425, size: 11, bold: true, text: `Remito Interno: ${datos.numeroInterno}` },
    {
      x: 36,
      y: 407,
      size: 11,
      text: `Remito Proveedor: ${datos.numeroProveedor ?? 'Sin cargar'}`,
    },
    { x: 36, y: 375, size: 11, bold: true, text: 'DESTINO:' },
    { x: 36, y: 357, size: 11, text: destino },
    { x: 36, y: 332, size: 11, text: `Afiliado: ${datos.afiliado ?? 'Sin especificar'}` },
    {
      x: 36,
      y: 280,
      size: 9,
      text: 'Documento generado por Remitos Core API (entorno simulado / pruebas).',
    },
  ];

  const comandos = [
    'q',
    '1.5 w',
    '24 260 372 310 re S',
    '0.5 w',
    '36 510 m 384 510 l S',
    '36 448 m 384 448 l S',
    'Q',
    ...lineas.map((l) => {
      const fuente = l.bold ? '/F2' : '/F1';
      return `BT ${fuente} ${l.size} Tf ${l.x} ${l.y} Td (${limpiarTextoPdf(l.text)}) Tj ET`;
    }),
  ].join('\n');

  const objetos: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 595] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${Buffer.byteLength(comandos, 'ascii')} >>\nstream\n${comandos}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objetos) {
    offsets.push(Buffer.byteLength(pdf, 'ascii'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'ascii');
  pdf += `xref\n0 ${objetos.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'ascii');
}
