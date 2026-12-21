import { Inject, Injectable } from '@nestjs/common';
import {
  ClasificarInconvenienteDto,
  ExtraerRemitoDto,
  InterpretarConsultaDto,
} from './ia.dto';
import { IA_PROVIDER, IaProvider } from './ia.port';

@Injectable()
export class IaService {
  constructor(
    @Inject(IA_PROVIDER)
    private readonly provider: IaProvider,
  ) {}

  extraerRemito(dto: ExtraerRemitoDto) {
    return this.provider.extraerRemito(dto);
  }

  interpretarConsulta(dto: InterpretarConsultaDto) {
    return this.provider.interpretarConsulta(dto.pregunta);
  }

  clasificarInconveniente(dto: ClasificarInconvenienteDto) {
    return this.provider.clasificarInconveniente({
      numeroInterno: dto.numero,
      detalleInconvenientes: dto.detalleInconvenientes,
      obsRed: dto.obsRed,
    });
  }
}
