import {
  BaseMedicion,
  CambioCampo,
  EstadoGeneral,
  EstadoRemito,
  IsoDate,
  TipoConformidad,
} from '../../domain';

/**
 * CONTRATO CON EL FRONT: lo que la API devuelve para un remito.
 * El mapper (remito.mapper.ts) construye estos objetos a partir de lo que
 * trae Prisma; el front los consume tal cual (frontend/.../core/models.ts).
 */

export class FarmaciaRefModel {
  public id: number;
  public nombre: string;

  constructor(data: { id: number; nombre: string }) {
    this.id = data.id;
    this.nombre = data.nombre;
  }
}

export class AfiliadoRefModel {
  public id: number;
  public nombre: string;
  public obraSocial: string;

  constructor(data: { id: number; nombre: string; obraSocial: string }) {
    this.id = data.id;
    this.nombre = data.nombre;
    this.obraSocial = data.obraSocial;
  }
}

export class RemitoItemModel {
  public id: number;
  public medicamentoId: number;
  public sku: string;
  public medicamento: string;
  public cantidad: number;
  public serieTrazabilidad: string | null;

  constructor(data: {
    id: number;
    medicamentoId: number;
    sku: string;
    medicamento: string;
    cantidad: number;
    serieTrazabilidad: string | null;
  }) {
    this.id = data.id;
    this.medicamentoId = data.medicamentoId;
    this.sku = data.sku;
    this.medicamento = data.medicamento;
    this.cantidad = data.cantidad;
    this.serieTrazabilidad = data.serieTrazabilidad;
  }
}

export type EstadoAnmatResumen = 'INFORMADA' | 'CONFIRMADA' | 'SIN_SERIES';

export class RemitoVistaModel {
  public id: number;
  public numero: string;
  public remitoProveedor: string | null;
  // Campos calculados (no se guardan en la base)
  public estado: EstadoRemito | null;
  public estadoGeneral: EstadoGeneral | null;
  public estadoAnmat: EstadoAnmatResumen;
  public tipoConformidad: TipoConformidad | null;
  public presentado: boolean;
  public demoraDias: number | null;
  public duracionHabiles: number | null;
  public medidoDesde: BaseMedicion;
  // Relaciones
  public farmacia: FarmaciaRefModel | null;
  public localidad: string;
  public provincia: string;
  public afiliado: AfiliadoRefModel | null;
  public items: RemitoItemModel[];
  // Fechas (ISO yyyy-mm-dd)
  public fechaRemito: IsoDate | null;
  public fechaRemitoProveedor: IsoDate | null;
  public fechaRecupero: IsoDate | null;
  public fechaPv: IsoDate | null;
  public fechaConfFarmacia: IsoDate | null;
  public fechaConfPaciente: IsoDate | null;
  public fechaPresentacion: IsoDate | null;
  // Seguimiento
  public telefono: string | null;
  public oc: string | null;
  public recepcionFarmacia: IsoDate | null;
  public retiroAfiliado: IsoDate | null;
  public obsRed: string | null;
  public observacionesPresentar: string | null;
  public estadoManual: string | null;
  public inconvenientes: boolean;
  public detalleInconvenientes: string | null;
  public logisticaOperador: string | null;
  public logisticaOrdenRetiro: string | null;
  public logisticaNumeroEnvio: string | null;
  public logisticaEstado: string | null;
  public logisticaEtiquetaUrl: string | null;
  /** Solo en la respuesta de una actualización: qué campos cambiaron. */
  public cambios?: CambioCampo[];

  constructor(data: {
    id: number;
    numero: string;
    remitoProveedor: string | null;
    estado: EstadoRemito | null;
    estadoGeneral: EstadoGeneral | null;
    estadoAnmat: EstadoAnmatResumen;
    tipoConformidad: TipoConformidad | null;
    presentado: boolean;
    demoraDias: number | null;
    duracionHabiles: number | null;
    medidoDesde: BaseMedicion;
    farmacia: FarmaciaRefModel | null;
    localidad: string;
    provincia: string;
    afiliado: AfiliadoRefModel | null;
    items: RemitoItemModel[];
    fechaRemito: IsoDate | null;
    fechaRemitoProveedor: IsoDate | null;
    fechaRecupero: IsoDate | null;
    fechaPv: IsoDate | null;
    fechaConfFarmacia: IsoDate | null;
    fechaConfPaciente: IsoDate | null;
    fechaPresentacion: IsoDate | null;
    telefono: string | null;
    oc: string | null;
    recepcionFarmacia: IsoDate | null;
    retiroAfiliado: IsoDate | null;
    obsRed: string | null;
    observacionesPresentar: string | null;
    estadoManual: string | null;
    inconvenientes: boolean;
    detalleInconvenientes: string | null;
    logisticaOperador: string | null;
    logisticaOrdenRetiro: string | null;
    logisticaNumeroEnvio: string | null;
    logisticaEstado: string | null;
    logisticaEtiquetaUrl: string | null;
  }) {
    this.id = data.id;
    this.numero = data.numero;
    this.remitoProveedor = data.remitoProveedor;
    this.estado = data.estado;
    this.estadoGeneral = data.estadoGeneral;
    this.estadoAnmat = data.estadoAnmat;
    this.tipoConformidad = data.tipoConformidad;
    this.presentado = data.presentado;
    this.demoraDias = data.demoraDias;
    this.duracionHabiles = data.duracionHabiles;
    this.medidoDesde = data.medidoDesde;
    this.farmacia = data.farmacia;
    this.localidad = data.localidad;
    this.provincia = data.provincia;
    this.afiliado = data.afiliado;
    this.items = data.items;
    this.fechaRemito = data.fechaRemito;
    this.fechaRemitoProveedor = data.fechaRemitoProveedor;
    this.fechaRecupero = data.fechaRecupero;
    this.fechaPv = data.fechaPv;
    this.fechaConfFarmacia = data.fechaConfFarmacia;
    this.fechaConfPaciente = data.fechaConfPaciente;
    this.fechaPresentacion = data.fechaPresentacion;
    this.telefono = data.telefono;
    this.oc = data.oc;
    this.recepcionFarmacia = data.recepcionFarmacia;
    this.retiroAfiliado = data.retiroAfiliado;
    this.obsRed = data.obsRed;
    this.observacionesPresentar = data.observacionesPresentar;
    this.estadoManual = data.estadoManual;
    this.inconvenientes = data.inconvenientes;
    this.detalleInconvenientes = data.detalleInconvenientes;
    this.logisticaOperador = data.logisticaOperador;
    this.logisticaOrdenRetiro = data.logisticaOrdenRetiro;
    this.logisticaNumeroEnvio = data.logisticaNumeroEnvio;
    this.logisticaEstado = data.logisticaEstado;
    this.logisticaEtiquetaUrl = data.logisticaEtiquetaUrl;
  }
}
