import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ClasificarInconvenienteDto,
  ExtraerRemitoDto,
  InterpretarConsultaDto,
} from './ia.dto';
import { IaService } from './ia.service';

@ApiTags('ia')
@ApiBearerAuth()
@Controller('ia')
export class IaController {
  constructor(private readonly service: IaService) {}

  @Post('extraer-remito')
  @ApiOperation({
    summary: 'Extrae datos estructurados de un remito desde imagen, PDF o texto con IA',
  })
  extraerRemito(@Body() dto: ExtraerRemitoDto) {
    return this.service.extraerRemito(dto);
  }

  @Post('interpretar-consulta')
  @ApiOperation({
    summary: 'Traduce una pregunta en lenguaje natural a filtros de Consultas',
  })
  interpretarConsulta(@Body() dto: InterpretarConsultaDto) {
    return this.service.interpretarConsulta(dto);
  }

  @Post('clasificar-inconveniente')
  @ApiOperation({
    summary: 'Clasifica el inconveniente de un remito y sugiere la acción operativa',
  })
  clasificarInconveniente(@Body() dto: ClasificarInconvenienteDto) {
    return this.service.clasificarInconveniente(dto);
  }

  @Post('chat')
  @ApiOperation({
    summary: 'Responde consultas conversacionales sobre los remitos reales en base de datos',
  })
  chat(@Body() dto: InterpretarConsultaDto) {
    return this.service.chat(dto.pregunta);
  }
}
