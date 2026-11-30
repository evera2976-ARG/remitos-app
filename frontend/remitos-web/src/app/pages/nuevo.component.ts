import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService, mensajeDeError } from '../core/api.service';
import { Afiliado, CAMPOS, completarRemito, Farmacia, ItemRemito, Medicamento, ObraSocial, REGEX_REMITO } from '../core/models';

@Component({
  selector: 'app-nuevo',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <a routerLink="/" class="volver">← Volver</a>
    <h2>Cargar remito nuevo</h2>

    <label>Número de remito
      <input [(ngModel)]="numero" placeholder="Solo los dígitos finales (ej: 365) o el número completo" />
    </label>
    @if (numero && formatoOk()) {
      <p class="ok">Se cargará como {{ completo() }}</p>
    }
    @if (numero && !formatoOk()) {
      <p class="aviso">Formato inválido: R1209 + 8 dígitos.</p>
    }

    <div class="grid">
      <label>Punto de dispensa
        <select [(ngModel)]="farmaciaId">
          <option [ngValue]="null">—</option>
          @for (f of farmacias(); track f.id) { <option [ngValue]="f.id">{{ f.nombre }}</option> }
        </select>
      </label>
      <label>Afiliado
        <select [(ngModel)]="afiliadoId">
          <option [ngValue]="null">—</option>
          @for (a of afiliados(); track a.id) { <option [ngValue]="a.id">{{ a.nombre }} · {{ a.obraSocial.nombre }}</option> }
        </select>
      </label>
    </div>

    <details class="resumen">
      <summary>¿No está el afiliado? Crear uno nuevo</summary>
      <div class="grid">
        <label>Nombre <input [(ngModel)]="nuevoAfiliado" /></label>
        <label>Obra social
          <select [(ngModel)]="nuevaObra">
            <option [ngValue]="null">—</option>
            @for (o of obras(); track o.id) { <option [ngValue]="o.id">{{ o.nombre }}</option> }
          </select>
        </label>
      </div>
      <button class="btn" [disabled]="!nuevoAfiliado || !nuevaObra" (click)="crearAfiliado()">Crear afiliado</button>
    </details>

    <div class="grid">
      @for (c of campos; track c.clave) {
        <label>{{ c.etiqueta }}
          <input [type]="c.tipo" [(ngModel)]="datos[c.clave]" />
        </label>
      }
    </div>

    <h3>Medicamentos</h3>
    @for (it of items; track $index) {
      <div class="grid">
        <label>Medicamento
          <select [(ngModel)]="it.medicamentoId">
            <option [ngValue]="0">—</option>
            @for (m of medicamentos(); track m.id) { <option [ngValue]="m.id">{{ m.sku }} · {{ m.nombre }}</option> }
          </select>
        </label>
        <label>Cantidad <input type="number" min="1" [(ngModel)]="it.cantidad" /></label>
        <label>Serie de trazabilidad <input [(ngModel)]="it.serieTrazabilidad" /></label>
        <button class="btn" (click)="quitar($index)">Quitar</button>
      </div>
    }
    <button class="btn" (click)="agregar()">+ Agregar medicamento</button>

    <p><button class="btn" [disabled]="!formatoOk() || guardando()" (click)="guardar()">Guardar remito</button></p>
    @if (ok()) { <p class="ok">{{ ok() }}</p> }
    @if (error()) { <p class="error">{{ error() }}</p> }
  `,
})
export class NuevoComponent implements OnInit {
  private readonly api = inject(ApiService);
  campos = CAMPOS;
  numero = '';
  farmaciaId: number | null = null;
  afiliadoId: number | null = null;
  datos: Record<string, any> = {};
  items: ItemRemito[] = [{ medicamentoId: 0, cantidad: 1, serieTrazabilidad: '' }];
  nuevoAfiliado = '';
  nuevaObra: number | null = null;

  farmacias = signal<Farmacia[]>([]);
  afiliados = signal<Afiliado[]>([]);
  obras = signal<ObraSocial[]>([]);
  medicamentos = signal<Medicamento[]>([]);
  guardando = signal(false);
  ok = signal('');
  error = signal('');

  ngOnInit() {
    const falla = (e: unknown) => this.error.set(mensajeDeError(e));
    this.api.farmacias().subscribe({ next: (x) => this.farmacias.set(x), error: falla });
    this.api.afiliados().subscribe({ next: (x) => this.afiliados.set(x), error: falla });
    this.api.obrasSociales().subscribe({ next: (x) => this.obras.set(x), error: falla });
    this.api.medicamentos().subscribe({ next: (x) => this.medicamentos.set(x), error: falla });
  }

  completo() {
    return completarRemito(this.numero);
  }

  formatoOk() {
    return REGEX_REMITO.test(this.completo());
  }

  agregar() {
    this.items.push({ medicamentoId: 0, cantidad: 1, serieTrazabilidad: '' });
  }

  quitar(i: number) {
    this.items.splice(i, 1);
  }

  crearAfiliado() {
    this.api.crearAfiliado(this.nuevoAfiliado, this.nuevaObra!).subscribe({
      next: (a) => {
        this.afiliados.update((l) => [...l, a]);
        this.afiliadoId = a.id;
        this.nuevoAfiliado = '';
        this.nuevaObra = null;
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  guardar() {
    this.guardando.set(true);
    this.ok.set('');
    this.error.set('');
    const cuerpo: Record<string, unknown> = { numero: this.completo() };
    for (const c of CAMPOS) {
      const v = this.datos[c.clave];
      if (v !== undefined && v !== '' && v !== null) cuerpo[c.clave] = c.tipo === 'number' ? Number(v) : v;
    }
    if (this.farmaciaId) cuerpo['farmaciaId'] = this.farmaciaId;
    if (this.afiliadoId) cuerpo['afiliadoId'] = this.afiliadoId;
    cuerpo['items'] = this.items
      .filter((i) => i.medicamentoId)
      .map((i) => ({
        medicamentoId: i.medicamentoId,
        cantidad: Number(i.cantidad) || 1,
        ...(i.serieTrazabilidad ? { serieTrazabilidad: i.serieTrazabilidad } : {}),
      }));

    this.api.crear(cuerpo).subscribe({
      next: (r) => {
        this.ok.set(`Remito ${r.numero} guardado. Estado: ${r.estado}`);
        this.numero = '';
        this.datos = {};
        this.items = [{ medicamentoId: 0, cantidad: 1, serieTrazabilidad: '' }];
        this.guardando.set(false);
      },
      error: (e) => {
        this.error.set(mensajeDeError(e));
        this.guardando.set(false);
      },
    });
  }
}
