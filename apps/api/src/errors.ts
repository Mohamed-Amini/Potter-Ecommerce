import type { ApiError } from '@pottery/shared';

export abstract class AppError extends Error {
  abstract readonly code: ApiError['code'];
  abstract readonly status: 400 | 401 | 403 | 404 | 409 | 422 | 429;
  readonly field?: string;
  readonly issues?: Issue[];
}
export type Issue = NonNullable<ApiError['issues']>[number];

export class ConflictError extends AppError {
  override readonly name = 'ConflictError';
  readonly code = 'CONFLICT' as const;
  readonly status = 409 as const;
  override readonly field: string;

  constructor(field: string, message: string, options?: ErrorOptions) {
    super(message, options);
    this.field = field;
  }
}

export class NotFoundError extends AppError {
  override readonly name = 'NotFoundError';
  readonly code = 'NOT_FOUND' as const;
  readonly status = 404 as const;

  constructor(resource: string, id: string, options?: ErrorOptions) {
    super(`${resource} ${id} not found`, options);
  }
}

export class OutOfStockError extends AppError {
  override readonly name = 'OutOfStockError';
  readonly code = 'OUT_OF_STOCK' as const;
  readonly status = 409 as const;

  constructor(
    override readonly issues: Issue[],
    options?: ErrorOptions,
  ) {
    super(`Some items are no longer available in that quantity.`, options);
  }
}

export class ValidationError extends AppError {
  override readonly name = 'ValidationError';
  readonly code = 'VALIDATION_FAILED' as const;
  readonly status = 422 as const;

  constructor(
    override readonly issues: Issue[],
    message = 'The request is not valid.',
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}
