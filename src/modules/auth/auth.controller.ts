import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { LoginAuthDto } from './dto/login-auth.dto';
import { RegisterAuthDto } from './dto/register-auth.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { AuthService } from './auth.service';
import { ApiTags } from '@nestjs/swagger';

@ApiTags('auth')
@Controller('auth')
export class AuthController {

    constructor(private authService: AuthService){

    }
    @Post('/register')
    registerUser(@Body()userObject: RegisterAuthDto){
        return this.authService.funRegister(userObject);
    }

    @Post('/login')
    login(@Body()credenciales: LoginAuthDto){
        return this.authService.login(credenciales);
    }

    @Post('/forgot-password')
    @HttpCode(200)
    forgotPassword(@Body() dto: ForgotPasswordDto){
        return this.authService.forgotPassword(dto);
    }

    @Post('/reset-password')
    @HttpCode(200)
    resetPassword(@Body() dto: ResetPasswordDto){
        return this.authService.resetPassword(dto);
    }
}
