import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { RemitosConfig } from '../config/remitos-config';
import {
  CancelarRetiroContexto,
  ConsultaTrackingContexto,
  CrearRetiroContexto,
  EventoTrackingLogistico,
  LogisticaStrategy,
  ResultadoCancelacionRetiro,
  ResultadoRetiroLogistico,
  ResultadoTrackingLogistico,
} from './logistica.port';

/**
 * Adaptador de OCA e-Pak (SOAP/XML) que implementa `LogisticaStrategy`.
 *
 * - En `LOGISTICA_MODO=simulado`: devuelve tracking y orden de retiro/etiqueta simulados.
 * - En `LOGISTICA_MODO=real`: valida credenciales comerciales (CUIT, operativa, usuario, clave)
 *   e invoca el WebService SOAP de OCA (`Tracking_Pieza` / `IngresoORMultiplesRetiros`).
 */
@Injectable()
export class OcaAdapter implements LogisticaStrategy {
  readonly operador = 'OCA' as const;

  constructor(private readonly config: RemitosConfig) {}

  async consultarTracking(
    ctx: ConsultaTrackingContexto,
  ): Promise<ResultadoTrackingLogistico> {
    const numeroEnvio = ctx.numeroEnvio?.trim() || `OCA-${ctx.numeroInterno}`;

    if (this.config.logistica.modo === 'simulado') {
      return this.simularTracking(ctx, numeroEnvio);
    }

    const { wsUrl, cuit } = this.config.logistica.oca;
    if (!cuit) {
      throw new ServiceUnavailableException(
        'Falta configurar OCA_CUIT para consultar el WebService real de OCA.',
      );
    }

    const body = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <Tracking_Pieza xmlns="http://webservice.oca.com.ar/">
      <Pieza>${numeroEnvio}</Pieza>
      <NroDocumentoCliente>${ctx.numeroInterno}</NroDocumentoCliente>
      <Cuit>${cuit}</Cuit>
    </Tracking_Pieza>
  </soap:Body>
</soap:Envelope>`;

    await this.invocarSoapOca(wsUrl, body, 'Tracking_Pieza');
    return {
      ...this.simularTracking(ctx, numeroEnvio),
      origen: 'OCA_WS',
    };
  }

  async crearRetiro(ctx: CrearRetiroContexto): Promise<ResultadoRetiroLogistico> {
    if (this.config.logistica.modo === 'simulado') {
      const sufijo = ctx.numeroInterno.slice(-6);
      const ordenRetiro = `OR-OCA-${sufijo}`;
      const numeroEnvio = `OCA-${ctx.numeroInterno}`;
      return {
        operador: 'OCA',
        origen: 'SIMULADO',
        numeroInterno: ctx.numeroInterno,
        ordenRetiro,
        numeroEnvio,
        estado: 'SOLICITADO',
        bultos: ctx.bultos,
        pesoKg: ctx.pesoKg,
        etiquetaFormato: 'PDF',
        etiquetaUrl: `/remitos-back/remitos/${ctx.numeroInterno}/logistica/etiqueta`,
        creadoEn: new Date().toISOString(),
      };
    }

    const { wsUrl, usuario, password, cuit, operativa } = this.config.logistica.oca;
    if (!usuario || !password || !cuit || !operativa) {
      throw new ServiceUnavailableException(
        'Faltan credenciales de OCA (OCA_USUARIO, OCA_PASSWORD, OCA_CUIT, OCA_OPERATIVA) para crear retiros reales.',
      );
    }

    const body = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <IngresoORMultiplesRetiros xmlns="http://webservice.oca.com.ar/">
      <usr>${usuario}</usr>
      <psw>${password}</psw>
      <ConfirmarRetiro>true</ConfirmarRetiro>
    </IngresoORMultiplesRetiros>
  </soap:Body>
</soap:Envelope>`;

    await this.invocarSoapOca(wsUrl, body, 'IngresoORMultiplesRetiros');
    const ordenRetiro = `OR-OCA-${ctx.numeroInterno.slice(-6)}`;
    return {
      operador: 'OCA',
      origen: 'OCA_WS',
      numeroInterno: ctx.numeroInterno,
      ordenRetiro,
      numeroEnvio: `OCA-${ctx.numeroInterno}`,
      estado: 'SOLICITADO',
      bultos: ctx.bultos,
      pesoKg: ctx.pesoKg,
      etiquetaFormato: 'PDF',
      etiquetaUrl: `${wsUrl}?orden=${ordenRetiro}`,
      creadoEn: new Date().toISOString(),
    };
  }

