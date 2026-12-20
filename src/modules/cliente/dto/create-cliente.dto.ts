import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateClienteDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  nombre_completo!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  dni!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  telefono!: string;
}
