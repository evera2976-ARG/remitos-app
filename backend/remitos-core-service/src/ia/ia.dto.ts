import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class ExtraerRemitoDto {
  @ApiPropertyOptional({ description: 'Texto crudo o transcripción del remito' })
  @IsOptional()
  @IsString()
  @MaxLength(8000)
  textoCrudo?: string;

  @ApiPropertyOptional({ description: 'Archivo PDF o imagen codificado en Base64' })
  @IsOptional()
  @IsString()
  archivoBase64?: string;

  @ApiPropertyOptional({ example: 'image/jpeg' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  mimeType?: string;

  @ApiPropertyOptional({ example: 'remito-R121300000123.pdf' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  nombreArchivo?: string;
}

export class InterpretarConsultaDto {
  @ApiProperty({ example: 'Mostrame los remitos con inconvenientes sin presentar' })
  @IsString()
  @MinLength(3)
  @MaxLength(400)
  pregunta: string;
}

export class ClasificarInconvenienteDto {
  @ApiPropertyOptional({ example: 'R120910000025' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  numero?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  detalleInconvenientes?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  obsRed?: string;
}
