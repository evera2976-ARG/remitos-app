import { Controller, Get, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TrazabilidadService } from './trazabilidad.service';

@ApiTags('trazabilidad')
@ApiBearerAuth()
@Controller('remitos')
export class TrazabilidadController {
  constructor(private readonly service: TrazabilidadService) {}

  @Get(':numero/trazabilidad')
  @ApiOperation({
    summary:
      'Consulta en ANMAT (entorno de pruebas o simulado) los movimientos INFORMADA/CONFIRMADA de las series del remito',
  })
  consultar(@Param('numero') numero: string) {
    return this.service.consultarPorRemito(numero);
  }
}
