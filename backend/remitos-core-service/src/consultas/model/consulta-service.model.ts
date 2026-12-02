import { Kpis } from '../../domain';
import { RemitoVistaModel } from '../../remitos/model/remito-service.model';

/** CONTRATO CON EL FRONT: respuesta de GET /consultas. */
export class ConsultaScreenModel {
  public total: number;
  public kpis: Kpis;
  public items: RemitoVistaModel[];

  constructor(data: { total: number; kpis: Kpis; items: RemitoVistaModel[] }) {
    this.total = data.total;
    this.kpis = data.kpis;
    this.items = data.items;
  }
}
