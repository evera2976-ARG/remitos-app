import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, MaxLength, MinLength } from 'class-validator';

export class CrearAfiliadoDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  nombre: string;

  @ApiProperty()
  @IsInt()
  obraSocialId: number;
}

export class CrearMedicamentoDto {
  @ApiProperty({ example: 'SKU-0001' })
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  sku: string;

  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  nombre: string;
}
