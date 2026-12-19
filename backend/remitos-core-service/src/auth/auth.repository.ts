import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Capa de acceso a datos de usuarios para autenticación.
 * Mantiene la consulta Prisma separada de la lógica de login/JWT.
 */
@Injectable()
export class AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  buscarPorEmail(emailNormalizado: string) {
    return this.prisma.usuario.findUnique({
      where: { email: emailNormalizado },
    });
  }
}
