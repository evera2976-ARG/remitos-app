import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, mensajeDeError } from '../core/api.service';
import { TonoPipe } from '../core/ui';
import { ESTADOS, ESTADOS_GENERALES } from '../core/constantes';
import { ConsultaRespuesta } from '../core/models';

@Component({
  selector: 'app-consultas',
  standalone: true,
  imports: [FormsModule, TonoPipe],
  templateUrl: './consultas.component.html',
  styleUrls: ['./consultas.component.css'],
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
