/**
 * Puerto (Port) del módulo de Inteligencia Artificial.
 *
 * Cubre las 3 capacidades integradas al dominio de remitos:
 * 1. Extracción inteligente desde foto/PDF/texto de un remito proveedor.
 * 2. Copiloto de consultas en lenguaje natural -> filtros estructurados.
 * 3. Clasificación y sugerencia de acción sobre inconvenientes.
 */

export const IA_PROVIDER = Symbol('IA_PROVIDER');

export type OrigenIa = 'GEMINI' | 'SIMULADO';

export interface ExtraerRemitoEntrada {
  textoCrudo?: string;
  archivoBase64?: string;
  mimeType?: string;
  nombreArchivo?: string;
}

export interface ItemExtraidoIa {
  sku: string;
  cantidad: number;
  serieTrazabilidad: string | null;
}

export interface RemitoExtraidoIa {
  origen: OrigenIa;
  remitoProveedor: string | null;
  fechaRemitoProveedor: string | null;
  farmaciaNombre: string | null;
  afiliadoNombre: string | null;
  observaciones: string | null;
  items: ItemExtraidoIa[];
}

export interface FiltrosConsultasIa {
  estadoGeneral?: string;
  situacion?: 'SIN_PRESENTAR' | 'SIN_DURACION' | '';
  inconvenientes?: 'true' | 'false' | '';
  orden?: 'reciente' | 'demora' | 'duracion';
  texto?: string;
  soloPresentados?: boolean;
  soloPendientes?: boolean;
  soloDispensados?: boolean;
  estadosIncluidos?: string[];
  estadosExcluidos?: string[];
}

export interface RespuestaCopilotoIa {
  origen: OrigenIa;
  interpretacion: string;
  filtros: FiltrosConsultasIa;
}

export interface ClasificarInconvenienteEntrada {
  numeroInterno?: string;
  detalleInconvenientes?: string;
  obsRed?: string;
  estadoRemito?: string;
  demoraDias?: number | null;
}

export interface ClasificacionInconvenienteIa {
  origen: OrigenIa;
  categoria:
    | 'RECETA_INCOMPLETA'
    | 'TRAZABILIDAD_ANMAT'
    | 'DEMORA_LOGISTICA'
    | 'EXTRAVIO_DOCUMENTACION'
    | 'OTRO';
  severidad: 'ALTA' | 'MEDIA' | 'BAJA';
  resumen: string;
  accionSugerida: string;
}

export interface IaProvider {
  extraerRemito(entrada: ExtraerRemitoEntrada): Promise<RemitoExtraidoIa>;
  interpretarConsulta(pregunta: string): Promise<RespuestaCopilotoIa>;
  clasificarInconveniente(
    entrada: ClasificarInconvenienteEntrada,
  ): Promise<ClasificacionInconvenienteIa>;
}
