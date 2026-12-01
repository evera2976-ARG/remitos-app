import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { UsuarioToken } from './auth.types';

// Hash de relleno (se calcula una vez al arrancar): se compara igual aunque el email
// no exista, para que la respuesta tarde lo mismo y no se pueda descubrir qué emails están registrados.
const HASH_RELLENO = bcrypt.hashSync('relleno-que-no-es-una-clave', 10);

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, password: string) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    const ok = await bcrypt.compare(password, usuario?.passwordHash ?? HASH_RELLENO);
    if (!usuario || !usuario.activo || !ok) {
      throw new UnauthorizedException('Email o contraseña incorrectos');
    }

    const datos: UsuarioToken = {
      id: usuario.id,
      email: usuario.email,
      nombre: usuario.nombre,
      rol: usuario.rol,
    };
    const token = await this.jwt.signAsync({
      sub: usuario.id,
      email: datos.email,
      nombre: datos.nombre,
      rol: datos.rol,
    });
    return { token, usuario: datos };
  }
}
