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
  logisticaOperador?: OperadorLogistico | null;
  logisticaOrdenRetiro?: string | null;
  logisticaNumeroEnvio?: string | null;
  logisticaEstado?: string | null;
  logisticaEtiquetaUrl?: string | null;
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

export type OperadorLogistico = 'OCA' | 'ANDREANI';

export interface EventoTrackingLogistico {
  fecha: string;
  estado: 'PENDIENTE_RETIRO' | 'EN_TRANSITO' | 'EN_SUCURSAL' | 'ENTREGADO';
  sucursal: string;
  descripcion: string;
}

export interface ResultadoTrackingLogistico {
  operador: OperadorLogistico;
  origen: 'SIMULADO' | 'OCA_WS' | 'ANDREANI_API';
  numeroInterno: string;
  numeroProveedor: string | null;
  numeroEnvio: string;
  estadoActual: string;
  consultadoEn: string;
  eventos: EventoTrackingLogistico[];
}

export interface ResultadoRetiroLogistico {
  operador: OperadorLogistico;
  origen: 'SIMULADO' | 'OCA_WS' | 'ANDREANI_API';
  numeroInterno: string;
  ordenRetiro: string;
  numeroEnvio: string;
  estado: 'SOLICITADO';
  bultos: number;
  pesoKg: number;
  etiquetaFormato: 'PDF' | 'ZPL';
  etiquetaUrl: string;
  creadoEn: string;
}

export interface RemitoExtraidoIa {
  origen: 'GEMINI' | 'SIMULADO';
  remitoProveedor: string | null;
  fechaRemitoProveedor: string | null;
  farmaciaNombre: string | null;
  afiliadoNombre: string | null;
  observaciones: string | null;
  items: Array<{ sku: string; cantidad: number; serieTrazabilidad: string | null }>;
}

export interface RespuestaCopilotoIa {
  origen: 'GEMINI' | 'SIMULADO';
  interpretacion: string;
  filtros: {
    estadoGeneral?: string;
    situacion?: string;
    inconvenientes?: string;
    orden?: string;
    texto?: string;
  };
}

export interface ClasificacionInconvenienteIa {
  origen: 'GEMINI' | 'SIMULADO';
  categoria: string;
  severidad: 'ALTA' | 'MEDIA' | 'BAJA';
  resumen: string;
  accionSugerida: string;
}

export interface CoordinacionRetiro {
  id: number;
  canal: 'WHATSAPP' | 'EMAIL';
  destinatario: string;
  operadorLogistico: OperadorLogistico;
  estado: 'CONTACTADA' | 'CONFIRMADA' | 'ORDEN_ENVIADA';
  mensajeEnviado: string;
  respuestaFarmacia: string | null;
  creadoEn: string;
  confirmadoEn: string | null;
}

export interface EstadoAgenteRetiro {
  numeroInterno: string;
  dispensadoAPaciente: boolean;
  coordinacion: CoordinacionRetiro | null;
}

export interface MuestraChatIa {
  numero: string;
  remitoProveedor: string | null;
  farmacia: string;
  estado: string;
  estadoGeneral: string;
  estadoAnmat: string;
  logisticaOperador: string | null;
  logisticaEstado: string | null;
  demoraDias: number | null;
}

export interface RespuestaChatIa {
  origen: 'GEMINI' | 'SIMULADO';
  respuesta: string;
  totalCoincidencias: number;
  muestra: MuestraChatIa[];
}
