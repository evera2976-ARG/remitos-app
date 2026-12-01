import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService, mensajeDeError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { CAMPOS, EventoAuditoria, REGEX_REMITO, Remito } from '../core/models';

@Component({
  selector: 'app-buscar',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe],
  template: `
    <a routerLink="/" class="volver">← Volver</a>
    <h2>Buscar / actualizar remito</h2>

    <div class="search-row">
      <input [(ngModel)]="numero" placeholder="Últimos dígitos o número completo (ej: 365)" (keyup.enter)="buscar()" autofocus />
      <button class="btn" (click)="buscar()">Buscar</button>
    </div>
    @if (opciones().length) {
      <div class="resumen">
        <p>Hay {{ opciones().length }} remitos que terminan en «{{ numero }}». Elegí uno:</p>
        @for (o of opciones(); track o.id) {
          <p><button class="btn" (click)="elegir(o)">{{ o.numero }}</button>
            {{ o.afiliado?.nombre ?? 'sin afiliado' }} · {{ o.estado ?? '—' }}</p>
        }
      </div>
    }
    @if (error()) { <p class="error">{{ error() }}</p> }
    @if (ok()) { <p class="ok">{{ ok() }}</p> }

    @if (remito(); as r) {
      <section class="resumen">
        <h3>{{ r.numero }}</h3>
        <p><b>Estado:</b> {{ r.estado ?? '—' }} · <b>General:</b> {{ r.estadoGeneral ?? '—' }}</p>
        <p><b>Punto de dispensa:</b> {{ r.farmacia?.nombre ?? '—' }} ({{ r.localidad }}, {{ r.provincia }})</p>
        <p><b>Afiliado:</b> {{ r.afiliado ? r.afiliado.nombre + ' · ' + r.afiliado.obraSocial : '—' }}</p>
        @if (r.items.length) {
          <table>
            <thead><tr><th>SKU</th><th>Medicamento</th><th>Cant.</th><th>Serie de trazabilidad</th></tr></thead>
            <tbody>
              @for (it of r.items; track it.id) {
                <tr><td>{{ it.sku }}</td><td>{{ it.medicamento }}</td><td>{{ it.cantidad }}</td><td>{{ it.serieTrazabilidad ?? '—' }}</td></tr>
              }
            </tbody>
          </table>
        }
        @if (r.presentado) { <p><b>Presentado el:</b> {{ r.fechaPresentacion }}</p> }
        @if (r.demoraDias !== null) { <p><b>Demora:</b> {{ r.demoraDias }} días</p> }
        @if (r.duracionHabiles !== null) { <p><b>Duración total:</b> {{ r.duracionHabiles }} días hábiles</p> }
      </section>

      <div class="grid">
        @for (c of campos; track c.clave) {
          <label>{{ c.etiqueta }}
            <input [type]="c.tipo"  [(ngModel)]="form[c.clave]" [disabled]="!auth.esAdmin()" [class.filled]="original[c.clave] !== '' && original[c.clave] !== null && original[c.clave] !== undefined" />
          </label>
        }
      </div>
      @if (auth.esAdmin()) {
        <button class="btn" (click)="guardar(r)">Guardar cambios</button>
      } @else {
        <p class="aviso">Tu usuario es de solo lectura: no puede modificar remitos.</p>
      }

      <h3>Historial de cambios</h3>
      @if (historial().length === 0) {
        <p class="aviso">Sin movimientos registrados.</p>
      } @else {
        <div class="tabla-wrap">
          <table>
            <thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Detalle</th></tr></thead>
            <tbody>
              @for (e of historial(); track e.id) {
                <tr>
                  <td>{{ e.fecha | date: 'dd/MM/yyyy HH:mm' }}</td>
                  <td>{{ e.usuario?.nombre ?? '—' }}</td>
                  <td>{{ e.accion === 'CREAR' ? 'Alta' : 'Modificación' }}</td>
                  <td style="white-space:normal">{{ detalle(e) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    }
  `,
})
export class BuscarComponent {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  campos = CAMPOS;
  numero = '';
  remito = signal<Remito | null>(null);
  form: Record<string, any> = {};
  original: Record<string, any> = {};
  error = signal('');
  ok = signal('');
  opciones = signal<Remito[]>([]);
  historial = signal<EventoAuditoria[]>([]);

  buscar() {
    this.error.set('');
    this.ok.set('');
    this.opciones.set([]);
    const texto = this.numero.trim().toUpperCase();
    if (!texto) return;

    // Número completo: búsqueda directa.
    if (REGEX_REMITO.test(texto)) {
      this.api.buscar(texto).subscribe({
        next: (r) => this.cargar(r),
        error: (e) => this.fallo(e),
      });
      return;
    }

    // Últimos dígitos: 1 coincidencia se abre sola; varias, se elige.
    this.api.sugerir(texto).subscribe({
      next: (lista) => {
        if (lista.length === 0) {
          this.remito.set(null);
          this.error.set(`No hay remitos que terminen en «${texto}».`);
        } else if (lista.length === 1) {
          this.cargar(lista[0]);
        } else {
          this.remito.set(null);
          this.opciones.set(lista);
        }
      },
      error: (e) => this.fallo(e),
    });
  }

  elegir(r: Remito) {
    this.opciones.set([]);
    this.cargar(r);
  }

  private fallo(e: unknown) {
    this.remito.set(null);
    this.error.set(mensajeDeError(e));
  }

  /** Texto legible de un evento de auditoría. */
  detalle(e: EventoAuditoria): string {
    const d = e.detalle;
    if (!d) return '';
    if (d.cambios?.length) {
      return d.cambios
        .map((c) => `${c.campo}: ${c.anterior || '(vacío)'} → ${c.nuevo || '(vacío)'}`)
        .join(' · ');
    }
    return `Estado inicial: ${d.estado ?? '—'} · ${d.items ?? 0} medicamento(s)`;
  }

  private cargar(r: Remito) {
    this.api.historial(r.numero).subscribe({
      next: (h) => this.historial.set(h),
      error: () => this.historial.set([]),
    });
    this.remito.set(r);
    this.original = {};
    this.form = {};
    for (const c of CAMPOS) {
      const v = (r as any)[c.clave] ?? '';
      this.original[c.clave] = v;
      this.form[c.clave] = v;
    }
  }

  guardar(r: Remito) {
    // Solo se envía lo que cambió.
    const cambios: Record<string, unknown> = {};
    for (const c of CAMPOS) {
      const nuevo = this.form[c.clave];
      const vacio = nuevo === '' || nuevo === null || nuevo === undefined;
      const antes = this.original[c.clave] ?? '';
      if ((vacio ? '' : nuevo) !== antes) {
        // Vaciar un campo se envía como null.
        cambios[c.clave] = vacio ? null : c.tipo === 'number' ? Number(nuevo) : nuevo;
      }
    }
    if (Object.keys(cambios).length === 0) {
      this.ok.set('No hay cambios para guardar.');
      return;
    }
    if (r.presentado && !confirm('Este remito ya está PRESENTADO. ¿Confirmás el cambio?')) return;

    this.api.actualizar(r.numero, cambios).subscribe({
      next: (res) => {
        this.cargar(res);
        this.ok.set('Cambios guardados.');
        this.error.set('');
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }
}
