import { Injectable, InternalServerErrorException, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AuthAppScope } from '../../database/schema';

export interface TransactionalMailResult {
  delivered: boolean;
  provider: 'brevo' | 'resend' | 'logger-fallback';
  messageId?: string | undefined;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseSenderAddress(raw: string): { name: string; email: string } {
  const trimmed = raw.trim();
  const angleMatch = trimmed.match(/^(.*?)\s*<([^<>@\s]+@[^<>@\s]+)>\s*$/);
  if (angleMatch?.[2]) {
    const cleanName = angleMatch[1]?.trim().replace(/^["']|["']$/g, '') || 'Ruvlora Security';
    return { name: cleanName, email: angleMatch[2].trim() };
  }
  const spaceMatch = trimmed.match(/^(.*?)\s+([^<>@\s]+@[^<>@\s]+)$/);
  if (spaceMatch?.[2]) {
    const cleanName = spaceMatch[1]?.trim().replace(/^["']|["']$/g, '') || 'Ruvlora Security';
    return { name: cleanName, email: spaceMatch[2].trim() };
  }
  return { name: 'Ruvlora Security', email: trimmed };
}

function formatFromHeader(raw: string): string {
  const { name, email } = parseSenderAddress(raw);
  return `${name} <${email}>`;
}

@Injectable()
export class AuthMailerService {
  private readonly logger = new Logger(AuthMailerService.name);
  private readonly brevoApiKey: string;
  private readonly resendApiKey: string;
  private readonly fromAddress: string;

  constructor(@Optional() private readonly configService?: ConfigService) {
    this.brevoApiKey =
      this.configService?.get<string>('BREVO_API_KEY') || process.env.BREVO_API_KEY || '';
    this.resendApiKey =
      this.configService?.get<string>('RESEND_API_KEY') || process.env.RESEND_API_KEY || '';
    this.fromAddress =
      this.configService?.get<string>('AUTH_EMAIL_FROM') ||
      process.env.AUTH_EMAIL_FROM ||
      'Ruvlora Security <no-reply@ruvlora.com>';
  }

  async sendEmailVerification(params: {
    to: string;
    fullName: string;
    verifyUrl: string;
    expiresInHours?: number | undefined;
  }): Promise<TransactionalMailResult> {
    const ttlHours = params.expiresInHours ?? 24;
    const safeName = escapeHtml(params.fullName);
    const safeUrl = escapeHtml(params.verifyUrl);

    const subject = 'Verify your Ruvlora email address';
    const html = [
      `<div style="font-family: Georgia, serif; color: #26150E; max-width: 560px; margin: 0 auto; padding: 24px;">`,
      `<h1 style="font-size: 24px; font-weight: normal; margin-bottom: 16px;">Welcome to Ruvlora, ${safeName}</h1>`,
      `<p style="font-family: sans-serif; font-size: 14px; line-height: 1.6; color: #54524F;">`,
      `Please confirm your email address within ${ttlHours} hours to activate your Ruvlora account.`,
      `</p>`,
      `<p style="margin: 24px 0;">`,
      `<a href="${safeUrl}" style="background: #26150E; color: #FDFDFD; text-decoration: none; padding: 12px 20px; border-radius: 4px; font-family: sans-serif; font-size: 14px; display: inline-block;">Verify Email Address</a>`,
      `</p>`,
      `<p style="font-family: sans-serif; font-size: 12px; color: #75736F;">If you did not create a Ruvlora account, you can safely ignore this message.</p>`,
      `</div>`,
    ].join('');

    return this.dispatchEmail({
      to: params.to,
      subject,
      html,
      templateName: 'email_verify',
      devActionUrl: params.verifyUrl,
    });
  }

  async sendPasswordReset(params: {
    to: string;
    fullName?: string | undefined;
    resetUrl: string;
    appScope: AuthAppScope;
    expiresInMinutes?: number | undefined;
  }): Promise<TransactionalMailResult> {
    const ttlMinutes = params.expiresInMinutes ?? 30;
    const greeting = params.fullName ? `Hello ${escapeHtml(params.fullName)},` : 'Hello,';
    const safeUrl = escapeHtml(params.resetUrl);
    const portalLabel =
      params.appScope === 'admin' ? 'Ruvlora Operations Desk' : 'Ruvlora Storefront';

    const subject = `Reset your ${portalLabel} password`;
    const html = [
      `<div style="font-family: Georgia, serif; color: #26150E; max-width: 560px; margin: 0 auto; padding: 24px;">`,
      `<h1 style="font-size: 22px; font-weight: normal; margin-bottom: 16px;">Password Reset Request</h1>`,
      `<p style="font-family: sans-serif; font-size: 14px; line-height: 1.6; color: #54524F;">${greeting}</p>`,
      `<p style="font-family: sans-serif; font-size: 14px; line-height: 1.6; color: #54524F;">`,
      `We received a request to reset your ${escapeHtml(portalLabel)} password. This single-use link expires in ${ttlMinutes} minutes.`,
      `</p>`,
      `<p style="margin: 24px 0;">`,
      `<a href="${safeUrl}" style="background: #26150E; color: #FDFDFD; text-decoration: none; padding: 12px 20px; border-radius: 4px; font-family: sans-serif; font-size: 14px; display: inline-block;">Reset Password</a>`,
      `</p>`,
      `<p style="font-family: sans-serif; font-size: 12px; color: #75736F;">If you did not request a password reset, no changes have been made to your account.</p>`,
      `</div>`,
    ].join('');

    return this.dispatchEmail({
      to: params.to,
      subject,
      html,
      templateName: `password_reset_${params.appScope}`,
      devActionUrl: params.resetUrl,
    });
  }

  /** New admin account: a single-use link to set the first password (owner-created). */
  async sendAdminInvite(params: {
    to: string;
    fullName: string;
    setPasswordUrl: string;
    expiresInHours: number;
  }): Promise<TransactionalMailResult> {
    const safeUrl = escapeHtml(params.setPasswordUrl);
    const html = [
      `<div style="font-family: Georgia, serif; color: #26150E; max-width: 560px; margin: 0 auto; padding: 24px;">`,
      `<h1 style="font-size: 22px; font-weight: normal; margin-bottom: 16px;">Welcome to the Ruvlora Operations Desk</h1>`,
      `<p style="font-family: sans-serif; font-size: 14px; line-height: 1.6; color: #54524F;">Hello ${escapeHtml(params.fullName)},</p>`,
      `<p style="font-family: sans-serif; font-size: 14px; line-height: 1.6; color: #54524F;">`,
      `An admin account has been created for you. Set your password to sign in; you will then set up two-factor sign-in with an authenticator app. This single-use link expires in ${params.expiresInHours} hours.`,
      `</p>`,
      `<p style="margin: 24px 0;">`,
      `<a href="${safeUrl}" style="background: #26150E; color: #FDFDFD; text-decoration: none; padding: 12px 20px; border-radius: 4px; font-family: sans-serif; font-size: 14px; display: inline-block;">Set Password</a>`,
      `</p>`,
      `<p style="font-family: sans-serif; font-size: 12px; color: #75736F;">If you were not expecting this, you can ignore this email.</p>`,
      `</div>`,
    ].join('');

    return this.dispatchEmail({
      to: params.to,
      subject: 'Your Ruvlora Operations Desk account',
      html,
      templateName: 'admin_invite',
      devActionUrl: params.setPasswordUrl,
    });
  }

  private async dispatchEmail(params: {
    to: string;
    subject: string;
    html: string;
    templateName: string;
    devActionUrl?: string | undefined;
  }): Promise<TransactionalMailResult> {
    const nodeEnv = process.env.NODE_ENV || 'development';

    if (this.brevoApiKey) {
      const sender = parseSenderAddress(this.fromAddress);
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': this.brevoApiKey,
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender,
          to: [{ email: params.to }],
          subject: params.subject,
          htmlContent: params.html,
        }),
      });

      if (!response.ok) {
        const errorDetail = await response.text().catch(() => '');
        this.logger.error(
          `Brevo transactional email failed with status ${response.status} for template=${params.templateName}${errorDetail ? `: ${errorDetail}` : ''}`,
        );
        throw new InternalServerErrorException('Failed to dispatch transactional security email');
      }

      const payload = (await response.json()) as { messageId?: string };
      return {
        delivered: true,
        provider: 'brevo',
        messageId: payload.messageId,
      };
    }

    if (this.resendApiKey) {
      const formattedFrom = formatFromHeader(this.fromAddress);
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: formattedFrom,
          to: [params.to],
          subject: params.subject,
          html: params.html,
        }),
      });

      if (!response.ok) {
        const errorDetail = await response.text().catch(() => '');
        if (nodeEnv !== 'production' && response.status === 403) {
          this.logger.warn(
            `[Dev Mailer Fallback] Resend sandbox rejected recipient=${params.to} (403). Use your Resend account email to receive real emails or open dev link: ${params.devActionUrl ?? '(no url)'}`,
          );
          return { delivered: false, provider: 'logger-fallback' };
        }
        this.logger.error(
          `Resend transactional email failed with status ${response.status} for template=${params.templateName}${errorDetail ? `: ${errorDetail}` : ''}`,
        );
        throw new InternalServerErrorException('Failed to dispatch transactional security email');
      }

      const payload = (await response.json()) as { id?: string };
      return {
        delivered: true,
        provider: 'resend',
        messageId: payload.id,
      };
    }

    if (nodeEnv === 'production') {
      this.logger.error(
        'Neither BREVO_API_KEY nor RESEND_API_KEY is configured in production environment',
      );
      throw new InternalServerErrorException('Transactional email provider is not configured');
    }

    this.logger.log(
      `[Dev Mailer Fallback] template=${params.templateName} to=${params.to} subject="${params.subject}"${params.devActionUrl ? ` url=${params.devActionUrl}` : ''}`,
    );
    return { delivered: false, provider: 'logger-fallback' };
  }
}
