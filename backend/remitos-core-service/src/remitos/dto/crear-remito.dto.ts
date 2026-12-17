import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ESTADOS_MANUALES } from '../../domain';

export const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const MSG_FECHA = 'La fecha debe tener formato yyyy-MM-dd';

export class ItemRemitoDto {
  @ApiProperty()
  @IsInt()
  medicamentoId: number;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  cantidad: number;

  @ApiPropertyOptional({ description: 'Serie de trazabilidad' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  serieTrazabilidad?: string;
}

export class CrearRemitoDto {
  @ApiProperty({ example: 'R120910000365' })
  @IsString()
  numero: string;

  @ApiPropertyOptional({ example: 'R121300000365', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  remitoProveedor?: string | null;

  @ApiPropertyOptional({
    enum: ESTADOS_MANUALES,
    nullable: true,
    description:
      'Solo para estados que se cargan a mano. El estado normal se calcula solo a partir de las fechas.',
  })
  @IsOptional()
  @IsIn(ESTADOS_MANUALES as readonly string[])
  estadoManual?: string | null;

  @ApiPropertyOptional({ example: '2026-03-10', nullable: true })
  @IsOptional()
  @Matches(FECHA_ISO, { message: MSG_FECHA })
  fechaRemito?: string | null;

  @ApiPropertyOptional({ example: '2026-03-11', nullable: true })
  @IsOptional()
  @Matches(FECHA_ISO, { message: MSG_FECHA })
  fechaRemitoProveedor?: string | null;

  @ApiPropertyOptional({ example: '+54 9 3584 123456', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  telefono?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(FECHA_ISO, { message: MSG_FECHA })
  fechaRecupero?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(FECHA_ISO, { message: MSG_FECHA })
  fechaPv?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(FECHA_ISO, { message: MSG_FECHA })
  fechaConfFarmacia?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(FECHA_ISO, { message: MSG_FECHA })
  fechaConfPaciente?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(FECHA_ISO, { message: MSG_FECHA })
  fechaPresentacion?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  obsRed?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  observacionesPresentar?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  oc?: string;

  @ApiPropertyOptional({ description: 'Id del afiliado (la obra social se toma de él)' })
  @IsOptional()
  @IsInt()
  afiliadoId?: number;

  @ApiPropertyOptional({ type: () => [ItemRemitoDto], description: 'Medicamentos del remito' })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ItemRemitoDto)
  items?: ItemRemitoDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  farmaciaId?: number;

  @ApiPropertyOptional({ description: 'Fecha de recepción en la farmacia (yyyy-mm-dd)' })
  @IsOptional()
  @Matches(FECHA_ISO, { message: MSG_FECHA })
  recepcionFarmacia?: string;

  @ApiPropertyOptional({ description: 'Fecha de retiro por el afiliado (yyyy-mm-dd)' })
  @IsOptional()
  @Matches(FECHA_ISO, { message: MSG_FECHA })
  retiroAfiliado?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  inconvenientes?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  detalleInconvenientes?: string;
}
