import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/auth.decorators';
import { ConsultaTrackingQueryDto, CrearRetiroDto } from './logistica.dto';
import { LogisticaService } from './logistica.service';

@ApiTags('logistica')
@ApiBearerAuth()
@Controller('remitos/:numero/logistica')
export class LogisticaController {
  constructor(private readonly service: LogisticaService) {}

  @Get('tracking')
  @ApiOperation({
    summary: 'Consulta el tracking del envío en OCA o Andreani (Strategy seleccionable)',
  })
  consultarTracking(
    @Param('numero') numero: string,
    @Query() query: ConsultaTrackingQueryDto,
  ) {
    return this.service.consultarTracking(numero, query.operador, query.numeroEnvio);
  }

  @Post('retiros')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Crea una orden de retiro y genera etiqueta en OCA o Andreani',
  })
  crearRetiro(@Param('numero') numero: string, @Body() dto: CrearRetiroDto) {
    return this.service.crearRetiro(numero, dto);
  }
}
