import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.component.html',
})
export class AppComponent {
  readonly auth = inject(AuthService);
  /** En pantallas móviles (< 768px) el menú inicia colapsado como drawer para priorizar el contenido. */
  sidebarOculto = signal(typeof window !== 'undefined' ? window.innerWidth < 768 : false);

  toggleSidebar() {
    this.sidebarOculto.update((v) => !v);
  }

  cerrarEnMovil() {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      this.sidebarOculto.set(true);
    }
  }
}
