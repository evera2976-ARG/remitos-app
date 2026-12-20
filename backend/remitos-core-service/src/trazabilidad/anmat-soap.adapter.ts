import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { RemitosConfig } from '../config/remitos-config';
import {
  ConsultaTrazabilidadContexto,
  EstadoMovimientoAnmat,
  MovimientoSerieAnmat,
  ResultadoTrazabilidadRemito,
  SerieTrazabilidadAnmat,
  TrazabilidadProvider,
  construirResumenTrazabilidad,
} from './trazabilidad.port';

const SOAP_NAMESPACE = 'http://business.mywebservice.inssjp.com/';

/** Transacción cruda parseada desde `TransaccionPlainWS` en la respuesta SOAP de ANMAT. */
export interface TransaccionAnmatCruda {
  idTransaccion: string;
  idTransaccionGlobal: string | null;
  fechaEvento: string;
  fechaTransaccion: string;
  gtin: string | null;
  lote: string | null;
  numeroSerial: string | null;
  nombre: string | null;
  idEvento: string | null;
  dEvento: string | null;
  glnOrigen: string | null;
  razonSocialOrigen: string | null;
  glnDestino: string | null;
  razonSocialDestino: string | null;
  nRemito: string | null;
  idEstado: string | null;
}

export interface RespuestaParseadaAnmat {
  hayError: boolean;
  errores: Array<{ codigo: string; descripcion: string }>;
  transacciones: TransaccionAnmatCruda[];
}

export interface ParametrosEnvelopeGetTransacciones {
  wsUser: string;
  wsPassword: string;
  agenteUsuario: string;
  agentePassword: string;
  idEstado: 1 | 3;
  numeroRemito?: string;
  pagina?: number;
}

/** Escapa caracteres reservados XML para evitar payloads SOAP malformados. */
export function escaparXml(valor: string): string {
  return valor
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Decodifica entidades XML básicas presentes en valores devueltos por SOAP. */
function desescaparXml(valor: string): string {
  return valor
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

/**
 * Extrae el contenido de la primera etiqueta coincidente (con o sin prefijo de namespace).
 * Devuelve `null` si la etiqueta no existe o está vacía.
 */
function leerTagXml(bloque: string, tag: string): string | null {
  const regex = new RegExp(`<(?:[\\w-]+:)?${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[\\w-]+:)?${tag}>`, 'i');
  const match = regex.exec(bloque);
  if (!match) return null;
  const limpio = desescaparXml(match[1].trim());
  return limpio.length > 0 ? limpio : null;
}

/** Extrae todas las ocurrencias de una etiqueta XML (con o sin prefijo de namespace). */
function leerTodosLosTagsXml(xml: string, tag: string): string[] {
  const regex = new RegExp(`<(?:[\\w-]+:)?${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[\\w-]+:)?${tag}>`, 'gi');
  const resultados: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(xml)) !== null) {
    resultados.push(match[1]);
  }
  return resultados;
}

/**
 * Genera el sobre SOAP 1.1 con cabecera WS-Security (`UsernameToken`) para `getTransaccionesWS`
 * según la especificación técnica de ANMAT/PAMI (v2, sección 6.4).
 */
export function construirEnvelopeGetTransacciones(
  params: ParametrosEnvelopeGetTransacciones,
): string {
  const arg13 = params.numeroRemito
    ? `\n      <arg13>${escaparXml(params.numeroRemito)}</arg13>`
    : '';
  const arg16 = params.pagina ?? 1;

  return `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ns1="${SOAP_NAMESPACE}">
  <soapenv:Header>
    <wsse:Security xmlns:wsse="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd">
      <wsse:UsernameToken xmlns:wsu="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-utility-1.0.xsd">
        <wsse:Username>${escaparXml(params.wsUser)}</wsse:Username>
        <wsse:Password Type="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-password-text-1.0#PasswordText">${escaparXml(params.wsPassword)}</wsse:Password>
      </wsse:UsernameToken>
    </wsse:Security>
  </soapenv:Header>
  <soapenv:Body>
    <ns1:getTransaccionesWS>
      <arg0>${escaparXml(params.agenteUsuario)}</arg0>
      <arg1>${escaparXml(params.agentePassword)}</arg1>${arg13}
      <arg15>${params.idEstado}</arg15>
      <arg16>${arg16}</arg16>
    </ns1:getTransaccionesWS>
  </soapenv:Body>
</soapenv:Envelope>`;
}

