export function ok<T>(data: T, meta?: Record<string, unknown>) {
  return {
    success: true as const,
    data,
    meta,
  };
}

export function fail(code: string, message: string, field?: string) {
  return {
    success: false as const,
    error: {
      code,
      message,
      field,
    },
  };
}
