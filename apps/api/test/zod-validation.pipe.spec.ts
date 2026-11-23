import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import { ZodValidationPipe } from '../src/common/pipes/zod-validation.pipe';

describe('ZodValidationPipe', () => {
  const testSchema = z.object({
    name: z.string().min(2),
    age: z.number().int().positive(),
  });

  const pipe = new ZodValidationPipe(testSchema);

  it('should pass valid data through and strip unknown keys', () => {
    const input = {
      name: 'Test Product',
      age: 25,
      extraMaliciousField: 'should be stripped',
    };

    const result = pipe.transform(input, { type: 'body' });
    expect(result).toEqual({
      name: 'Test Product',
      age: 25,
    });
    expect((result as Record<string, unknown>).extraMaliciousField).toBeUndefined();
  });

  it('should throw BadRequestException with formatted errors on invalid input', () => {
    const input = {
      name: 'T', // too short
      age: -5, // not positive
    };

    expect(() => pipe.transform(input, { type: 'body' })).toThrow(
      BadRequestException,
    );

    try {
      pipe.transform(input, { type: 'body' });
    } catch (err) {
      const response = (err as BadRequestException).getResponse() as {
        statusCode: number;
        errors: Array<{ field: string; message: string }>;
      };

      expect(response.statusCode).toBe(400);
      expect(response.errors).toHaveLength(2);
      expect(response.errors[0]?.field).toBe('name');
      expect(response.errors[1]?.field).toBe('age');
    }
  });
});
