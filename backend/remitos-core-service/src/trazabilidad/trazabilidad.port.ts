/**
 * Puerto (Port) de integración con ANMAT (SNT - Sistema Nacional de Trazabilidad).
 *
 * Define el contrato abstracto (`TrazabilidadProvider`) para consultar movimientos
 * de series (INFORMADA / CONFIRMADA) independientemente de si la implementación
 * se conecta al WebService SOAP de pruebas de ANMAT/PAMI o usa un adaptador simulado.
 */

export const TRAZABILIDAD_PROVIDER = Symbol('TRAZABILIDAD_PROVIDER');

/** Estados de transacción relevantes según el requerimiento (id_estado 1 y 3 en ANMAT). */
export type EstadoMovimientoAnmat = 'INFORMADA' | 'CONFIRMADA';

/** Origen de los datos devueltos al cliente. */
export type OrigenTrazabilidad = 'ANMAT_TEST' | 'SIMULADO';

/** Representa un movimiento individual informado o confirmado sobre una serie. */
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

/** Estado consolidado de una serie perteneciente a un remito. */
export interface SerieTrazabilidadAnmat {
  itemId: number;
  sku: string;
  medicamento: string;
  serie: string;
  /** Último estado relevante detectado, o SIN_MOVIMIENTOS si ANMAT no devolvió registros 1/3. */
  estadoActual: EstadoMovimientoAnmat | 'SIN_MOVIMIENTOS';
  tieneInformada: boolean;
  tieneConfirmada: boolean;
  movimientos: MovimientoSerieAnmat[];
}

/** Respuesta completa de trazabilidad ANMAT para un remito. */
export interface ResultadoTrazabilidadRemito {
  numeroInterno: string;
  numeroProveedor: string | null;
  origen: OrigenTrazabilidad;
  consultadoEn: string;
  resumen: {
    totalSeries: number;
    informadas: number;
    confirmadas: number;
    sinMovimientos: number;
  };
  series: SerieTrazabilidadAnmat[];
}

/** Datos mínimos de un ítem con serie necesarios para consultar su trazabilidad. */
export interface ItemSerieConsulta {
  itemId: number;
  sku: string;
  medicamento: string;
  serie: string;
}

/** Contexto de remito pasado al adaptador de trazabilidad. */
export interface ConsultaTrazabilidadContexto {
  numeroInterno: string;
  numeroProveedor: string | null;
  fechaRemitoIso: string | null;
  fechaPresentacionIso: string | null;
  estadoRemito: string;
  itemsConSerie: ItemSerieConsulta[];
}

/** Contrato que deben implementar tanto `AnmatSoapAdapter` como `AnmatSimuladoAdapter`. */
export interface TrazabilidadProvider {
  consultarRemito(ctx: ConsultaTrazabilidadContexto): Promise<ResultadoTrazabilidadRemito>;
}

/**
 * Construye el resumen agregado de estados a partir de las series evaluadas.
 * Se mantiene como función pura para reutilizarla en todos los adaptadores.
 */
export function construirResumenTrazabilidad(
  series: SerieTrazabilidadAnmat[],
): ResultadoTrazabilidadRemito['resumen'] {
  let informadas = 0;
  let confirmadas = 0;
  let sinMovimientos = 0;

  for (const s of series) {
    if (s.estadoActual === 'CONFIRMADA') confirmadas += 1;
    else if (s.estadoActual === 'INFORMADA') informadas += 1;
    else sinMovimientos += 1;
  }

  return {
    totalSeries: series.length,
    informadas,
    confirmadas,
    sinMovimientos,
  };
}
