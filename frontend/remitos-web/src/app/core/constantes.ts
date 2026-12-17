import { CampoForm } from './models';

export const ESTADOS_MANUALES = [
  'MAL PRESENTADO',
  'DOC EN SB CON PROBLEMAS DE RECETA - EN RESOLUCION',
  'DOC EN SB CON PROBLEMAS DE RECETA - ESTANCADO',
  'ANULADO / DEVOLUCIÓN',
  'DOCUMENTACIÓN EN VIAJE',
  'CONFORMADO POR PACIENTE EN VIAJE',
  'DOCUMENTACIÓN DEMORADA',
  'DOCUMENTACIÓN EXTRAVIADA',
];

/** Campos editables del formulario (alineados con SCHEMA de Apps Script). */
export const CAMPOS: CampoForm[] = [
  { clave: 'fechaRemito', etiqueta: 'Fecha remito interno (R1209)', tipo: 'date' },
  {
    clave: 'remitoProveedor',
    etiqueta: 'Remito proveedor (R1213)',
    tipo: 'text',
    placeholder: 'Ej: 25 o R1213-00000025',
  },
  { clave: 'fechaRemitoProveedor', etiqueta: 'Fecha remito proveedor (R1213)', tipo: 'date' },
  {
    clave: 'telefono',
    etiqueta: 'Teléfono',
    tipo: 'text',
    placeholder: 'Ej: +54 9 3584 123456',
  },
  { clave: 'fechaRecupero', etiqueta: 'Fecha recupero / orden', tipo: 'date', soloActualizar: true },
  { clave: 'obsRed', etiqueta: 'Obs. red', tipo: 'text' },
  { clave: 'oc', etiqueta: 'OC', tipo: 'text' },
  { clave: 'fechaPv', etiqueta: 'Fecha PV', tipo: 'date' },
  { clave: 'recepcionFarmacia', etiqueta: 'Recepción farmacia', tipo: 'date', soloActualizar: true },
  { clave: 'fechaConfFarmacia', etiqueta: 'Fecha conf. farmacia', tipo: 'date', soloActualizar: true },
  { clave: 'retiroAfiliado', etiqueta: 'Retiro afiliado', tipo: 'date', soloActualizar: true },
  { clave: 'fechaConfPaciente', etiqueta: 'Fecha conf. paciente', tipo: 'date', soloActualizar: true },
  { clave: 'fechaPresentacion', etiqueta: 'Fecha presentación', tipo: 'date', soloActualizar: true },
  { clave: 'inconvenientes', etiqueta: 'Tiene inconvenientes', tipo: 'checkbox', soloActualizar: true },
  { clave: 'detalleInconvenientes', etiqueta: 'Detalle inconvenientes', tipo: 'text', soloActualizar: true },
  {
    clave: 'estadoManual',
    etiqueta: 'Estado manual',
    tipo: 'select',
    opciones: ESTADOS_MANUALES,
    soloActualizar: true,
  },
];

/**
 * Valores para los filtros de Consultas. Son los mismos que define el backend
 * (backend/.../src/domain/estados.ts): si allá cambian, hay que actualizarlos acá.
 */
export const ESTADOS = [
  'PEDIDO NUEVO',
  'EN FARMACIA',
  'CONFORMADO POR AFILIADO EN VIAJE',
  'CONFORMADO POR PUNTO DE DISPENSA EN VIAJE',
  'ENTREGADO AL PACIENTE',
  'PARA PRESENTAR',
  'PRESENTADO',
  'DOCUMENTACION CON PROBLEMAS',
  'PEDIDO ANULADO',
  ...ESTADOS_MANUALES,
];

export const ESTADOS_GENERALES = [
  'PEDIDO NUEVO',
  'EN PROCESO',
  'PROCESO FINALIZADO',
  'DOC. CON PROBLEMAS',
  'DOC EN SB CON PROBLEMAS',
  'ANULACIONES/DEVOLUCIONES',
  'DOC CON PROBLEMAS EN FARMACIA O CON OPERADOR LOGISTICO',
];
