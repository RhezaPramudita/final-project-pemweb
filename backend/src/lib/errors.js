export class AppError extends Error {
  constructor(statusCode, code, message, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

// Express 4 tidak otomatis menangkap error dari route async, jadi bungkus dengan ini
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: { code: 'INVALID_JSON', message: 'Format JSON pada body request tidak valid' },
    });
  }

  // Fallback untuk error Prisma umum (berguna juga untuk CRUD Anggota 2)
  if (err?.code === 'P2002') {
    return res.status(409).json({
      error: { code: 'DUPLICATE_RECORD', message: 'Data sudah terdaftar (duplikat)' },
    });
  }
  if (err?.code === 'P2003') {
    return res.status(409).json({
      error: {
        code: 'RELATION_CONFLICT',
        message: 'Data masih terhubung dengan data lain sehingga tidak bisa diproses/dihapus',
      },
    });
  }
  if (err?.code === 'P2025') {
    return res.status(404).json({
      error: { code: 'NOT_FOUND', message: 'Data tidak ditemukan' },
    });
  }

  console.error(err);
  return res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan pada server' },
  });
}