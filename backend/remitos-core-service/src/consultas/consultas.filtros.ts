import { cumpleFiltroRemito, EstadoRemito } from '../domain';
import { RemitoVistaModel } from '../remitos/model/remito-service.model';
import { ConsultaQueryDto } from './consultas.dto';

export interface ContextoFiltroMemoria {
  query: ConsultaQueryDto;
  estadosPermitidos?: EstadoRemito[];
}

interface ReglaFiltroMemoria {
  aplica: (ctx: ContextoFiltroMemoria) => boolean;
  cumple: (item: RemitoVistaModel, ctx: ContextoFiltroMemoria) => boolean;
}

/**
 * Filtros sobre campos calculados o reglas de sufijo (Strategy declarativo, OCP).
 * Para agregar un filtro en memoria nuevo alcanza con sumar una regla acá
 * sin modificar la lógica de `ConsultasService`.
 */
const REGLAS_FILTRO_MEMORIA: ReadonlyArray<ReglaFiltroMemoria> = [
  {
    aplica: ({ estadosPermitidos }) => Boolean(estadosPermitidos),
    cumple: (item, { estadosPermitidos }) =>
      item.estado !== null && estadosPermitidos!.includes(item.estado),
  },
  {
    aplica: ({ query }) => Boolean(query.remito?.trim()),
    cumple: (item, { query }) => cumpleFiltroRemito(item.numero, query.remito),
  },
  {
    aplica: ({ query }) => Boolean(query.remitoProveedor?.trim()),
    cumple: (item, { query }) =>
      cumpleFiltroRemito(item.remitoProveedor, query.remitoProveedor),
  },
  {
    aplica: ({ query }) => Boolean(query.medidoDesde),
    cumple: (item, { query }) => item.medidoDesde === query.medidoDesde,
  },
  {
    aplica: ({ query }) => query.situacion === 'SIN_DURACION',
    cumple: (item) => item.duracionHabiles === null,
  },
];

/** Aplica únicamente las reglas de filtro activas según `ctx`. */
export function filtrarEnMemoria(
  items: RemitoVistaModel[],
  ctx: ContextoFiltroMemoria,
): RemitoVistaModel[] {
  const activas = REGLAS_FILTRO_MEMORIA.filter((regla) => regla.aplica(ctx));
  if (activas.length === 0) return items;
  return items.filter((item) => activas.every((regla) => regla.cumple(item, ctx)));
}
