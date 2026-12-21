import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';

export const OPERADORES_LOGISTICOS = ['OCA', 'ANDREANI'] as const;

export class ConsultaTrackingQueryDto {
  @ApiPropertyOptional({
    enum: OPERADORES_LOGISTICOS,
    description: 'Operador logístico a utilizar (si se omite, usa LOGISTICA_OPERADOR_DEFAULT)',
  })
  @IsOptional()
  @IsIn(OPERADORES_LOGISTICOS)
  operador?: 'OCA' | 'ANDREANI';

  @ApiPropertyOptional({ description: 'Número de envío/pieza externo si ya fue generado' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  numeroEnvio?: string;
}

export class CrearRetiroDto {
  @ApiPropertyOptional({
    enum: OPERADORES_LOGISTICOS,
    description: 'Operador logístico a utilizar (si se omite, usa LOGISTICA_OPERADOR_DEFAULT)',
  })
  @IsOptional()
  @IsIn(OPERADORES_LOGISTICOS)
  operador?: 'OCA' | 'ANDREANI';

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  bultos?: number;

  @ApiPropertyOptional({ default: 1, minimum: 0.1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  pesoKg?: number;

  @ApiPropertyOptional({ description: 'Observaciones operativas para el retiro' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  observaciones?: string;
}
