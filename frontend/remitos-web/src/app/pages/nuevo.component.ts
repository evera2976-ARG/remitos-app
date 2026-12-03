import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, mensajeDeError } from '../core/api.service';
import { CAMPOS } from '../core/constantes';
import { Afiliado, Farmacia, ItemRemito, Medicamento, ObraSocial } from '../core/models';
import { completarRemito, REGEX_REMITO } from '../core/remito.utils';

@Component({
  selector: 'app-nuevo',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './nuevo.component.html',
  styleUrls: ['./nuevo.component.css'],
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
