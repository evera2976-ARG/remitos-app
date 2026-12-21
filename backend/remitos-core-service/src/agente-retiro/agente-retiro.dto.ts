import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const CANALES_CONTACTO = ['WHATSAPP', 'EMAIL'] as const;

export class ContactarFarmaciaDto {
  @ApiProperty({ enum: CANALES_CONTACTO, default: 'WHATSAPP' })
  @IsIn(CANALES_CONTACTO)
  canal: 'WHATSAPP' | 'EMAIL';

  @ApiPropertyOptional({
    example: '+5491155551234 o farmacia@ejemplo.com',
    description: 'Teléfono WhatsApp o email de la farmacia (si se omite usa el teléfono del remito)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  destinatario?: string;

  @ApiPropertyOptional({ enum: ['OCA', 'ANDREANI'], default: 'OCA' })
  @IsOptional()
  @IsIn(['OCA', 'ANDREANI'])
  operadorLogistico?: 'OCA' | 'ANDREANI';
}

export class ConfirmarCoordinacionDto {
  @ApiPropertyOptional({
    example: 'Confirmado, pueden retirar mañana de 9 a 17 hs.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(400)
  respuestaFarmacia?: string;

  @ApiPropertyOptional({ enum: ['OCA', 'ANDREANI'] })
  @IsOptional()
  @IsIn(['OCA', 'ANDREANI'])
  operadorLogistico?: 'OCA' | 'ANDREANI';
}
