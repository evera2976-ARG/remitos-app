import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { catchError, finalize, of } from 'rxjs';
import { ApiService, mensajeDeError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { exportarTrackingCsv } from '../core/csv.utils';
import { Remito } from '../core/models';

export type FiltroCumplimiento =
  | 'todos'
  | 'demorados_primero'
  | 'en_tiempo_primero'
  | 'solo_demorados'
  | 'solo_en_tiempo';

const LIMITE_DIAS_HABILES = 7;

/**
 * Vista dedicada de Tracking logístico: reúne todas las órdenes generadas (OCA / Andreani),
 * permite filtrar por búsqueda, operador y estado, y clasifica/ordena entre "En tiempo" (<= 7 días hábiles)
 * y "Demorados" (> 7 días hábiles).
 */
@Component({
  selector: 'app-tracking',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './tracking.component.html',
  styleUrls: ['./tracking.component.css'],
})
export class TrackingComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);

  ordenes = signal<Remito[]>([]);
  cargando = signal(false);
  procesando = signal<string | null>(null);
  error = signal('');

  busqueda = signal('');
  operador = signal<'' | 'OCA' | 'ANDREANI'>('');
  estado = signal('');
  ordenCumplimiento = signal<FiltroCumplimiento>('todos');

  readonly estadosDisponibles = [
    'SOLICITADO',
    'PENDIENTE_RETIRO',
    'EN_TRANSITO',
    'EN_SUCURSAL',
    'ENTREGADO',
  ];

  readonly ordenesFiltradas = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    const op = this.operador();
    const est = this.estado();
    const modo = this.ordenCumplimiento();

    let lista = this.ordenes().filter((r) => {
      if (op && r.logisticaOperador !== op) return false;
      if (est && (r.logisticaEstado ?? 'SOLICITADO') !== est) return false;
      if (modo === 'solo_demorados' && !this.esDemorado(r)) return false;
      if (modo === 'solo_en_tiempo' && this.esDemorado(r)) return false;

      if (q) {
        const campos = [
          r.numero,
          r.remitoProveedor,
          r.logisticaOrdenRetiro,
          r.logisticaNumeroEnvio,
          r.farmacia?.nombre,
          r.afiliado?.nombre,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!campos.includes(q)) return false;
      }
      return true;
    });

    if (modo === 'demorados_primero') {
      lista = [...lista].sort((a, b) => this.diasHabiles(b) - this.diasHabiles(a));
    } else if (modo === 'en_tiempo_primero') {
      lista = [...lista].sort((a, b) => this.diasHabiles(a) - this.diasHabiles(b));
    }

    return lista;
  });

  readonly resumen = computed(() => {
    const todas = this.ordenes();
    const demorados = todas.filter((r) => this.esDemorado(r)).length;
    const entregados = todas.filter((r) => r.logisticaEstado === 'ENTREGADO').length;
    return {
      total: todas.length,
      enTiempo: todas.length - demorados,
      demorados,
      entregados,
    };
  });

  ngOnInit() {
    this.cargar();
  }

  cargar() {
    this.cargando.set(true);
    this.error.set('');
    this.api
      .consultar({})
      .pipe(
        catchError((e) => {
          this.error.set(mensajeDeError(e));
          return of(null);
        }),
        finalize(() => this.cargando.set(false)),
      )
      .subscribe((res) => {
        if (!res) return;
        this.ordenes.set(res.items.filter((r) => Boolean(r.logisticaOrdenRetiro)));
      });
  }

  diasHabiles(r: Remito): number {
    return r.demoraDias ?? r.duracionHabiles ?? 0;
  }

  /** Pasados los 7 días hábiles se considera demorado. */
  esDemorado(r: Remito): boolean {
    return this.diasHabiles(r) > LIMITE_DIAS_HABILES;
  }

  esCancelable(r: Remito): boolean {
    const est = r.logisticaEstado ?? 'SOLICITADO';
    return est === 'SOLICITADO' || est === 'PENDIENTE_RETIRO';
  }

  limpiar() {
    this.busqueda.set('');
    this.operador.set('');
    this.estado.set('');
    this.ordenCumplimiento.set('todos');
  }

  /** Exporta a CSV las órdenes visibles según los filtros aplicados. */
  descargarCsv() {
    exportarTrackingCsv(this.ordenesFiltradas());
  }

  refrescarTracking(r: Remito) {
    this.error.set('');
    this.procesando.set(r.numero);
    this.api
      .trackingLogistica(r.numero, r.logisticaOperador ?? undefined)
      .pipe(
        catchError((e) => {
          this.error.set(mensajeDeError(e));
          return of(null);
        }),
        finalize(() => this.procesando.set(null)),
      )
      .subscribe((track) => {
        if (!track) return;
        this.ordenes.update((lista) =>
          lista.map((it) =>
            it.numero === r.numero
              ? { ...it, logisticaEstado: track.estadoActual, logisticaNumeroEnvio: track.numeroEnvio }
              : it,
          ),
        );
      });
  }

  verEtiqueta(r: Remito) {
    this.error.set('');
    this.api
      .descargarEtiquetaLogistica(r.numero)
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

  cancelarRetiro(r: Remito) {
    this.error.set('');
    this.procesando.set(r.numero);
    this.api
      .cancelarRetiroLogistica(r.numero)
      .pipe(
        catchError((e) => {
          this.error.set(mensajeDeError(e));
          return of(null);
        }),
        finalize(() => this.procesando.set(null)),
      )
      .subscribe((res) => {
        if (!res) return;
        this.ordenes.update((lista) => lista.filter((it) => it.numero !== r.numero));
      });
  }
}
