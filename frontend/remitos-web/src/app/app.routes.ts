import { Routes } from '@angular/router';
import { adminGuard, authGuard } from './core/auth.http';
import { BuscarComponent } from './pages/buscar.component';
import { ConsultasComponent } from './pages/consultas.component';
import { InicioComponent } from './pages/inicio.component';
import { LoginComponent } from './pages/login.component';
import { NuevoComponent } from './pages/nuevo.component';
import { TrackingComponent } from './pages/tracking.component';
import { IaChatComponent } from './pages/ia-chat.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: '', component: InicioComponent, canActivate: [authGuard] },
  { path: 'buscar', component: BuscarComponent, canActivate: [authGuard] },
  { path: 'nuevo', component: NuevoComponent, canActivate: [adminGuard] },
  { path: 'consultas', component: ConsultasComponent, canActivate: [authGuard] },
  { path: 'tracking', component: TrackingComponent, canActivate: [authGuard] },
  { path: 'ia-chat', component: IaChatComponent, canActivate: [authGuard] },
  { path: '**', redirectTo: '' },
];
