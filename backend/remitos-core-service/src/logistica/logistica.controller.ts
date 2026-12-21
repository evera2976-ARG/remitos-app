import { Body, Controller, Delete, Get, Param, Post, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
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

  @Get('etiqueta')
  @ApiProduces('application/pdf')
  @ApiOperation({
    summary: 'Devuelve la etiqueta de envío en formato PDF para el remito',
  })
  async descargarEtiqueta(@Param('numero') numero: string, @Res() res: Response) {
    const { filename, buffer } = await this.service.obtenerEtiquetaPdf(numero);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.send(buffer);
  }

  @Delete('retiros')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Cancela la orden de retiro si el envío todavía no fue retirado por la logística',
  })
  cancelarRetiro(@Param('numero') numero: string) {
    return this.service.cancelarRetiro(numero);
  }
}
