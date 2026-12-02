import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { EngineInputError } from "@optionlens/engine";
import type { Request, Response } from "express";

/**
 * One error shape for every failure:
 *   { statusCode, message, errors?, path, timestamp }
 * `message` is always a human-readable string and `errors` carries structured
 * details (for example the failing CSV rows), so the web client can show both.
 * Engine input errors are the user's fault and become 400, not 500.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = "Internal server error";
    let errors: unknown;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const payload = exception.getResponse();
      if (typeof payload === "string") {
        message = payload;
      } else {
        const body = payload as { message?: string | string[]; errors?: unknown };
        message = Array.isArray(body.message)
          ? body.message.join("; ")
          : (body.message ?? exception.message);
        errors = body.errors;
      }
    } else if (exception instanceof EngineInputError) {
      status = HttpStatus.BAD_REQUEST;
      message = exception.message;
    } else {
      this.logger.error(
        `${request.method} ${request.url}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    response.status(status).json({
      statusCode: status,
      message,
      ...(errors === undefined ? {} : { errors }),
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }
}
