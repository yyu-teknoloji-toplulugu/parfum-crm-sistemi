import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';

/**
 * KVKK & Güvenlik Kuralı (.antigravityrules):
 * - Sunucu hata detayları (stack trace, SQL sorgu metinleri, tablo adları)
 *   son kullanıcıya döndürülmez.
 * - Hata loglarına müşteri kişisel verileri (request body / query PII) yazılmaz.
 */
@Catch()
export class GlobalHttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalHttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const reply = context.getResponse<FastifyReply>();
    const request = context.getRequest<FastifyRequest>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const message =
      exception instanceof HttpException
        ? this.extractSafeMessage(exception)
        : 'Beklenmeyen bir sunucu hatası oluştu.';

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `Internal error on ${request.method} ${request.url.split('?')[0]} (status=${status})`,
      );
    }

    reply.status(status).send({
      statusCode: status,
      message,
      timestamp: new Date().toISOString(),
    });
  }

  private extractSafeMessage(exception: HttpException): string | string[] {
    const response = exception.getResponse();

    if (typeof response === 'string') {
      return response;
    }

    if (typeof response === 'object' && response !== null && 'message' in response) {
      const candidate = (response as { message?: unknown }).message;
      if (typeof candidate === 'string' || Array.isArray(candidate)) {
        return candidate as string | string[];
      }
    }

    return exception.message;
  }
}
