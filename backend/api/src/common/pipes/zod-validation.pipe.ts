import { PipeTransform, Injectable, ArgumentMetadata, BadRequestException } from '@nestjs/common';
import { type ZodSchema, ZodError } from 'zod';

@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private schema?: ZodSchema) {}

  transform(value: unknown, metadata: ArgumentMetadata) {
    const activeSchema = this.schema || (metadata.metatype as unknown as ZodSchema);

    if (
      !activeSchema ||
      typeof (activeSchema as { safeParse?: unknown }).safeParse !== 'function'
    ) {
      return value;
    }

    const result = activeSchema.safeParse(value);

    if (!result.success) {
      const error = result.error as ZodError;
      const formattedErrors = error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
        code: issue.code,
      }));

      throw new BadRequestException({
        statusCode: 400,
        message: 'Input validation failed',
        errors: formattedErrors,
      });
    }

    return result.data;
  }
}
