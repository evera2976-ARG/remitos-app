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

export const BASES_MEDICION = ['R1213', 'R1209'] as const;
export type BaseMedicionFiltro = (typeof BASES_MEDICION)[number];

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

  @ApiPropertyOptional({ description: 'Filtra por nombre parcial de farmacia' })
  @IsOptional()
  @IsString()
  farmacia?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  obraSocialId?: number;

  @ApiPropertyOptional({ enum: BASES_MEDICION, description: 'Filtra por base de medición de tiempos' })
  @IsOptional()
  @IsIn(BASES_MEDICION as readonly string[])
  medidoDesde?: BaseMedicionFiltro;

  @ApiPropertyOptional({ description: 'Filtra remito interno (R1209) por últimos dígitos o parcial' })
  @IsOptional()
  @IsString()
  remito?: string;

  @ApiPropertyOptional({ description: 'Filtra remito proveedor (R1213) por últimos dígitos o parcial' })
  @IsOptional()
  @IsString()
  remitoProveedor?: string;

  @ApiPropertyOptional({ description: 'Filtra por serie de trazabilidad parcial' })
  @IsOptional()
  @IsString()
  numeroSerie?: string;

  @ApiPropertyOptional({
    description: 'Busca en remitos (R1209/R1213), farmacia, afiliado, OC, serie, SKU y observaciones',
  })
  @IsOptional()
  @IsString()
  texto?: string;

  @ApiPropertyOptional({ enum: OrdenConsultaEnum, default: OrdenConsultaEnum.RECIENTE })
  @IsOptional()
  @IsEnum(OrdenConsultaEnum)
  orden?: OrdenConsultaEnum;
}
