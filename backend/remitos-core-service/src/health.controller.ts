import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Publica } from './auth/auth.decorators';

/** Para que el hosting compruebe que la API está viva (no requiere login). */
@ApiTags('health')
@Controller('health')
export class HealthController {
  @Publica()
  @Get()
  estado() {
    return { estado: 'ok' };
  }
}
