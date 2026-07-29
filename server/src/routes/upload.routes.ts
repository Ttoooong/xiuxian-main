import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { authMiddleware } from '../middleware/auth.middleware';
import { uploadRateLimiter } from '../middleware/rate-limiter';
import { processImage, UploadKind, MAX_INPUT_BYTES, validateInput, detectImageMime } from '../utils/image';
import { storageService } from '../services/storage.service';
import { logger } from '../utils/logger';

const router = Router();

// Memory storage：buffer 留在内存，配合 sharp 处理；超过 MAX_BYTES 413 拒
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB hard limit（moment 类最大）
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    // 粗校验 mime + ext（保留二次校验 detectImageMime）
    const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif']);
    if (!allowedMimes.has(file.mimetype)) {
      cb(new Error(`unsupported content-type: ${file.mimetype}`));
      return;
    }
    cb(null, true);
  },
});

/** 把 :kind 映射到 UploadKind（白名单） */
function parseKind(raw: string): UploadKind | null {
  const allowed: UploadKind[] = ['avatar', 'item-icon', 'achievement-icon', 'moment-image'];
  return allowed.includes(raw as UploadKind) ? (raw as UploadKind) : null;
}

/**
 * POST /upload/:kind  —— multipart/form-data, field='file'
 *
 * 返回：
 *   {
 *     url: '<CDN>',                          ← 主图
 *     key: 'uploads/avatar/123/abc.webp',
 *     variants: [{suffix, url, key, width, height, size}],  ← 多尺寸（仅 moment-image）
 *     contentType: 'image/webp',
 *     width, height,
 *     degraded: bool                         ← sharp 不可用时为 true
 *   }
 */
router.post('/:kind',
  authMiddleware,
  uploadRateLimiter,
  upload.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const kind = parseKind(req.params.kind);
      if (!kind) {
        return res.status(400).json({ code: 400, message: `unsupported kind: ${req.params.kind}`, timestamp: Date.now() });
      }
      if (!req.file) {
        return res.status(400).json({ code: 400, message: 'file field is required', timestamp: Date.now() });
      }

      const input = req.file.buffer;

      // 1. 再次校验（更严的服务端校验，不依赖 multer 的 mime header）
      const check = validateInput(input, kind);
      if (!check.ok) {
        return res.status(400).json({ code: 400, message: check.reason!, timestamp: Date.now() });
      }

      // 2. sharp 处理
      const processed = await processImage({ input, kind });

      // 3. 入 storage
      const userId = req.userId!;
      const stored = await storageService.put({
        kind,
        userId,
        variants: processed.variants.map((v) => ({
          suffix: v.suffix,
          buffer: v.buffer,
          contentType: processed.contentType,
          ext: processed.ext,
          width: v.width,
          height: v.height,
        })),
      });

      const primary = stored.variants.find((v) => v.suffix === '') || stored.variants[0];

      // 4. 审计 / 日志
      logger.info('[upload] success', {
        userId,
        kind,
        key: stored.key,
        sizeBytes: primary.size,
        degraded: processed.degraded,
      });

      res.json({
        code: 0,
        message: '上传成功',
        data: {
          url: primary.cdnUrl,
          key: stored.key,
          variants: stored.variants.map((v) => ({
            suffix: v.suffix,
            url: v.cdnUrl,
            key: v.key,
            size: v.size,
            width: v.width,
            height: v.height,
          })),
          contentType: primary.contentType,
          width: primary.width,
          height: primary.height,
          degraded: processed.degraded,
        },
        timestamp: Date.now(),
      });
    } catch (err: any) {
      // multer 文件超大抛 MulterError
      if (err?.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ code: 413, message: `文件过大（上限 ${MAX_INPUT_BYTES['moment-image'] / 1024 / 1024}MB）`, timestamp: Date.now() });
        return;
      }
      logger.error('[upload] failed', { error: err.message });
      next(err);
    }
  }
);

/** multer error → JSON 友好 */
router.use((err: any, req: Request, res: Response, next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({
      code: err.code === 'LIMIT_FILE_SIZE' ? 413 : 400,
      message: err.message,
      timestamp: Date.now(),
    });
    return;
  }
  if (err?.message?.startsWith('unsupported content-type')) {
    res.status(415).json({ code: 415, message: err.message, timestamp: Date.now() });
    return;
  }
  next(err);
});

export default router;
