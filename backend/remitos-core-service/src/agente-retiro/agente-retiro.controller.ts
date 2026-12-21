import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/auth.decorators';
import {
  ConfirmarCoordinacionDto,
  ContactarFarmaciaDto,
} from './agente-retiro.dto';
import { AgenteRetiroService } from './agente-retiro.service';

@ApiTags('agente-retiro')
@ApiBearerAuth()
@Controller('remitos/:numero/agente-retiro')
export class AgenteRetiroController {
  constructor(private readonly service: AgenteRetiroService) {}

  @Get()
  @ApiOperation({
    summary: 'Consulta si el remito fue dispensado y el estado de coordinación con farmacia',
  })
  obtenerEstado(@Param('numero') numero: string) {
    return this.service.obtenerEstado(numero);
  }

  @Post('contactar')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Contacta por WhatsApp o Email a la farmacia para coordinar retiro documental',
  })
  contactar(@Param('numero') numero: string, @Body() dto: ContactarFarmaciaDto) {
    return this.service.contactarFarmacia(numero, dto);
  }

  @Post('confirmar')
  @Roles('ADMIN')
  @ApiOperation({
    summary:
      'Registra la confirmación de la farmacia, genera la orden de retiro y envía la etiqueta',
  })
  confirmar(
    @Param('numero') numero: string,
    @Body() dto: ConfirmarCoordinacionDto,
  ) {
    return this.service.confirmarYGenerarRetiro(numero, dto);
  }
}
