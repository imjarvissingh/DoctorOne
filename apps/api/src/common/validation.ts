import { applyDecorators, type PipeTransform } from '@nestjs/common';
import { ApiBody } from '@nestjs/swagger';
import { z } from 'zod';
import { ApiException } from './errors';

export class Zod<T extends z.ZodType> implements PipeTransform<unknown, z.output<T>> {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.output<T> {
    const parsed = this.schema.safeParse(value ?? {});
    if (!parsed.success) throw new ApiException('VALIDATION_FAILED');
    return parsed.data;
  }
}

/** Documents a request body in OpenAPI from the same schema that validates it. */
export function ZodDoc(schema: z.ZodType) {
  return applyDecorators(
    ApiBody({ schema: z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }) as object }),
  );
}

export const Uuid = new Zod(z.uuid());
