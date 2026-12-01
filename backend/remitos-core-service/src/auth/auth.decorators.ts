import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { RolUsuario, UsuarioToken } from './auth.types';

export const ES_PUBLICA = 'esPublica';
export const ROLES = 'roles';

/** La ruta no exige login (por ejemplo, el propio login). */
export const Publica = () => SetMetadata(ES_PUBLICA, true);

/** La ruta exige alguno de estos roles. Sin este decorador, basta estar logueado. */
export const Roles = (...roles: RolUsuario[]) => SetMetadata(ROLES, roles);

/** Inyecta en el método el usuario logueado. */
export const UsuarioActual = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): UsuarioToken => {
    return ctx.switchToHttp().getRequest().usuario;
  },
);
