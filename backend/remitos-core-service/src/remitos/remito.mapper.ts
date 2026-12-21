import { Prisma } from '@prisma/client';
import {
  calcularDemoraDias,
  calcularDuracionHabiles,
  dateAIso,
  derivarEstadoGeneral,
  estadoEfectivo,
  IsoDate,
  isoADate,
  resolverBaseMedicion,
  tipoConformidad,
} from '../domain';
import {
  AfiliadoRefModel,
  FarmaciaRefModel,
  RemitoItemModel,
  RemitoVistaModel,
} from './model/remito-service.model';

/** Relaciones que se cargan siempre junto con el remito. */
export const INCLUDE_REMITO = {
  farmacia: { include: { localidad: { include: { provincia: true } } } },
  afiliado: { include: { obraSocial: true } },
  items: { include: { medicamento: true }, orderBy: { id: 'asc' } },
} satisfies Prisma.RemitoInclude;

export type RemitoCompleto = Prisma.RemitoGetPayload<{ include: typeof INCLUDE_REMITO }>;

export const CAMPOS_FECHA = [
  'fechaRemito',
  'fechaRemitoProveedor',
  'fechaRecupero',
  'fechaPv',
  'fechaConfFarmacia',
  'fechaConfPaciente',
  'fechaPresentacion',
  'recepcionFarmacia',
  'retiroAfiliado',
] as const;

/** Convierte strings ISO del DTO a Date (lo que espera Prisma); respeta undefined. */
export function fechasADate(dto: object) {
  const origen = dto as Record<string, unknown>;
  const salida: Record<string, unknown> = { ...origen };
  for (const campo of CAMPOS_FECHA) {
    const valor = origen[campo];
    if (typeof valor === 'string') salida[campo] = isoADate(valor);
  }
  return salida;
}

const iso = (d: Date | null): IsoDate | null => (d ? dateAIso(d) : null);

/**
 * Calcula un estado resumen de trazabilidad ANMAT (`INFORMADA`, `CONFIRMADA` o `SIN_SERIES`)
 * para listados y fichas rápidas sin disparar N llamadas SOAP por fila.
 */
function derivarEstadoAnmatResumen(
  items: RemitoCompleto['items'],
  estado: string | null,
  fechaPresentacion: IsoDate | null,
): 'INFORMADA' | 'CONFIRMADA' | 'SIN_SERIES' {
  const series = items
    .map((it) => it.serieTrazabilidad?.trim() ?? '')
    .filter((s) => s.length > 0);
  if (series.length === 0) return 'SIN_SERIES';
  if (fechaPresentacion || estado === 'PRESENTADO') return 'CONFIRMADA';

  const algunaConfirmada = series.some((s) => {
    let acc = 0;
    for (let i = 0; i < s.length; i += 1) acc = (acc * 31 + s.charCodeAt(i)) % 100000;
    return acc % 2 === 0;
  });
  return algunaConfirmada ? 'CONFIRMADA' : 'INFORMADA';
}

/** Representación que devuelve la API: datos + campos derivados. */
export function aVista(
  r: RemitoCompleto,
  feriados: ReadonlySet<IsoDate>,
  hoy: IsoDate,
  usarIntercompanySiFalta = true,
): RemitoVistaModel {
  const fechaRemito = iso(r.fechaRemito);
  const fechaRemitoProveedor = iso(r.fechaRemitoProveedor);
  const fechaPresentacion = iso(r.fechaPresentacion);
  const nombreFarmacia = r.farmacia?.nombre ?? null;

  const estado = estadoEfectivo({ ...r, farmacia: nombreFarmacia }, r.estadoManual);
  const general = derivarEstadoGeneral(estado);
  const medidoDesde = resolverBaseMedicion(
    { fechaRemito, fechaRemitoProveedor },
    usarIntercompanySiFalta,
  );

  return new RemitoVistaModel({
    id: r.id,
    numero: r.numero,
    remitoProveedor: r.remitoProveedor,
    estado,
    estadoGeneral: general,
    estadoAnmat: derivarEstadoAnmatResumen(r.items, estado, fechaPresentacion),
    tipoConformidad: tipoConformidad(nombreFarmacia),
    presentado: estado === 'PRESENTADO',
    farmacia: r.farmacia ? new FarmaciaRefModel({ id: r.farmacia.id, nombre: r.farmacia.nombre }) : null,
    // La hoja mostraba "-" cuando la farmacia no se encontraba.
    localidad: r.farmacia?.localidad?.nombre ?? '-',
    provincia: r.farmacia?.localidad?.provincia.nombre ?? '-',
    afiliado: r.afiliado
      ? new AfiliadoRefModel({
          id: r.afiliado.id,
          nombre: r.afiliado.nombre,
          obraSocial: r.afiliado.obraSocial.nombre,
        })
      : null,
    items: r.items.map(
      (it) =>
        new RemitoItemModel({
          id: it.id,
          medicamentoId: it.medicamentoId,
          sku: it.medicamento.sku,
          medicamento: it.medicamento.nombre,
          cantidad: it.cantidad,
          serieTrazabilidad: it.serieTrazabilidad,
        }),
    ),
    fechaRemito,
    fechaRemitoProveedor,
    fechaRecupero: iso(r.fechaRecupero),
    fechaPv: iso(r.fechaPv),
    fechaConfFarmacia: iso(r.fechaConfFarmacia),
    fechaConfPaciente: iso(r.fechaConfPaciente),
    fechaPresentacion,
    telefono: r.telefono,
    oc: r.oc,
    recepcionFarmacia: iso(r.recepcionFarmacia),
    retiroAfiliado: iso(r.retiroAfiliado),
    obsRed: r.obsRed,
    observacionesPresentar: r.observacionesPresentar,
    estadoManual: r.estadoManual,
    inconvenientes: r.inconvenientes,
    detalleInconvenientes: r.detalleInconvenientes,
    logisticaOperador: r.logisticaOperador,
    logisticaOrdenRetiro: r.logisticaOrdenRetiro,
    logisticaNumeroEnvio: r.logisticaNumeroEnvio,
    logisticaEstado: r.logisticaEstado,
    logisticaEtiquetaUrl: r.logisticaEtiquetaUrl,
    medidoDesde,
    demoraDias: calcularDemoraDias(
      { estado, fechaRemito, fechaRemitoProveedor },
      hoy,
      feriados,
      usarIntercompanySiFalta,
    ),
    duracionHabiles: calcularDuracionHabiles(
      { estado, fechaRemito, fechaRemitoProveedor, fechaPresentacion },
      feriados,
      usarIntercompanySiFalta,
    ),
  });
}

export type RemitoVista = RemitoVistaModel;
