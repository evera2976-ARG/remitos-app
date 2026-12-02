import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsIn, IsInt, IsOptional, IsString } from 'class-validator';
import {
  ESTADOS_GENERALES,
  ESTADOS_REMITO,
  EstadoGeneral,
  EstadoRemito,
  Situacion,
  SITUACIONES,
} from '../domain';
import { OrdenConsultaEnum } from './model/consulta-service.enum';

export class ConsultaQueryDto {
  @ApiPropertyOptional({ enum: ESTADOS_REMITO })
  @IsOptional()
  @IsIn(ESTADOS_REMITO as readonly string[])
  estado?: EstadoRemito;

  @ApiPropertyOptional({ enum: ESTADOS_GENERALES })
  @IsOptional()
  @IsIn(ESTADOS_GENERALES as readonly string[])
  estadoGeneral?: EstadoGeneral;

  @ApiPropertyOptional({ enum: SITUACIONES })
  @IsOptional()
  @IsIn(SITUACIONES as readonly string[])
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

  @ApiPropertyOptional({ enum: OrdenConsultaEnum, default: OrdenConsultaEnum.RECIENTE })
  @IsOptional()
  @IsEnum(OrdenConsultaEnum)
  orden?: OrdenConsultaEnum;
}
