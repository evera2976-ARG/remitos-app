import { RemitoVistaModel } from '../remitos/model/remito-service.model';
import { OrdenConsultaEnum } from './model/consulta-service.enum';

type Comparador = (a: RemitoVistaModel, b: RemitoVistaModel) => number;

const nulosAlFinal = (v: number | null) => v ?? -1;

/**
 * Estrategias de orden del listado (patrón Strategy en su forma más simple):
 * cada criterio es una función. Para sumar un orden nuevo: un valor en
 * OrdenConsultaEnum y una entrada acá; el servicio no cambia.
 */
export const COMPARADORES: Record<OrdenConsultaEnum, Comparador | null> = {
  // Ya llega ordenado por fecha desde el repositorio.
  [OrdenConsultaEnum.RECIENTE]: null,
  [OrdenConsultaEnum.DEMORA]: (a, b) => nulosAlFinal(b.demoraDias) - nulosAlFinal(a.demoraDias),
  [OrdenConsultaEnum.DURACION]: (a, b) =>
    nulosAlFinal(b.duracionHabiles) - nulosAlFinal(a.duracionHabiles),
};
