export interface Farmacia {
  id: number;
  nombre: string;
  localidad: string | null;
  provincia: string | null;
}

export interface ObraSocial {
  id: number;
  nombre: string;
}

export interface Afiliado {
  id: number;
  nombre: string;
  obraSocial: ObraSocial;
}

export interface Medicamento {
  id: number;
  sku: string;
  nombre: string;
}

export interface ItemRemito {
  id?: number;
  medicamentoId: number;
  sku?: string;
  medicamento?: string;
  cantidad: number;
  serieTrazabilidad?: string | null;
}

export interface Remito {
  id: number;
  numero: string;
  estado: string | null;
  estadoGeneral: string | null;
  tipoConformidad: string | null;
  presentado: boolean;
  farmacia: { id: number; nombre: string } | null;
  localidad: string;
  provincia: string;
  fechaRemito: string | null;
  fechaRecupero: string | null;
  fechaPv: string | null;
  fechaConfFarmacia: string | null;
  fechaConfPaciente: string | null;
  fechaPresentacion: string | null;
  afiliado: { id: number; nombre: string; obraSocial: string } | null;
  items: ItemRemito[];
  oc: string | null;
  recepcionFarmacia: string | null;
  retiroAfiliado: string | null;
  obsRed: string | null;
  observacionesPresentar: string | null;
  inconvenientes: boolean;
  detalleInconvenientes: string | null;
  demoraDias: number | null;
  duracionHabiles: number | null;
}

export interface EventoAuditoria {
  id: number;
  fecha: string;
  accion: 'CREAR' | 'ACTUALIZAR';
  usuario?: { nombre: string } | null;
  detalle: {
    estado?: string | null;
    items?: number;
    cambios?: { campo: string; anterior: string; nuevo: string }[];
  } | null;
}

export interface Kpis {
  cantidad: number;
  promedio: number | null;
  maximo: number | null;
}

export interface ConsultaRespuesta {
  total: number;
  kpis: Kpis;
  items: Remito[];
}

export interface CampoForm {
  clave: string;
  etiqueta: string;
  tipo: 'text' | 'date' | 'number';
}

/** Campos editables del formulario (mismo orden que la planilla). */
export const CAMPOS: CampoForm[] = [
  { clave: 'fechaRemito', etiqueta: 'Fecha remito', tipo: 'date' },
  { clave: 'fechaRecupero', etiqueta: 'Fecha recupero / orden', tipo: 'date' },
  { clave: 'obsRed', etiqueta: 'Obs. red', tipo: 'text' },
  { clave: 'oc', etiqueta: 'OC', tipo: 'text' },
  { clave: 'fechaPv', etiqueta: 'Fecha PV', tipo: 'date' },
  { clave: 'recepcionFarmacia', etiqueta: 'Recepción farmacia', tipo: 'text' },
  { clave: 'fechaConfFarmacia', etiqueta: 'Fecha conf. farmacia', tipo: 'date' },
  { clave: 'retiroAfiliado', etiqueta: 'Retiro afiliado', tipo: 'text' },
  { clave: 'fechaConfPaciente', etiqueta: 'Fecha conf. paciente', tipo: 'date' },
  { clave: 'fechaPresentacion', etiqueta: 'Fecha presentación', tipo: 'date' },
];

export const ESTADOS = [
  'PEDIDO NUEVO',
  'EN FARMACIA',
  'CONFORMADO POR AFILIADO EN VIAJE',
  'CONFORMADO POR PUNTO DE DISPENSA EN VIAJE',
  'ENTREGADO AL PACIENTE',
  'PARA PRESENTAR',
  'PRESENTADO',
  'DOCUMENTACION CON PROBLEMAS',
  'PEDIDO ANULADO',
];

export const ESTADOS_GENERALES = [
  'PEDIDO NUEVO',
  'EN PROCESO',
  'PROCESO FINALIZADO',
  'DOC. CON PROBLEMAS',
];

export const REGEX_REMITO = /^R1209\d{8}$/;

/** Completa el prefijo: 365 -> R120900000365; 120900000365 -> R120900000365. */
export function completarRemito(texto: string): string {
  const t = texto.trim().toUpperCase().replace(/\s+/g, '');
  if (/^\d{1,8}$/.test(t)) return 'R1209' + t.padStart(8, '0');
  if (/^1209\d{8}$/.test(t)) return 'R' + t;
  return t;
}
