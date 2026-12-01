import { Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink],
  template: `
    <header class="top">
      <a routerLink="/" class="brand">GESTIÓN DE REMITOS</a>
      @if (auth.usuario(); as u) {
        <span class="sesion">
          {{ u.nombre }} · <b>{{ u.rol === 'ADMIN' ? 'Administrador' : 'Solo lectura' }}</b>
          <button class="btn salir" (click)="auth.logout()">Salir</button>
        </span>
      }
    </header>
    <main class="page"><router-outlet /></main>
  `,
})
export class AppComponent {
  readonly auth = inject(AuthService);
}
