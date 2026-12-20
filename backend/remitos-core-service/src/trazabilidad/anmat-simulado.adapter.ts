import { Injectable } from '@nestjs/common';
import {
  ConsultaTrazabilidadContexto,
  MovimientoSerieAnmat,
  ResultadoTrazabilidadRemito,
  SerieTrazabilidadAnmat,
  TrazabilidadProvider,
  construirResumenTrazabilidad,
} from './trazabilidad.port';

/**
 * Adaptador simulado para desarrollo y demo (`ANMAT_MODO=simulado`).
 *
 * Permite probar el flujo completo de trazabilidad sin requerir credenciales
 * privadas de agente GLN en el entorno de entrenamiento de ANMAT.
 * Determina de forma determinística si cada serie figura como `INFORMADA` o `CONFIRMADA`
 * según el avance del remito y un hash simple de la serie.
 */
@Injectable()
export class AnmatSimuladoAdapter implements TrazabilidadProvider {
  async consultarRemito(
    ctx: ConsultaTrazabilidadContexto,
  ): Promise<ResultadoTrazabilidadRemito> {
    const fechaBase = ctx.fechaRemitoIso ?? new Date().toISOString().slice(0, 10);
    const fechaConfirmacion =
      ctx.fechaPresentacionIso ?? ctx.fechaRemitoIso ?? new Date().toISOString().slice(0, 10);
    const nRemitoAnmat = ctx.numeroProveedor ?? ctx.numeroInterno;

    const series: SerieTrazabilidadAnmat[] = ctx.itemsConSerie.map((item, idx) => {
      const movimientos: MovimientoSerieAnmat[] = [];
      const hash = this.hashSerie(item.serie);

      // Si el remito ya tiene presentación o está cerrado/confirmado, simulamos CONFIRMADA;
      // si está en curso, alternamos determinísticamente entre INFORMADA y CONFIRMADA
      // para que en la demo se aprecien ambos estados relevantes de ANMAT.
      const yaPresentado =
        Boolean(ctx.fechaPresentacionIso) ||
        ctx.estadoRemito.toLowerCase().includes('presentado') ||
        ctx.estadoRemito.toLowerCase().includes('cerrado');

      const esConfirmada = yaPresentado || hash % 2 === 0;
      const gtinSimulado = `0779${item.sku.replace(/\D/g, '').padStart(10, '0').slice(0, 10)}`;
      const idBase = 900000 + item.itemId * 10 + idx;

      // Todo movimiento confirmado pasó previamente por un envío informado (estado 1)
      movimientos.push({
        idTransaccion: String(idBase + 1),
        estado: 'INFORMADA',
        fechaEvento: `${fechaBase} 09:15:00`,
        fechaTransaccion: `${fechaBase} 09:16:12`,
        idEvento: '101',
        evento: 'Envío de producto a establecimiento (Simulado)',
        gtin: gtinSimulado,
        lote: `L${(hash % 900) + 100}`,
        glnOrigen: '7790001000019',
        razonSocialOrigen: 'Droguería Origen S.A. (Simulado)',
        glnDestino: '7790002000025',
        razonSocialDestino: 'Farmacia Destino (Simulado)',
        numeroRemitoAnmat: nRemitoAnmat,
      });

      if (esConfirmada) {
        movimientos.push({
          idTransaccion: String(idBase + 2),
          estado: 'CONFIRMADA',
          fechaEvento: `${fechaConfirmacion} 14:30:00`,
          fechaTransaccion: `${fechaConfirmacion} 14:31:05`,
          idEvento: '102',
          evento: 'Recepción de producto en establecimiento (Simulado)',
          gtin: gtinSimulado,
          lote: `L${(hash % 900) + 100}`,
          glnOrigen: '7790001000019',
          razonSocialOrigen: 'Droguería Origen S.A. (Simulado)',
          glnDestino: '7790002000025',
          razonSocialDestino: 'Farmacia Destino (Simulado)',
          numeroRemitoAnmat: nRemitoAnmat,
        });
      }

      const tieneInformada = movimientos.some((m) => m.estado === 'INFORMADA');
      const tieneConfirmada = movimientos.some((m) => m.estado === 'CONFIRMADA');

      return {
        itemId: item.itemId,
        sku: item.sku,
        medicamento: item.medicamento,
        serie: item.serie,
        estadoActual: tieneConfirmada ? 'CONFIRMADA' : 'INFORMADA',
        tieneInformada,
        tieneConfirmada,
        movimientos,
      };
    });

    return {
      numeroInterno: ctx.numeroInterno,
      numeroProveedor: ctx.numeroProveedor,
      origen: 'SIMULADO',
      consultadoEn: new Date().toISOString(),
      resumen: construirResumenTrazabilidad(series),
      series,
    };
  }

  private hashSerie(serie: string): number {
    let acc = 0;
    for (let i = 0; i < serie.length; i += 1) {
      acc = (acc * 31 + serie.charCodeAt(i)) % 100000;
    }
    return acc;
  }
}
