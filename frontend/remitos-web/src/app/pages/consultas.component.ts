import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiService, mensajeDeError } from '../core/api.service';
import { ESTADOS, ESTADOS_GENERALES } from '../core/constantes';
import { exportarRemitosCsv } from '../core/csv.utils';
import { ConsultaRespuesta, ObraSocial } from '../core/models';
import { TonoPipe } from '../core/ui';

const FILTROS_INICIALES = {
  estado: '',
  estadoGeneral: '',
  situacion: '',
  inconvenientes: '',
  obraSocialId: '',
  medidoDesde: '',
  farmacia: '',
  remito: '',
  remitoProveedor: '',
  numeroSerie: '',
  orden: 'reciente',
  texto: '',
};

@Component({
  selector: 'app-consultas',
  standalone: true,
  imports: [FormsModule, TonoPipe],
  templateUrl: './consultas.component.html',
  styleUrls: ['./consultas.component.css'],
})
export class ConsultasComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);

  estados = ESTADOS;
  generales = ESTADOS_GENERALES;
  obrasSociales = signal<ObraSocial[]>([]);
  f = { ...FILTROS_INICIALES };
  res = signal<ConsultaRespuesta | null>(null);
  error = signal('');

  ngOnInit() {
    this.api.obrasSociales().subscribe({
      next: (lista) => this.obrasSociales.set(lista),
      error: () => {},
    });

    // Aplica filtros recibidos desde los accesos rápidos de Inicio.
    const qp = this.route.snapshot.queryParamMap;
    const estado = qp.get('estado');
    const estadoGeneral = qp.get('estadoGeneral');
    if (estado) this.f.estado = estado;
    if (estadoGeneral) this.f.estadoGeneral = estadoGeneral;

    this.consultar();
  }

  consultar() {
    this.error.set('');
    this.api.consultar({ ...this.f }).subscribe({
      next: (r) => this.res.set(r),
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  limpiar() {
    this.f = { ...FILTROS_INICIALES };
    this.consultar();
  }

  /** Delega la generación y descarga segura del CSV al utilitario puro `csv.utils.ts`. */
  descargarCsv() {
    exportarRemitosCsv(this.res()?.items ?? []);
  }
}