/**
 * Parsea la respuesta XML de `getTransaccionesWS` (`TransaccionesWSResult`)
 * extrayendo errores funcionales y el listado de transacciones `TransaccionPlainWS`.
 */
export function parsearRespuestaGetTransacciones(xml: string): RespuestaParseadaAnmat {
  const hayErrorTexto = leerTagXml(xml, 'hay_error');
  const hayError = hayErrorTexto?.toLowerCase() === 'true';

  const bloquesError = leerTodosLosTagsXml(xml, 'errores');
  const errores = bloquesError.map((bloque) => ({
    codigo: leerTagXml(bloque, 'c_error') ?? 'SIN_CODIGO',
    descripcion: leerTagXml(bloque, 'd_error') ?? 'Error desconocido devuelto por ANMAT.',
  }));

  const bloquesLista = leerTodosLosTagsXml(xml, 'list');
  const transacciones: TransaccionAnmatCruda[] = bloquesLista.map((bloque) => ({
    idTransaccion: leerTagXml(bloque, '_id_transaccion') ?? '',
    idTransaccionGlobal: leerTagXml(bloque, '_id_transaccion_global'),
    fechaEvento: leerTagXml(bloque, '_f_evento') ?? '',
    fechaTransaccion: leerTagXml(bloque, '_f_transaccion') ?? '',
    gtin: leerTagXml(bloque, '_gtin'),
    lote: leerTagXml(bloque, '_lote'),
    numeroSerial: leerTagXml(bloque, '_numero_serial'),
    nombre: leerTagXml(bloque, '_nombre'),
    idEvento: leerTagXml(bloque, '_id_evento'),
    dEvento: leerTagXml(bloque, '_d_evento'),
    glnOrigen: leerTagXml(bloque, '_gln_origen'),
    razonSocialOrigen: leerTagXml(bloque, '_razon_social_origen'),
    glnDestino: leerTagXml(bloque, '_gln_destino'),
    razonSocialDestino: leerTagXml(bloque, '_razon_social_destino'),
    nRemito: leerTagXml(bloque, '_n_remito'),
    idEstado: leerTagXml(bloque, '_id_estado'),
  }));

  return { hayError, errores, transacciones };
}

/** Convierte el `_id_estado` numérico de ANMAT al estado de dominio requerido (solo 1 y 3). */
export function mapearEstadoAnmat(idEstado: string | null): EstadoMovimientoAnmat | null {
  if (idEstado === '1') return 'INFORMADA';
  if (idEstado === '3') return 'CONFIRMADA';
  return null;
}

/**
 * Adaptador SOAP real contra el Entorno de Pruebas (Entrenamiento) de ANMAT / PAMI.
 * Consulta los estados 1 (INFORMADA) y 3 (CONFIRMADA) mediante `getTransaccionesWS`
 * y cruza los movimientos por `_numero_serial` contra las series del remito.
 */
@Injectable()
export class AnmatSoapAdapter implements TrazabilidadProvider {
  private readonly logger = new Logger(AnmatSoapAdapter.name);

  constructor(private readonly config: RemitosConfig) {}

