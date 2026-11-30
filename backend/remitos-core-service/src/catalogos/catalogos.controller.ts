import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CrearAfiliadoDto, CrearMedicamentoDto } from './catalogos.dto';
import { CatalogosService } from './catalogos.service';

const aNumero = (v?: string) => (v ? Number(v) : undefined);

@ApiTags('catalogos')
@Controller()
export class CatalogosController {
  constructor(private readonly service: CatalogosService) {}

  @Get('farmacias')
  farmacias() {
    return this.service.farmacias();
  }

  @Get('obras-sociales')
  obrasSociales() {
    return this.service.obrasSociales();
  }

  @Get('afiliados')
  afiliados(@Query('texto') texto?: string, @Query('obraSocialId') obraSocialId?: string) {
    return this.service.afiliados(texto, aNumero(obraSocialId));
  }

  @Post('afiliados')
  crearAfiliado(@Body() dto: CrearAfiliadoDto) {
    return this.service.crearAfiliado(dto);
  }

  @Get('medicamentos')
  medicamentos() {
    return this.service.medicamentos();
  }

  @Post('medicamentos')
  crearMedicamento(@Body() dto: CrearMedicamentoDto) {
    return this.service.crearMedicamento(dto);
  }
}
