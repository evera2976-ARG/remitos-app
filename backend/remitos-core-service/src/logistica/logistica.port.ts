/**
 * Puerto (Port) y contrato Strategy para integración logística (OCA / Andreani).
 *
 * Combina dos patrones:
 * - **Adapter**: `OcaAdapter` y `AndreaniAdapter` traducen los modelos de dominio de remitos
 *   al protocolo propio de cada operador (SOAP e-Pak de OCA o REST v2 de Andreani).
 * - **Strategy**: ambos implementan `LogisticaStrategy`, permitiendo alternar dinámicamente
 *   el operador seleccionado por request o por configuración sin condicionales acoplados.
 */

export const LOGISTICA_STRATEGIES = Symbol('LOGISTICA_STRATEGIES');

export type OperadorLogistico = 'OCA' | 'ANDREANI';

export type OrigenDatosLogistica = 'SIMULADO' | 'OCA_WS' | 'ANDREANI_API';

export type EstadoTrackingLogistico =
  | 'PENDIENTE_RETIRO'
  | 'EN_TRANSITO'
  | 'EN_SUCURSAL'
  | 'ENTREGADO';

export interface EventoTrackingLogistico {
  fecha: string;
  estado: EstadoTrackingLogistico;
  sucursal: string;
  descripcion: string;
}

export interface ResultadoTrackingLogistico {
  operador: OperadorLogistico;
  origen: OrigenDatosLogistica;
  numeroInterno: string;
  numeroProveedor: string | null;
  numeroEnvio: string;
  estadoActual: EstadoTrackingLogistico;
  consultadoEn: string;
  eventos: EventoTrackingLogistico[];
}

export interface ConsultaTrackingContexto {
  numeroInterno: string;
  numeroProveedor: string | null;
  numeroEnvio?: string;
  farmacia: string | null;
  localidad: string | null;
  provincia: string | null;
  fechaRemitoIso: string | null;
  fechaPresentacionIso: string | null;
}

export interface CrearRetiroContexto {
  numeroInterno: string;
  numeroProveedor: string | null;
  farmacia: string | null;
  localidad: string | null;
  provincia: string | null;
  afiliado: string | null;
  bultos: number;
  pesoKg: number;
  observaciones?: string;
}

export interface ResultadoRetiroLogistico {
  operador: OperadorLogistico;
  origen: OrigenDatosLogistica;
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

export interface CancelarRetiroContexto {
  numeroInterno: string;
  ordenRetiro: string;
  numeroEnvio: string | null;
}

export interface ResultadoCancelacionRetiro {
  operador: OperadorLogistico;
  origen: OrigenDatosLogistica;
  numeroInterno: string;
  ordenRetiro: string;
  cancelado: true;
  canceladoEn: string;
}

/** Contrato Strategy que debe implementar cada adaptador logístico. */
export interface LogisticaStrategy {
  readonly operador: OperadorLogistico;
  consultarTracking(ctx: ConsultaTrackingContexto): Promise<ResultadoTrackingLogistico>;
  crearRetiro(ctx: CrearRetiroContexto): Promise<ResultadoRetiroLogistico>;
  cancelarRetiro(ctx: CancelarRetiroContexto): Promise<ResultadoCancelacionRetiro>;
}
