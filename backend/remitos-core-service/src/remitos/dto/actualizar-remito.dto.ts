import { OmitType, PartialType } from '@nestjs/swagger';
import { CrearRemitoDto } from './crear-remito.dto';

/** El número de remito identifica el recurso (va en la URL), no se modifica. */
export class ActualizarRemitoDto extends PartialType(
  OmitType(CrearRemitoDto, ['numero'] as const),
) {}
