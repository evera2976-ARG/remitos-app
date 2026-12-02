import { Pipe, PipeTransform } from '@angular/core';

/** Etapas del circuito normal de un remito, en orden. */
export const PASOS = ['Pedido nuevo', 'En farmacia', 'Entrega', 'Para presentar', 'Presentado'];

const PASO_DE_ESTADO: Record<string, number> = {
  'PEDIDO NUEVO': 0,
  'EN FARMACIA': 1,
  'CONFORMADO POR AFILIADO EN VIAJE': 2,
  'CONFORMADO POR PUNTO DE DISPENSA EN VIAJE': 2,
  'CONFORMADO POR PACIENTE EN VIAJE': 2,
  'ENTREGADO AL PACIENTE': 2,
  'DOCUMENTACIÓN EN VIAJE': 3,
  'PARA PRESENTAR': 3,
  PRESENTADO: 4,
};

/** Posición del estado en el circuito (0 a 4), o -1 si está fuera del circuito normal. */
@Pipe({ name: 'paso', standalone: true })
export class PasoPipe implements PipeTransform {
  transform(estado: string | null | undefined): number {
    return estado && estado in PASO_DE_ESTADO ? PASO_DE_ESTADO[estado] : -1;
  }
}

/** Tono visual de una etiqueta según el estado general. */
@Pipe({ name: 'tono', standalone: true })
export class TonoPipe implements PipeTransform {
  transform(estadoGeneral: string | null | undefined): string {
    switch (estadoGeneral) {
      case 'PROCESO FINALIZADO':
        return 'fin';
      case 'EN PROCESO':
        return 'proceso';
      case 'PEDIDO NUEVO':
        return 'nuevo';
      case null:
      case undefined:
        return 'neutro';
      default:
        return 'problema';
    }
  }
}
