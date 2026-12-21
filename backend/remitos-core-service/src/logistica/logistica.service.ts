import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { RemitosConfig } from '../config/remitos-config';
import { dateAIso, normalizarNumeroRemito } from '../domain';
import { RemitosRepository } from '../remitos/remitos.repository';
import { generarEtiquetaPdf } from './etiqueta-pdf.util';
import {
  LOGISTICA_STRATEGIES,
  LogisticaStrategy,
  OperadorLogistico,
  ResultadoCancelacionRetiro,
  ResultadoRetiroLogistico,
  ResultadoTrackingLogistico,
} from './logistica.port';

/** Estados en los que la orden aún no fue retirada por el correo y admite cancelación. */
const ESTADOS_CANCELABLES = new Set(['SOLICITADO', 'PENDIENTE_RETIRO']);
import { CrearRetiroDto } from './logistica.dto';

/**
 * Contexto del patrón **Strategy** para logística.
 * Resuelve en tiempo de ejecución el adaptador (`OcaAdapter` o `AndreaniAdapter`)
 * a partir del mapa de estrategias registradas, sin acoplarse a implementaciones concretas.
 */
@Injectable()
export class LogisticaService {
  constructor(
    private readonly repo: RemitosRepository,
    private readonly config: RemitosConfig,
    @Inject(LOGISTICA_STRATEGIES)
    private readonly estrategias: ReadonlyMap<OperadorLogistico, LogisticaStrategy>,
  ) {}

  async consultarTracking(
    numero: string,
    operador?: string,
    numeroEnvio?: string,
  ): Promise<ResultadoTrackingLogistico> {
    const remito = await this.buscarRemitoObligatorio(numero);
    const estrategia = this.seleccionarEstrategia(operador ?? remito.logisticaOperador ?? undefined);

    const resultado = await estrategia.consultarTracking({
      numeroInterno: remito.numero,
      numeroProveedor: remito.remitoProveedor,
      numeroEnvio: numeroEnvio ?? remito.logisticaNumeroEnvio ?? undefined,
      farmacia: remito.farmacia?.nombre ?? null,
      localidad: remito.farmacia?.localidad?.nombre ?? null,
      provincia: remito.farmacia?.localidad?.provincia.nombre ?? null,
      fechaRemitoIso: remito.fechaRemito ? dateAIso(remito.fechaRemito) : null,
      fechaPresentacionIso: remito.fechaPresentacion
        ? dateAIso(remito.fechaPresentacion)
        : null,
    });

    // Sincroniza en base el último estado de tracking cuando el remito ya tiene orden de retiro.
    if (remito.logisticaOrdenRetiro && typeof this.repo.actualizarLogistica === 'function') {
      await this.repo.actualizarLogistica(remito.numero, {
        logisticaEstado: resultado.estadoActual,
      });
    }

    return resultado;
  }

  async crearRetiro(
    numero: string,
    dto: CrearRetiroDto,
  ): Promise<ResultadoRetiroLogistico> {
    const estrategia = this.seleccionarEstrategia(dto.operador);
    const remito = await this.buscarRemitoObligatorio(numero);

    const resultado = await estrategia.crearRetiro({
      numeroInterno: remito.numero,
      numeroProveedor: remito.remitoProveedor,
      farmacia: remito.farmacia?.nombre ?? null,
      localidad: remito.farmacia?.localidad?.nombre ?? null,
      provincia: remito.farmacia?.localidad?.provincia.nombre ?? null,
      afiliado: remito.afiliado?.nombre ?? null,
      bultos: dto.bultos ?? 1,
      pesoKg: dto.pesoKg ?? 1,
      observaciones: dto.observaciones,
    });

    if (typeof this.repo.actualizarLogistica === 'function') {
      await this.repo.actualizarLogistica(remito.numero, {
        logisticaOperador: resultado.operador,
        logisticaOrdenRetiro: resultado.ordenRetiro,
        logisticaNumeroEnvio: resultado.numeroEnvio,
        logisticaEstado: resultado.estado,
        logisticaEtiquetaUrl: resultado.etiquetaUrl,
      });
    }

    return resultado;
  }

