import { IsBoolean, IsEmail, IsNotEmpty, IsOptional, MaxLength, MinLength } from "class-validator";

export class LoginAuthDto {
    @IsNotEmpty()
    @IsEmail()
    email!: string;

    @MinLength(6)
    @MaxLength(25)
    @IsNotEmpty()
    password!: string;

    // "Recuérdame": si es true el token dura 30 días, si no, 24 horas
    @IsOptional()
    @IsBoolean()
    remember?: boolean;
}
