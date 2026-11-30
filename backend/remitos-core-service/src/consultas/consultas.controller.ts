import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ConsultaQueryDto } from './consultas.dto';
import { ConsultasService } from './consultas.service';

@ApiTags('consultas')
@Controller('consultas')
export class ConsultasController {
  constructor(private readonly service: ConsultasService) {}

  @Get()
  @ApiOperation({ summary: 'Listado filtrable de remitos con KPIs' })
  consultar(@Query() query: ConsultaQueryDto) {
    return this.service.consultar(query);
  }
}
