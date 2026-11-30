import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink],
  template: `
    <header class="top">
      <a routerLink="/" class="brand">GESTIÓN DE REMITOS</a>
    </header>
    <main class="page"><router-outlet /></main>
  `,
})
export class AppComponent {}
