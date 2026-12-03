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
