import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Publica, UsuarioActual } from './auth.decorators';
import { LoginDto } from './auth.dto';
import { AuthService } from './auth.service';
import { UsuarioToken } from './auth.types';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly service: AuthService) {}

  @Publica()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Iniciar sesión: devuelve el token JWT' })
  login(@Body() dto: LoginDto) {
    return this.service.login(dto.email, dto.password);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Datos del usuario logueado' })
  me(@UsuarioActual() usuario: UsuarioToken) {
    return usuario;
  }
}
