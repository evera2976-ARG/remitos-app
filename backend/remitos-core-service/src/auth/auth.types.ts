export type RolUsuario = 'ADMIN' | 'LECTURA';

/** Datos del usuario que viajan dentro del token y quedan en `request.usuario`. */
export interface UsuarioToken {
  id: number;
  email: string;
  nombre: string;
  rol: RolUsuario;
}
