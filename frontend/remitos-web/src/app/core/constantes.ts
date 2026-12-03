import { CampoForm } from './models';

/** Campos editables del formulario (mismo orden que la planilla). */
export const CAMPOS: CampoForm[] = [
  { clave: 'fechaRemito', etiqueta: 'Fecha remito', tipo: 'date' },
  { clave: 'fechaRecupero', etiqueta: 'Fecha recupero / orden', tipo: 'date' },
  { clave: 'obsRed', etiqueta: 'Obs. red', tipo: 'text' },
  { clave: 'oc', etiqueta: 'OC', tipo: 'text' },
  { clave: 'fechaPv', etiqueta: 'Fecha PV', tipo: 'date' },
  { clave: 'recepcionFarmacia', etiqueta: 'Recepción farmacia', tipo: 'date' },
  { clave: 'fechaConfFarmacia', etiqueta: 'Fecha conf. farmacia', tipo: 'date' },
  { clave: 'retiroAfiliado', etiqueta: 'Retiro afiliado', tipo: 'date' },
  { clave: 'fechaConfPaciente', etiqueta: 'Fecha conf. paciente', tipo: 'date' },
  { clave: 'fechaPresentacion', etiqueta: 'Fecha presentación', tipo: 'date' },
];

/**
 * Valores para los filtros de Consultas. Son los mismos que define el backend
 * (backend/.../src/domain/estados.ts): si allá cambian, hay que actualizarlos acá. 
 * Lo ideal a futuro sería que el backend las exponga en un endpoint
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
  'MAL PRESENTADO',
  'DOC EN SB CON PROBLEMAS DE RECETA - EN RESOLUCION',
  'DOC EN SB CON PROBLEMAS DE RECETA - ESTANCADO',
  'ANULADO / DEVOLUCIÓN',
  'DOCUMENTACIÓN EN VIAJE',
  'CONFORMADO POR PACIENTE EN VIAJE',
  'DOCUMENTACIÓN DEMORADA',
  'DOCUMENTACIÓN EXTRAVIADA',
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
