import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { dateAIso, normalizarNumeroRemito } from '../domain';
import { RemitosRepository } from '../remitos/remitos.repository';
import {
  ConsultaTrazabilidadContexto,
  ResultadoTrazabilidadRemito,
  TRAZABILIDAD_PROVIDER,
  TrazabilidadProvider,
} from './trazabilidad.port';

/**
 * Servicio de aplicación para consultar la trazabilidad ANMAT de un remito.
 * Busca el remito en la base local, extrae las series de sus ítems y delega
 * la consulta al proveedor configurado (`AnmatSoapAdapter` o `AnmatSimuladoAdapter`).
 */
@Injectable()
export class TrazabilidadService {
  constructor(
    private readonly repo: RemitosRepository,
    @Inject(TRAZABILIDAD_PROVIDER)
    private readonly provider: TrazabilidadProvider,
  ) {}

  async consultarPorRemito(numero: string): Promise<ResultadoTrazabilidadRemito> {
    const limpio = normalizarNumeroRemito(numero);
    const remito = await this.repo.buscarPorNumero(limpio);
    if (!remito) {
      throw new NotFoundException(`No existe el remito ${limpio}.`);
    }

    const itemsConSerie = remito.items
      .filter((it) => Boolean(it.serieTrazabilidad && it.serieTrazabilidad.trim().length > 0))
      .map((it) => ({
        itemId: it.id,
        sku: it.medicamento.sku,
        medicamento: it.medicamento.nombre,
        serie: it.serieTrazabilidad!.trim(),
      }));

    const ctx: ConsultaTrazabilidadContexto = {
      numeroInterno: remito.numero,
      numeroProveedor: remito.remitoProveedor,
      fechaRemitoIso: remito.fechaRemito ? dateAIso(remito.fechaRemito) : null,
      fechaPresentacionIso: remito.fechaPresentacion ? dateAIso(remito.fechaPresentacion) : null,
      estadoRemito: remito.estadoManual ?? (remito.fechaPresentacion ? 'Presentado' : 'En curso'),
      itemsConSerie,
    };

    return this.provider.consultarRemito(ctx);
  }
}
