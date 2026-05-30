import { describe, it, expect } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import { ZodValidationPipe } from '../pipes/zod-validation.pipe';

const TestSchema = z.object({
  name: z.string().min(2, 'Mínimo 2 caracteres'),
  age: z.number().int().positive('Debe ser positivo'),
});

describe('ZodValidationPipe', () => {
  const pipe = new ZodValidationPipe(TestSchema);

  it('pasa datos válidos sin modificar (excepto transformaciones)', () => {
    const result = pipe.transform({ name: 'Juan', age: 30 });
    expect(result).toEqual({ name: 'Juan', age: 30 });
  });

  it('lanza BadRequestException con mensajes en array cuando hay errores', () => {
    expect(() => pipe.transform({ name: 'J', age: -1 })).toThrow(BadRequestException);
    try {
      pipe.transform({ name: 'J', age: -1 });
    } catch (e) {
      const err = e as BadRequestException;
      const response = err.getResponse() as { message: string[] };
      expect(Array.isArray(response.message)).toBe(true);
      expect(response.message.some((m) => m.includes('2 caracteres'))).toBe(true);
    }
  });

  it('lanza BadRequestException si el body no es un objeto', () => {
    expect(() => pipe.transform('not-an-object')).toThrow(BadRequestException);
  });
});
