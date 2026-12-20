import {
    BadRequestException,
    ConflictException,
    Injectable,
    Logger,
    UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { hash, compare } from 'bcrypt';
import { User } from '../users/entities/user.entity';
import { ConfigService } from '../../config/config.service';
import { LoginAuthDto } from './dto/login-auth.dto';
import { RegisterAuthDto } from './dto/register-auth.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { MailService } from './mail.service';

@Injectable()
export class AuthService {
    private readonly logger = new Logger(AuthService.name);

    constructor(
        private jwtService: JwtService,
        private config: ConfigService,
        private mailService: MailService,
        @InjectRepository(User) private userRepository: Repository<User>,
    ) {}

    // Nunca devolvemos el hash de la contraseña al cliente
    private toPublicUser(user: User) {
        return { id: user.id, name: user.name, mail: user.mail };
    }

    private findByEmail(email: string) {
        return this.userRepository
            .createQueryBuilder('user')
            .where('LOWER(user.mail) = :email', { email: email.trim().toLowerCase() })
            .getOne();
    }

    async funRegister(objUser: RegisterAuthDto) {
        const { password, email, name } = objUser;

        const exists = await this.findByEmail(email);
        if (exists) {
            throw new ConflictException('Ya existe una cuenta registrada con ese correo');
        }

        const newUser = this.userRepository.create({
            name: name.trim(),
            mail: email.trim().toLowerCase(),
            password: await hash(password, 12),
        });

        const saved = await this.userRepository.save(newUser);
        return this.toPublicUser(saved);
    }

    async login(credenciales: LoginAuthDto) {
        const { email, password, remember } = credenciales;

        const user = await this.findByEmail(email);
        // Mismo mensaje para "no existe" y "clave incorrecta": no revelamos qué correos están registrados
        if (!user || !(await compare(password, user.password))) {
            throw new UnauthorizedException('Correo o contraseña incorrectos');
        }

        const expiresIn = remember ? '30d' : '24h';
        const token = this.jwtService.sign({ email: user.mail, id: user.id }, { expiresIn });

        return { user: this.toPublicUser(user), token, expiresIn };
    }

    // ---------- Olvidé mi contraseña ----------

    // El token de recuperación se firma con un secreto que incluye el hash actual de la contraseña:
    //  - no sirve como token de acceso (otro secreto)
    //  - se invalida solo en cuanto la contraseña cambia (uso único)
    private resetSecret(user: User) {
        return `${this.config.get('SECRET_JWT')}.reset.${user.password}`;
    }

    async forgotPassword({ email }: ForgotPasswordDto) {
        // Respuesta idéntica exista o no el correo (evita enumeración de usuarios)
        const response = {
            message: 'Si el correo está registrado, te enviamos las instrucciones para recuperar tu contraseña.',
        };

        const user = await this.findByEmail(email);
        if (!user) return response;

        const token = this.jwtService.sign(
            { id: user.id, purpose: 'reset' },
            { secret: this.resetSecret(user), expiresIn: '15m' },
        );
        const frontendUrl = this.config.get('FRONTEND_URL') || 'http://localhost:4200';
        const link = `${frontendUrl}/auth/reset-password?token=${encodeURIComponent(token)}`;

        try {
            await this.mailService.sendPasswordReset(user.mail, user.name, link);
        } catch (error) {
            this.logger.error(`No se pudo enviar el correo de recuperación a ${user.mail}`, error as any);
        }
        return response;
    }

    async resetPassword({ token, password }: ResetPasswordDto) {
        const invalid = new BadRequestException('El enlace es inválido o ya expiró. Solicita uno nuevo.');

        const decoded: any = this.jwtService.decode(token);
        if (!decoded || decoded.purpose !== 'reset' || !decoded.id) throw invalid;

        const user = await this.userRepository.findOne({ where: { id: decoded.id } });
        if (!user) throw invalid;

        try {
            this.jwtService.verify(token, { secret: this.resetSecret(user) });
        } catch {
            throw invalid;
        }

        user.password = await hash(password, 12);
        await this.userRepository.save(user);

        return { message: 'Tu contraseña se actualizó correctamente. Ya puedes iniciar sesión.' };
    }
}
