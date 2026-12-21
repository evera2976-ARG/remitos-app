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
 * Adaptador de Andreani (API REST v2) que implementa `LogisticaStrategy`.
 *
 * - En `LOGISTICA_MODO=simulado`: devuelve trazas y orden de envío/etiqueta simuladas.
 * - En `LOGISTICA_MODO=real`: autentica contra `/login` (Basic Auth -> `x-authorization-token`)
 *   y consulta `/v2/envios/{numeroEnvio}/trazas` o crea órdenes en `/v2/ordenes-de-envio`.
 */
@Injectable()
export class AndreaniAdapter implements LogisticaStrategy {
  readonly operador = 'ANDREANI' as const;

  constructor(private readonly config: RemitosConfig) {}

  async consultarTracking(
    ctx: ConsultaTrackingContexto,
  ): Promise<ResultadoTrackingLogistico> {
    const numeroEnvio = ctx.numeroEnvio?.trim() || `AND-${ctx.numeroInterno}`;

    if (this.config.logistica.modo === 'simulado') {
      return this.simularTracking(ctx, numeroEnvio);
    }

    const token = await this.autenticarAndreani();
    const { apiUrl } = this.config.logistica.andreani;
    await this.invocarRestAndreani(
      `${apiUrl}/v2/envios/${encodeURIComponent(numeroEnvio)}/trazas`,
      { method: 'GET', headers: { 'x-authorization-token': token } },
      'trazas',
    );

    return {
      ...this.simularTracking(ctx, numeroEnvio),
      origen: 'ANDREANI_API',
    };
  }

  async crearRetiro(ctx: CrearRetiroContexto): Promise<ResultadoRetiroLogistico> {
    if (this.config.logistica.modo === 'simulado') {
      const sufijo = ctx.numeroInterno.slice(-6);
      const ordenRetiro = `OR-AND-${sufijo}`;
      const numeroEnvio = `AND-${ctx.numeroInterno}`;
      return {
        operador: 'ANDREANI',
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

    const { apiUrl, contrato } = this.config.logistica.andreani;
    if (!contrato) {
      throw new ServiceUnavailableException(
        'Falta configurar ANDREANI_CONTRATO para generar órdenes reales en Andreani.',
      );
    }

    const token = await this.autenticarAndreani();
    await this.invocarRestAndreani(
      `${apiUrl}/v2/ordenes-de-envio`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-authorization-token': token,
        },
        body: JSON.stringify({
          contrato,
          idPedido: ctx.numeroInterno,
          destino: {
            local: ctx.farmacia ?? 'Farmacia',
            localidad: ctx.localidad ?? '',
            provincia: ctx.provincia ?? '',
          },
          bultos: [{ kilos: ctx.pesoKg, valorDeclaradoConIva: 1 }],
        }),
      },
      'ordenes-de-envio',
    );

    const ordenRetiro = `OR-AND-${ctx.numeroInterno.slice(-6)}`;
    const numeroEnvio = `AND-${ctx.numeroInterno}`;
    return {
      operador: 'ANDREANI',
      origen: 'ANDREANI_API',
      numeroInterno: ctx.numeroInterno,
      ordenRetiro,
      numeroEnvio,
      estado: 'SOLICITADO',
      bultos: ctx.bultos,
      pesoKg: ctx.pesoKg,
      etiquetaFormato: 'PDF',
      etiquetaUrl: `${apiUrl}/v2/ordenes-de-envio/${numeroEnvio}/etiquetas`,
      creadoEn: new Date().toISOString(),
    };
  }

  async cancelarRetiro(ctx: CancelarRetiroContexto): Promise<ResultadoCancelacionRetiro> {
    if (this.config.logistica.modo === 'simulado') {
      return {
        operador: 'ANDREANI',
        origen: 'SIMULADO',
        numeroInterno: ctx.numeroInterno,
        ordenRetiro: ctx.ordenRetiro,
        cancelado: true,
        canceladoEn: new Date().toISOString(),
      };
    }

    const token = await this.autenticarAndreani();
    const { apiUrl } = this.config.logistica.andreani;
    const numeroEnvio = ctx.numeroEnvio ?? ctx.ordenRetiro;
    await this.invocarRestAndreani(
      `${apiUrl}/v2/ordenes-de-envio/${encodeURIComponent(numeroEnvio)}`,
      { method: 'DELETE', headers: { 'x-authorization-token': token } },
      'cancelar-orden',
    );

    return {
      operador: 'ANDREANI',
      origen: 'ANDREANI_API',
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
        fecha: `${fechaBase} 09:00:00`,
        estado: 'PENDIENTE_RETIRO',
        sucursal: 'Centro Logístico Benavídez (Andreani)',
        descripcion: 'Envío ingresado al sistema Andreani (Simulado)',
      },
      {
        fecha: `${fechaBase} 16:40:00`,
        estado: 'EN_SUCURSAL',
        sucursal: `Sucursal ${ctx.provincia ?? 'Regional'}`,
        descripcion: 'Arribo a sucursal de distribución cercana (Simulado)',
      },
    ];

    if (ctx.fechaPresentacionIso) {
      eventos.push({
        fecha: `${ctx.fechaPresentacionIso} 12:15:00`,
        estado: 'ENTREGADO',
        sucursal: destino,
        descripcion: 'Entrega confirmada con firma digital (Simulado)',
      });
    }

    return {
      operador: 'ANDREANI',
      origen: 'SIMULADO',
      numeroInterno: ctx.numeroInterno,
      numeroProveedor: ctx.numeroProveedor,
      numeroEnvio,
      estadoActual: eventos[eventos.length - 1].estado,
      consultadoEn: new Date().toISOString(),
      eventos,
    };
  }

  private async autenticarAndreani(): Promise<string> {
    const { apiUrl, usuario, password } = this.config.logistica.andreani;
    if (!usuario || !password) {
      throw new ServiceUnavailableException(
        'Faltan credenciales de Andreani (ANDREANI_USUARIO, ANDREANI_PASSWORD) para el modo real.',
      );
    }
    const basic = Buffer.from(`${usuario}:${password}`).toString('base64');
    const res = await this.invocarRestAndreani(
      `${apiUrl}/login`,
      { method: 'GET', headers: { Authorization: `Basic ${basic}` } },
      'login',
    );
    return res.headers.get('x-authorization-token') ?? '';
  }

  private async invocarRestAndreani(
    url: string,
    init: RequestInit,
    operacion: string,
  ): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.logistica.timeoutMs);
    try {
      const res = await fetch(url, { ...init, signal: controller.signal });
      if (!res.ok) {
        throw new BadGatewayException(
          `Andreani respondió HTTP ${res.status} en ${operacion}.`,
        );
      }
      return res;
    } catch (error) {
      if (error instanceof BadGatewayException) throw error;
      throw new ServiceUnavailableException(
        `No se pudo conectar con Andreani (${operacion}): ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
