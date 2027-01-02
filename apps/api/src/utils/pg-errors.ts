const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';

const FIELD_BY_CONSTRAINT: Record<string, string> = {
  products_slug_unique: 'slug',
  categories_slug_unique: 'slug',
  order_requests_idempotency_key_unique: 'Idempotency-Key',
};

interface PgError {
  cause: { code: string; constraint_name?: string };
}

function hasPgCode(error: unknown, code: string): error is PgError {
  if (typeof error !== 'object' || error === null || !('cause' in error)) return false;
  const cause: unknown = error.cause;
  if (typeof cause !== 'object' || cause === null || !('code' in cause)) return false;
  return cause.code === code;
}

export function isUniqueViolation(error: unknown): error is PgError {
  return hasPgCode(error, UNIQUE_VIOLATION);
}

export function isForeignKeyViolation(error: unknown): error is PgError {
  return hasPgCode(error, FOREIGN_KEY_VIOLATION);
}

export function conflictingField(error: PgError): string {
  const constraint = error.cause.constraint_name;
  return (constraint !== undefined ? FIELD_BY_CONSTRAINT[constraint] : undefined) ?? 'unknown';
}