  /** Genera el PDF de la etiqueta logística del remito (requiere orden de retiro generada). */
  async obtenerEtiquetaPdf(numero: string): Promise<{ filename: string; buffer: Buffer }> {
    const remito = await this.buscarRemitoObligatorio(numero);
    if (!remito.logisticaOrdenRetiro || !remito.logisticaOperador) {
      throw new NotFoundException(
        `El remito ${remito.numero} todavía no tiene una orden de retiro generada.`,
      );
    }

    const buffer = generarEtiquetaPdf({
      operador: remito.logisticaOperador,
      ordenRetiro: remito.logisticaOrdenRetiro,
      numeroEnvio: remito.logisticaNumeroEnvio ?? remito.logisticaOrdenRetiro,
      numeroInterno: remito.numero,
      numeroProveedor: remito.remitoProveedor,
      farmacia: remito.farmacia?.nombre ?? null,
      localidad: remito.farmacia?.localidad?.nombre ?? null,
      provincia: remito.farmacia?.localidad?.provincia.nombre ?? null,
      afiliado: remito.afiliado?.nombre ?? null,
      estado: remito.logisticaEstado ?? 'SOLICITADO',
      fecha: new Date().toISOString().slice(0, 10),
    });

    return {
      filename: `etiqueta-${remito.logisticaOperador.toLowerCase()}-${remito.numero}.pdf`,
      buffer,
    };
  }

  /**
   * Cancela una orden de retiro siempre que la logística todavía no haya retirado el pedido
   * (`SOLICITADO` o `PENDIENTE_RETIRO`) y limpia los datos logísticos del remito.
   */
  async cancelarRetiro(numero: string): Promise<ResultadoCancelacionRetiro> {
    const remito = await this.buscarRemitoObligatorio(numero);
    if (!remito.logisticaOrdenRetiro || !remito.logisticaOperador) {
      throw new NotFoundException(
        `El remito ${remito.numero} no tiene una orden de retiro activa para cancelar.`,
      );
    }

    const estadoActual = remito.logisticaEstado ?? 'SOLICITADO';
    if (!ESTADOS_CANCELABLES.has(estadoActual)) {
      throw new BadRequestException(
        `No se puede cancelar la orden ${remito.logisticaOrdenRetiro} porque el envío ya figura en estado ${estadoActual}.`,
      );
    }

    const estrategia = this.seleccionarEstrategia(remito.logisticaOperador);
    const resultado = await estrategia.cancelarRetiro({
      numeroInterno: remito.numero,
      ordenRetiro: remito.logisticaOrdenRetiro,
      numeroEnvio: remito.logisticaNumeroEnvio,
    });

    if (typeof this.repo.actualizarLogistica === 'function') {
      await this.repo.actualizarLogistica(remito.numero, {
        logisticaOperador: null,
        logisticaOrdenRetiro: null,
        logisticaNumeroEnvio: null,
        logisticaEstado: null,
        logisticaEtiquetaUrl: null,
      });
    }

    return resultado;
  }

  private seleccionarEstrategia(operador?: string): LogisticaStrategy {
    const clave = (operador?.trim().toUpperCase() ||
      this.config.logistica.operadorDefault) as OperadorLogistico;

    const estrategia = this.estrategias.get(clave);
    if (!estrategia) {
      throw new BadRequestException(
        `Operador logístico no soportado: ${clave}. Opciones válidas: OCA, ANDREANI.`,
      );
    }
    return estrategia;
  }

  private async buscarRemitoObligatorio(numero: string) {
    const limpio = normalizarNumeroRemito(numero);
    const remito = await this.repo.buscarPorNumero(limpio);
    if (!remito) {
      throw new NotFoundException(`No existe el remito ${limpio}.`);
    }
    return remito;
  }
}
