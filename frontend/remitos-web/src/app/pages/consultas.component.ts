import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, finalize, of } from 'rxjs';
import { ApiService, mensajeDeError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ESTADOS, ESTADOS_GENERALES } from '../core/constantes';
import { exportarRemitosCsv } from '../core/csv.utils';
import { ConsultaRespuesta, ObraSocial, OperadorLogistico, Remito } from '../core/models';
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
  imports: [FormsModule, RouterLink, TonoPipe],
  templateUrl: './consultas.component.html',
  styleUrls: ['./consultas.component.css'],
})
export class ConsultasComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  readonly auth = inject(AuthService);

  estados = ESTADOS;
  generales = ESTADOS_GENERALES;
  obrasSociales = signal<ObraSocial[]>([]);
  f = { ...FILTROS_INICIALES };
  res = signal<ConsultaRespuesta | null>(null);
  error = signal('');
  operadoresFila: Record<string, OperadorLogistico> = {};
  procesandoLogistica = signal<string | null>(null);
  preguntaIa = '';
  interpretacionIa = signal('');
  consultandoIa = signal(false);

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
    this.preguntaIa = '';
    this.interpretacionIa.set('');
    this.consultar();
  }

  /** Traduce una consulta en lenguaje natural a filtros de búsqueda usando el módulo IA. */
  preguntarIa() {
    const q = this.preguntaIa.trim();
    if (!q) return;
    this.consultandoIa.set(true);
    this.error.set('');
    this.api
      .interpretarConsultaIa(q)
      .pipe(
        catchError((e) => {
          this.error.set(mensajeDeError(e));
          return of(null);
        }),
        finalize(() => this.consultandoIa.set(false)),
      )
      .subscribe((res) => {
        if (!res) return;
        this.f = {
          ...FILTROS_INICIALES,
          estadoGeneral: res.filtros.estadoGeneral ?? '',
          situacion: res.filtros.situacion ?? '',
          inconvenientes: res.filtros.inconvenientes ?? '',
          orden: res.filtros.orden ?? 'reciente',
          texto: res.filtros.texto ?? '',
        };
        this.interpretacionIa.set(`${res.interpretacion} (${res.origen})`);
        this.consultar();
      });
  }

  /** Delega la generación y descarga segura del CSV al utilitario puro `csv.utils.ts`. */
  descargarCsv() {
    exportarRemitosCsv(this.res()?.items ?? []);
  }

  operadorDe(numero: string): OperadorLogistico {
    return this.operadoresFila[numero] ?? 'OCA';
  }

  generarRetiro(item: Remito) {
    const operador = this.operadorDe(item.numero);
    this.error.set('');
    this.procesandoLogistica.set(item.numero);
    this.api
      .crearRetiroLogistica(item.numero, { operador })
      .pipe(
        catchError((e) => {
          this.error.set(mensajeDeError(e));
          return of(null);
        }),
        finalize(() => this.procesandoLogistica.set(null)),
      )
      .subscribe((retiro) => {
        if (!retiro) return;
        this.actualizarFilaLogistica(item.numero, {
          logisticaOperador: retiro.operador,
          logisticaOrdenRetiro: retiro.ordenRetiro,
          logisticaNumeroEnvio: retiro.numeroEnvio,
          logisticaEstado: retiro.estado,
          logisticaEtiquetaUrl: retiro.etiquetaUrl,
        });
      });
  }

  refrescarTracking(item: Remito) {
    this.error.set('');
    this.procesandoLogistica.set(item.numero);
    this.api
      .trackingLogistica(item.numero, item.logisticaOperador ?? undefined)
      .pipe(
        catchError((e) => {
          this.error.set(mensajeDeError(e));
          return of(null);
        }),
        finalize(() => this.procesandoLogistica.set(null)),
      )
      .subscribe((track) => {
        if (!track) return;
        this.actualizarFilaLogistica(item.numero, {
          logisticaOperador: track.operador,
          logisticaNumeroEnvio: track.numeroEnvio,
          logisticaEstado: track.estadoActual,
        });
      });
  }

  private actualizarFilaLogistica(numero: string, parche: Partial<Remito>) {
    const actual = this.res();
    if (!actual) return;
    this.res.set({
      ...actual,
      items: actual.items.map((it) => (it.numero === numero ? { ...it, ...parche } : it)),
    });
  }

  /** Solo se puede cancelar si la logística aún no retiró el envío (`SOLICITADO` o `PENDIENTE_RETIRO`). */
  esCancelable(item: Remito): boolean {
    const est = item.logisticaEstado ?? 'SOLICITADO';
    return est === 'SOLICITADO' || est === 'PENDIENTE_RETIRO';
  }

  /** Descarga el PDF autenticado de la etiqueta logística y lo abre en una pestaña nueva. */
  verEtiqueta(item: Remito) {
    this.error.set('');
    this.api
      .descargarEtiquetaLogistica(item.numero)
      .pipe(
        catchError((e) => {
          this.error.set(mensajeDeError(e));
          return of(null);
        }),
      )
      .subscribe((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank', 'noopener');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      });
  }

  /** Cancela la orden de retiro si todavía no fue retirada por el correo. */
  cancelarRetiro(item: Remito) {
    this.error.set('');
    this.procesandoLogistica.set(item.numero);
    this.api
      .cancelarRetiroLogistica(item.numero)
      .pipe(
        catchError((e) => {
          this.error.set(mensajeDeError(e));
          return of(null);
        }),
        finalize(() => this.procesandoLogistica.set(null)),
      )
      .subscribe((res) => {
        if (!res) return;
        this.actualizarFilaLogistica(item.numero, {
          logisticaOperador: null,
          logisticaOrdenRetiro: null,
          logisticaNumeroEnvio: null,
          logisticaEstado: null,
          logisticaEtiquetaUrl: null,
        });
      });
  }
}
