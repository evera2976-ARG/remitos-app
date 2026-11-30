import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { ActualizarRemitoDto } from './dto/actualizar-remito.dto';
import { CrearRemitoDto } from './dto/crear-remito.dto';
import { RemitosService } from './remitos.service';

@ApiTags('remitos')
@Controller('remitos')
export class RemitosController {
  constructor(
    private readonly service: RemitosService,
    private readonly auditoria: AuditoriaService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Buscar remitos por los últimos dígitos del número (?q=365)' })
  sugerir(@Query('q') q: string) {
    return this.service.sugerir(q);
  }

  @Get(':numero')
  @ApiOperation({ summary: 'Buscar un remito por número' })
  buscar(@Param('numero') numero: string) {
    return this.service.buscar(numero);
  }

  @Get(':numero/historial')
  @ApiOperation({ summary: 'Historial de cambios de un remito' })
  historial(@Param('numero') numero: string) {
    return this.auditoria.historialDeRemito(numero.trim().toUpperCase());
  }

  @Post()
  @ApiOperation({ summary: 'Cargar un remito nuevo' })
  crear(@Body() dto: CrearRemitoDto) {
    return this.service.crear(dto);
  }

  @Patch(':numero')
  @ApiOperation({ summary: 'Actualizar campos de un remito' })
  actualizar(@Param('numero') numero: string, @Body() dto: ActualizarRemitoDto) {
    return this.service.actualizar(numero, dto);
  }
}
