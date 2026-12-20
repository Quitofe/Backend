import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { ConfigService } from '../../config/config.service';

@Injectable()
export class MailService {
    private readonly logger = new Logger(MailService.name);
    private transporter: nodemailer.Transporter | null = null;

    constructor(private config: ConfigService) {
        const host = this.config.get('SMTP_HOST');
        if (host) {
            const user = this.config.get('SMTP_USER');
            this.transporter = nodemailer.createTransport({
                host,
                port: +(this.config.get('SMTP_PORT') || 587),
                secure: this.config.get('SMTP_SECURE') === 'true',
                auth: user ? { user, pass: this.config.get('SMTP_PASS') } : undefined,
            });
        }
    }

    async sendPasswordReset(to: string, name: string, link: string) {
        // Sin SMTP configurado (desarrollo): el enlace se imprime en la consola del backend
        if (!this.transporter) {
            this.logger.warn(`SMTP no configurado. Enlace de recuperación para ${to}:\n${link}`);
            return;
        }

        const safeName = this.escapeHtml(name);
        await this.transporter.sendMail({
            from: this.config.get('MAIL_FROM') || this.config.get('SMTP_USER'),
            to,
            subject: 'Recupera tu contraseña',
            text:
                `Hola ${name},\n\n` +
                `Recibimos una solicitud para restablecer tu contraseña. ` +
                `Entra al siguiente enlace (vence en 15 minutos):\n${link}\n\n` +
                `Si no fuiste tú, ignora este mensaje.`,
            html:
                `<p>Hola ${safeName},</p>` +
                `<p>Recibimos una solicitud para restablecer tu contraseña. ` +
                `Haz clic en el botón (el enlace vence en <b>15 minutos</b>):</p>` +
                `<p><a href="${link}" style="background:#6366f1;color:#fff;padding:10px 18px;` +
                `border-radius:6px;text-decoration:none;display:inline-block">Restablecer contraseña</a></p>` +
                `<p>Si no fuiste tú, ignora este mensaje.</p>`,
        });
    }

    private escapeHtml(text: string) {
        return text.replace(/[&<>"']/g, (c) =>
            ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
    }
}
