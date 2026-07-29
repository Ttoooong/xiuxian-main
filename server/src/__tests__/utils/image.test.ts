import {
  detectImageMime,
  validateInput,
  cdnCacheHeaders,
  processImage,
  KIND_VARIANTS,
  ALLOWED_MIME,
  MAX_INPUT_BYTES,
} from '../../utils/image';

// 尝试加载 sharp：若可用则跑真实 resize/webp 断言，否则跳过降级相关断言
let sharp: any = null;
try {
  sharp = require('sharp');
} catch {
  sharp = null;
}

/** 造各格式的 magic-byte 头（后面补零到 16 字节，满足 length>=12） */
function magic(bytes: number[]): Buffer {
  const buf = Buffer.alloc(Math.max(16, bytes.length));
  bytes.forEach((b, i) => (buf[i] = b));
  return buf;
}

describe('image.detectImageMime', () => {
  it('识别 JPEG (FF D8 FF)', () => {
    expect(detectImageMime(magic([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
  });

  it('识别 PNG (89 50 4E 47)', () => {
    expect(detectImageMime(magic([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('image/png');
  });

  it('识别 GIF (47 49 46 38)', () => {
    expect(detectImageMime(magic([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]))).toBe('image/gif');
  });

  it('识别 WebP (RIFF....WEBP)', () => {
    const buf = magic([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    expect(detectImageMime(buf)).toBe('image/webp');
  });

  it('识别 HEIC (ftypheic)', () => {
    const buf = magic([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63]);
    expect(detectImageMime(buf)).toBe('image/heic');
  });

  it('未知/过短返回 null', () => {
    expect(detectImageMime(Buffer.from([0x00, 0x01, 0x02]))).toBeNull();
    expect(detectImageMime(magic([0x12, 0x34, 0x56, 0x78]))).toBeNull();
  });
});

describe('image.validateInput', () => {
  const png = magic([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  it('空文件被拒', () => {
    const r = validateInput(Buffer.alloc(0), 'avatar');
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/empty/);
  });

  it('超过 kind 上限被拒', () => {
    const big = Buffer.concat([png, Buffer.alloc(MAX_INPUT_BYTES['avatar'] + 1)]);
    const r = validateInput(big, 'avatar');
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/too large/);
  });

  it('无法识别的格式被拒', () => {
    const r = validateInput(magic([0x00, 0x11, 0x22, 0x33]), 'avatar');
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/unrecognized/);
  });

  it('合法 PNG 通过并回带 mime', () => {
    const r = validateInput(png, 'avatar');
    expect(r.ok).toBe(true);
    expect(r.mime).toBe('image/png');
  });

  it('moment-image 上限大于 avatar', () => {
    expect(MAX_INPUT_BYTES['moment-image']).toBeGreaterThan(MAX_INPUT_BYTES['avatar']);
  });
});

describe('image.cdnCacheHeaders', () => {
  it('默认 immutable 长缓存 + nosniff', () => {
    const h = cdnCacheHeaders();
    expect(h['Cache-Control']).toMatch(/public/);
    expect(h['Cache-Control']).toMatch(/immutable/);
    expect(h['X-Content-Type-Options']).toBe('nosniff');
  });

  it('可覆写 max-age', () => {
    const h = cdnCacheHeaders(60);
    expect(h['Cache-Control']).toContain('max-age=60');
  });
});

describe('image.KIND_VARIANTS 约束', () => {
  it('每个 kind 都有变体，且 quality 在 1-100', () => {
    for (const kind of Object.keys(KIND_VARIANTS) as Array<keyof typeof KIND_VARIANTS>) {
      const vs = KIND_VARIANTS[kind];
      expect(vs.length).toBeGreaterThan(0);
      for (const v of vs) {
        expect(v.quality).toBeGreaterThanOrEqual(1);
        expect(v.quality).toBeLessThanOrEqual(100);
        expect(v.width).toBeGreaterThan(0);
      }
    }
  });

  it('moment-image 含 thumb/medium/original 三档', () => {
    const suffixes = KIND_VARIANTS['moment-image'].map((v) => v.suffix).sort();
    expect(suffixes).toEqual(['', '_medium', '_thumb']);
  });

  it('ALLOWED_MIME 覆盖常见图片类型', () => {
    ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif'].forEach((m) =>
      expect(ALLOWED_MIME.has(m)).toBe(true)
    );
  });
});

(sharp ? describe : describe.skip)('image.processImage（sharp 可用时的真实转码）', () => {
  async function makePng(w: number, h: number): Promise<Buffer> {
    return sharp({
      create: { width: w, height: h, channels: 3, background: { r: 120, g: 80, b: 200 } },
    })
      .png()
      .toBuffer();
  }

  it('avatar：resize 到 256 + 转 webp + 生成 thumb', async () => {
    const input = await makePng(800, 600);
    const out = await processImage({ input, kind: 'avatar' });

    expect(out.degraded).toBe(false);
    expect(out.contentType).toBe('image/webp');
    expect(out.ext).toBe('.webp');

    const primary = out.variants.find((v) => v.suffix === '');
    expect(primary).toBeDefined();
    expect(primary!.width).toBe(256);
    expect(primary!.height).toBe(256);

    const thumb = out.variants.find((v) => v.suffix === '_thumb');
    expect(thumb).toBeDefined();
    expect(thumb!.width).toBe(64);

    // webp magic
    expect(detectImageMime(primary!.buffer)).toBe('image/webp');
  });

  it('moment-image：产出三档变体，宽度不放大原图', async () => {
    const input = await makePng(500, 500); // 小于 1080，不应放大
    const out = await processImage({ input, kind: 'moment-image' });

    expect(out.variants.length).toBe(3);
    const original = out.variants.find((v) => v.suffix === '');
    expect(original!.width).toBeLessThanOrEqual(500); // withoutEnlargement
  });

  it('非法输入抛错', async () => {
    await expect(
      processImage({ input: magic([0x00, 0x11, 0x22, 0x33]), kind: 'avatar' })
    ).rejects.toThrow();
  });
});
