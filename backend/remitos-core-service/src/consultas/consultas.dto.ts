import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString } from 'class-validator';
import {
  ESTADOS_GENERALES,
  ESTADOS_REMITO,
  EstadoGeneral,
  EstadoRemito,
  Situacion,
} from '../domain';

export class ConsultaQueryDto {
  @ApiPropertyOptional({ enum: ESTADOS_REMITO })
  @IsOptional()
  @IsIn(ESTADOS_REMITO as readonly string[])
  estado?: EstadoRemito;

  @ApiPropertyOptional({ enum: ESTADOS_GENERALES })
  @IsOptional()
  @IsIn(ESTADOS_GENERALES as readonly string[])
  estadoGeneral?: EstadoGeneral;

  @ApiPropertyOptional({ enum: ['SIN_PRESENTAR', 'SIN_DURACION'] })
  @IsOptional()
  @IsIn(['SIN_PRESENTAR', 'SIN_DURACION'])
  situacion?: Situacion;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  inconvenientes?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  farmaciaId?: number;

  @ApiPropertyOptional({ description: 'Busca en número, afiliado, OC, serie de trazabilidad, SKU y observaciones' })
  @IsOptional()
  @IsString()
  texto?: string;

  @ApiPropertyOptional({ enum: ['reciente', 'demora', 'duracion'], default: 'reciente' })
  @IsOptional()
  @IsIn(['reciente', 'demora', 'duracion'])
  orden?: 'reciente' | 'demora' | 'duracion';
}
