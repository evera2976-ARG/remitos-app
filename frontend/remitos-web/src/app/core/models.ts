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
  remitoProveedor: string | null;
  estado: string | null;
  estadoGeneral: string | null;
  estadoAnmat?: 'INFORMADA' | 'CONFIRMADA' | 'SIN_SERIES';
  tipoConformidad: string | null;
  presentado: boolean;
  medidoDesde: 'R1213' | 'R1209' | '';
  farmacia: { id: number; nombre: string } | null;
  localidad: string;
  provincia: string;
  fechaRemito: string | null;
  fechaRemitoProveedor: string | null;
  fechaRecupero: string | null;
  fechaPv: string | null;
  fechaConfFarmacia: string | null;
  fechaConfPaciente: string | null;
  fechaPresentacion: string | null;
  afiliado: { id: number; nombre: string; obraSocial: string } | null;
  items: ItemRemito[];
  telefono: string | null;
  oc: string | null;
  recepcionFarmacia: string | null;
  retiroAfiliado: string | null;
  obsRed: string | null;
  observacionesPresentar: string | null;
  estadoManual: string | null;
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

export interface TopFarmaciaDuracion {
  farmacia: string;
  promedio: number;
  maximo: number;
  cantidad: number;
}

export interface TopFarmaciaInconvenientes {
  farmacia: string;
  inconvenientes: number;
  total: number;
  porcentaje: number;
}

export interface Kpis {
  cantidad: number;
  promedio: number | null;
  maximo: number | null;
  minRemitosTop?: number;
  topFarmacias?: TopFarmaciaDuracion[];
  topInconvenientes?: TopFarmaciaInconvenientes[];
}

export interface ConsultaRespuesta {
  total: number;
  kpis: Kpis;
  items: Remito[];
}

export interface CampoForm {
  clave: string;
  etiqueta: string;
  tipo: 'text' | 'date' | 'number' | 'checkbox' | 'select';
  soloActualizar?: boolean;
  opciones?: string[];
  placeholder?: string;
}

export type EstadoMovimientoAnmat = 'INFORMADA' | 'CONFIRMADA';
export type OrigenTrazabilidadAnmat = 'ANMAT_TEST' | 'SIMULADO';

export interface MovimientoSerieAnmat {
  idTransaccion: string;
  estado: EstadoMovimientoAnmat;
  fechaEvento: string;
  fechaTransaccion: string;
  idEvento: string | null;
  evento: string;
  gtin: string | null;
  lote: string | null;
  glnOrigen: string | null;
  razonSocialOrigen: string | null;
  glnDestino: string | null;
  razonSocialDestino: string | null;
  numeroRemitoAnmat: string | null;
}

export interface SerieTrazabilidadAnmat {
  itemId: number;
  sku: string;
  medicamento: string;
  serie: string;
  estadoActual: EstadoMovimientoAnmat | 'SIN_MOVIMIENTOS';
  tieneInformada: boolean;
  tieneConfirmada: boolean;
  movimientos: MovimientoSerieAnmat[];
}

export interface ResultadoTrazabilidadRemito {
  numeroInterno: string;
  numeroProveedor: string | null;
  origen: OrigenTrazabilidadAnmat;
  consultadoEn: string;
  resumen: {
    totalSeries: number;
    informadas: number;
    confirmadas: number;
    sinMovimientos: number;
  };
  series: SerieTrazabilidadAnmat[];
}