  async consultarRemito(
    ctx: ConsultaTrazabilidadContexto,
  ): Promise<ResultadoTrazabilidadRemito> {
    if (ctx.itemsConSerie.length === 0) {
      return {
        numeroInterno: ctx.numeroInterno,
        numeroProveedor: ctx.numeroProveedor,
        origen: 'ANMAT_TEST',
        consultadoEn: new Date().toISOString(),
        resumen: { totalSeries: 0, informadas: 0, confirmadas: 0, sinMovimientos: 0 },
        series: [],
      };
    }

    const { agenteUsuario, agentePassword } = this.config.anmat;
    if (!agenteUsuario || !agentePassword) {
      throw new ServiceUnavailableException(
        'Faltan credenciales de agente ANMAT (ANMAT_AGENTE_USUARIO / ANMAT_AGENTE_PASSWORD) para consultar el entorno SOAP.',
      );
    }

    // Consultamos en paralelo las transacciones INFORMADAS (1) y CONFIRMADAS (3)
    // sin filtrar por arg13 para encontrar la serie aunque el formato del remito difiera en ANMAT.
    const [txInformadas, txConfirmadas] = await Promise.all([
      this.invocarGetTransacciones(1),
      this.invocarGetTransacciones(3),
    ]);

    const todas = [...txInformadas, ...txConfirmadas];
    const porSerie = new Map<string, MovimientoSerieAnmat[]>();

    for (const tx of todas) {
      const estado = mapearEstadoAnmat(tx.idEstado);
      const serial = tx.numeroSerial?.trim();
      if (!estado || !serial) continue;

      const lista = porSerie.get(serial) ?? [];
      lista.push({
        idTransaccion: tx.idTransaccion,
        estado,
        fechaEvento: tx.fechaEvento,
        fechaTransaccion: tx.fechaTransaccion,
        idEvento: tx.idEvento,
        evento: tx.dEvento ?? 'Movimiento informado en SNT',
        gtin: tx.gtin,
        lote: tx.lote,
        glnOrigen: tx.glnOrigen,
        razonSocialOrigen: tx.razonSocialOrigen,
        glnDestino: tx.glnDestino,
        razonSocialDestino: tx.razonSocialDestino,
        numeroRemitoAnmat: tx.nRemito,
      });
      porSerie.set(serial, lista);
    }

    const series: SerieTrazabilidadAnmat[] = ctx.itemsConSerie.map((item) => {
      const movimientos = porSerie.get(item.serie.trim()) ?? [];
      const tieneInformada = movimientos.some((m) => m.estado === 'INFORMADA');
      const tieneConfirmada = movimientos.some((m) => m.estado === 'CONFIRMADA');
      const estadoActual: SerieTrazabilidadAnmat['estadoActual'] = tieneConfirmada
        ? 'CONFIRMADA'
        : tieneInformada
          ? 'INFORMADA'
          : 'SIN_MOVIMIENTOS';

      return {
        itemId: item.itemId,
        sku: item.sku,
        medicamento: item.medicamento,
        serie: item.serie,
        estadoActual,
        tieneInformada,
        tieneConfirmada,
        movimientos,
      };
    });

    return {
      numeroInterno: ctx.numeroInterno,
      numeroProveedor: ctx.numeroProveedor,
      origen: 'ANMAT_TEST',
      consultadoEn: new Date().toISOString(),
      resumen: construirResumenTrazabilidad(series),
      series,
    };
  }

  private async invocarGetTransacciones(idEstado: 1 | 3): Promise<TransaccionAnmatCruda[]> {
    const { wsUrl, wsUser, wsPassword, agenteUsuario, agentePassword, timeoutMs } =
      this.config.anmat;

    const envelope = construirEnvelopeGetTransacciones({
      wsUser,
      wsPassword,
      agenteUsuario,
      agentePassword,
      idEstado,
    });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let respuestaXml: string;
    try {
      const res = await fetch(wsUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/xml; charset=utf-8',
          SOAPAction: '""',
        },
        body: envelope,
        signal: controller.signal,
      });
      respuestaXml = await res.text();
      if (!res.ok) {
        this.logger.warn(`ANMAT HTTP ${res.status} (estado ${idEstado}): ${respuestaXml.slice(0, 300)}`);
        throw new BadGatewayException(
          `El WebService de ANMAT respondió HTTP ${res.status} al consultar estado ${idEstado}.`,
        );
      }
    } catch (error) {
      if (error instanceof BadGatewayException) throw error;
      const esTimeout = error instanceof Error && error.name === 'AbortError';
      throw new ServiceUnavailableException(
        esTimeout
          ? `Tiempo de espera agotado (${timeoutMs} ms) al conectar con ANMAT.`
          : `No se pudo conectar con el WebService de ANMAT: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      clearTimeout(timer);
    }

    const parsed = parsearRespuestaGetTransacciones(respuestaXml);
    if (parsed.hayError) {
      const detalle = parsed.errores.map((e) => `[${e.codigo}] ${e.descripcion}`).join('; ');
      throw new BadGatewayException(`ANMAT informó error funcional: ${detalle || 'sin detalle'}`);
    }

    return parsed.transacciones;
  }
}