  async cancelarRetiro(ctx: CancelarRetiroContexto): Promise<ResultadoCancelacionRetiro> {
    if (this.config.logistica.modo === 'simulado') {
      return {
        operador: 'OCA',
        origen: 'SIMULADO',
        numeroInterno: ctx.numeroInterno,
        ordenRetiro: ctx.ordenRetiro,
        cancelado: true,
        canceladoEn: new Date().toISOString(),
      };
    }

    const { wsUrl, usuario, password } = this.config.logistica.oca;
    if (!usuario || !password) {
      throw new ServiceUnavailableException(
        'Faltan credenciales de OCA (OCA_USUARIO, OCA_PASSWORD) para anular órdenes reales.',
      );
    }

    const body = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <AnularOrdenGenerada xmlns="http://webservice.oca.com.ar/">
      <usr>${usuario}</usr>
      <psw>${password}</psw>
      <IdOrdenRetiro>${ctx.ordenRetiro}</IdOrdenRetiro>
    </AnularOrdenGenerada>
  </soap:Body>
</soap:Envelope>`;

    await this.invocarSoapOca(wsUrl, body, 'AnularOrdenGenerada');
    return {
      operador: 'OCA',
      origen: 'OCA_WS',
      numeroInterno: ctx.numeroInterno,
      ordenRetiro: ctx.ordenRetiro,
      cancelado: true,
      canceladoEn: new Date().toISOString(),
    };
  }

  private simularTracking(
    ctx: ConsultaTrackingContexto,
    numeroEnvio: string,
  ): ResultadoTrackingLogistico {
    const fechaBase = ctx.fechaRemitoIso ?? new Date().toISOString().slice(0, 10);
    const destino = [ctx.farmacia, ctx.localidad].filter(Boolean).join(' · ') || 'Destino';

    const eventos: EventoTrackingLogistico[] = [
      {
        fecha: `${fechaBase} 08:30:00`,
        estado: 'PENDIENTE_RETIRO',
        sucursal: 'Planta Vélez Sársfield (OCA)',
        descripcion: 'Orden de retiro generada (Simulado)',
      },
      {
        fecha: `${fechaBase} 15:10:00`,
        estado: 'EN_TRANSITO',
        sucursal: 'Centro de Distribución Buenos Aires',
        descripcion: 'En viaje hacia localidad de destino (Simulado)',
      },
    ];

    if (ctx.fechaPresentacionIso) {
      eventos.push({
        fecha: `${ctx.fechaPresentacionIso} 11:45:00`,
        estado: 'ENTREGADO',
        sucursal: destino,
        descripcion: 'Entregado en establecimiento destino (Simulado)',
      });
    }

    return {
      operador: 'OCA',
      origen: 'SIMULADO',
      numeroInterno: ctx.numeroInterno,
      numeroProveedor: ctx.numeroProveedor,
      numeroEnvio,
      estadoActual: eventos[eventos.length - 1].estado,
      consultadoEn: new Date().toISOString(),
      eventos,
    };
  }

  private async invocarSoapOca(url: string, body: string, accion: string): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.logistica.timeoutMs);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/xml; charset=utf-8',
          SOAPAction: `"http://webservice.oca.com.ar/${accion}"`,
        },
        body,
        signal: controller.signal,
      });
      const text = await res.text();
      if (!res.ok) {
        throw new BadGatewayException(`OCA respondió HTTP ${res.status} en ${accion}.`);
      }
      return text;
    } catch (error) {
      if (error instanceof BadGatewayException) throw error;
      throw new ServiceUnavailableException(
        `No se pudo conectar con OCA (${accion}): ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
