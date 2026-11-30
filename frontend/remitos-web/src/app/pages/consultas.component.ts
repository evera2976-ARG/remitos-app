import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService, mensajeDeError } from '../core/api.service';
import { ConsultaRespuesta, ESTADOS, ESTADOS_GENERALES } from '../core/models';

@Component({
  selector: 'app-consultas',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <a routerLink="/" class="volver">← Volver</a>
    <h2>Consultas</h2>

    <div class="filtros">
      <select [(ngModel)]="f.estado">
        <option value="">Estado: todos</option>
        @for (e of estados; track e) { <option [value]="e">{{ e }}</option> }
      </select>
      <select [(ngModel)]="f.estadoGeneral">
        <option value="">Estado general: todos</option>
        @for (e of generales; track e) { <option [value]="e">{{ e }}</option> }
      </select>
      <select [(ngModel)]="f.situacion">
        <option value="">Situación: todas</option>
        <option value="SIN_PRESENTAR">Sin presentar</option>
        <option value="SIN_DURACION">Presentado sin duración medible</option>
      </select>
      <select [(ngModel)]="f.inconvenientes">
        <option value="">Inconvenientes: todos</option>
        <option value="true">Con inconvenientes</option>
        <option value="false">Sin inconvenientes</option>
      </select>
      <select [(ngModel)]="f.orden">
        <option value="reciente">Más recientes</option>
        <option value="demora">Mayor demora</option>
        <option value="duracion">Mayor duración</option>
      </select>
      <input [(ngModel)]="f.texto" placeholder="Remito, afiliado, OC, serie, SKU…" (keyup.enter)="consultar()" />
      <button class="btn" (click)="consultar()">Consultar</button>
    </div>

    @if (error()) { <p class="error">{{ error() }}</p> }

    @if (res(); as r) {
      <div class="kpis">
        <div class="kpi"><span>Remitos</span><b>{{ r.total }}</b></div>
        <div class="kpi"><span>Duración promedio (hábiles)</span><b>{{ r.kpis.promedio ?? '—' }}</b></div>
        <div class="kpi"><span>Duración máxima (hábiles)</span><b>{{ r.kpis.maximo ?? '—' }}</b></div>
        <div class="kpi"><span>Medidos</span><b>{{ r.kpis.cantidad }}</b></div>
      </div>

      <div class="tabla-wrap">
        <table>
          <thead>
            <tr><th>Remito</th><th>Afiliado</th><th>Farmacia</th><th>Fecha remito</th><th>Estado general</th><th>Estado</th>
              <th>Demora (d)</th><th>Duración (háb.)</th><th>Observaciones</th><th>Inconv.</th></tr>
          </thead>
          <tbody>
            @for (i of r.items; track i.id) {
              <tr>
                <td>{{ i.numero }}</td>
                <td>{{ i.afiliado?.nombre ?? '—' }}</td>
                <td>{{ i.farmacia?.nombre ?? '—' }}</td>
                <td>{{ i.fechaRemito ?? '—' }}</td>
                <td>{{ i.estadoGeneral ?? '—' }}</td>
                <td>{{ i.estado ?? '—' }}</td>
                <td [class.alerta]="(i.demoraDias ?? 0) >= 15" [class.aviso-td]="(i.demoraDias ?? 0) >= 7 && (i.demoraDias ?? 0) < 15">{{ i.demoraDias ?? '—' }}</td>
                <td [class.alerta]="(i.duracionHabiles ?? 0) >= 10" [class.aviso-td]="(i.duracionHabiles ?? 0) >= 5 && (i.duracionHabiles ?? 0) < 10">{{ i.duracionHabiles ?? '—' }}</td>
                <td>{{ i.obsRed ?? '' }}</td>
                <td>{{ i.inconvenientes ? 'SÍ' : 'NO' }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
})
export class ConsultasComponent implements OnInit {
  private readonly api = inject(ApiService);
  estados = ESTADOS;
  generales = ESTADOS_GENERALES;
  f = { estado: '', estadoGeneral: '', situacion: '', inconvenientes: '', orden: 'reciente', texto: '' };
  res = signal<ConsultaRespuesta | null>(null);
  error = signal('');

  ngOnInit() {
    this.consultar();
  }

  consultar() {
    this.error.set('');
    this.api.consultar({ ...this.f }).subscribe({
      next: (r) => this.res.set(r),
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }
}
