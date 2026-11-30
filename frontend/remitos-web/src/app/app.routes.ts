import { Routes } from '@angular/router';
import { BuscarComponent } from './pages/buscar.component';
import { ConsultasComponent } from './pages/consultas.component';
import { InicioComponent } from './pages/inicio.component';
import { NuevoComponent } from './pages/nuevo.component';

export const routes: Routes = [
  { path: '', component: InicioComponent },
  { path: 'buscar', component: BuscarComponent },
  { path: 'nuevo', component: NuevoComponent },
  { path: 'consultas', component: ConsultasComponent },
  { path: '**', redirectTo: '' },
];
