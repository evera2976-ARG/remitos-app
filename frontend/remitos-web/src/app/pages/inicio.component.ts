import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-inicio',
  standalone: true,
  imports: [RouterLink],
  template: `
    <h1 class="titulo">GESTIÓN DE REMITOS</h1>
    <div class="cards">
      <a class="card" routerLink="/buscar"><b>Buscar / actualizar</b><span>Consultar y editar un remito</span></a>
      @if (auth.esAdmin()) {
        <a class="card" routerLink="/nuevo"><b>Cargar remito</b><span>Alta de un pedido nuevo</span></a>
      }
      <a class="card" routerLink="/consultas"><b>Consultas</b><span>Listados, demoras y KPIs</span></a>
    </div>
  `,
})
export class InicioComponent {
  readonly auth = inject(AuthService);
}
