import dotenv from 'dotenv';
import path from 'path';
import crypto from 'crypto';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

/**
 * 🔒 已知的占位/弱密钥名单 — 上线前必须显式拒绝这些值。
 * 任何被列入此名单的字符串都视为"未配置"。
 */
const PLACEHOLDER_SECRETS = new Set<string>([
  'default-secret-key',
  'your-secret-key',
  'your-super-secret-key-here',
  'dev-only-secret-key-do-not-use-in-production',
  'dev-secret-please-change-this-in-production-min-32-chars',
  '',
]);

/**
 * 验证必需的安全配置。
 *
 * 启动时（特别是 production）必须严格校验：
 * 1. JWT_SECRET 必须存在；
 * 2. 长度 ≥ 32 字节（HS256 推荐 ≥ 32 字节 = 256 位）；
 * 3. 不能是任何已知的占位/弱密钥；
 * 4. 启动时打印实际密钥长度（仅长度，不打印内容）。
 *
 * 校验失败：
 * - production → throw → 进程以非零码退出（CI/PM2/Docker 会自动重启失败）
 * - development → 仅 WARN（保持开发流畅）
 */
function validateSecurityConfig(): void {
  const jwtSecret = process.env.JWT_SECRET;
  const isProduction = process.env.NODE_ENV === 'production';

  if (!jwtSecret || PLACEHOLDER_SECRETS.has(jwtSecret)) {
    if (isProduction) {
      throw new Error(
        'FATAL: JWT_SECRET is missing or set to a known placeholder. ' +
        'Generate one with `openssl rand -base64 48` and set it in the production environment.'
      );
    }
    console.warn('⚠️  WARNING: JWT_SECRET not set or placeholder. Using a random secret for this process (all tokens invalidated on restart).');
  } else if (jwtSecret.length < 32) {
    const msg = `JWT_SECRET must be at least 32 characters (current: ${jwtSecret.length}). Generate with \`openssl rand -base64 48\`.`;
    if (isProduction) throw new Error(`FATAL: ${msg}`);
    console.warn(`⚠️  WARNING: ${msg}`);
  } else {
    // 校验通过 → 仅打印长度，不打印内容
    console.log(`🔐 JWT secret strength: ${jwtSecret.length} bytes ✓`);
  }
}

validateSecurityConfig();

export const config = {
  // 服务器配置
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',

  // JWT 配置
  jwt: {
    secret: process.env.JWT_SECRET || crypto.randomBytes(48).toString('base64'),
    expiresIn: process.env.JWT_EXPIRES_IN || '2h',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  },

  // 数据库配置
  database: {
    type: process.env.DATABASE_TYPE || 'mysql',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'xiuxian',
  },

  // 真气转换配置
  qi: {
    perStep: parseInt(process.env.QI_PER_STEP || '1', 10),
    perRunningKm: parseInt(process.env.QI_PER_RUNNING_KM || '1000', 10),
    perCyclingKm: parseInt(process.env.QI_PER_CYCLING_KM || '500', 10),
    perExerciseMinute: parseInt(process.env.QI_PER_EXERCISE_MINUTE || '10', 10),
    perCalorie: parseInt(process.env.QI_PER_CALORIE || '5', 10),
    perGoodSleep: parseInt(process.env.QI_PER_GOOD_SLEEP || '500', 10),
  },

  // 天劫配置（每日步数要求）
  tribulation: {
    lianqi: parseInt(process.env.TRIBULATION_STEPS_LIANQI || '8000', 10),
    zhuji: parseInt(process.env.TRIBULATION_STEPS_ZHUJI || '12000', 10),
    jindan: parseInt(process.env.TRIBULATION_STEPS_JINDAN || '15000', 10),
    yuanying: parseInt(process.env.TRIBULATION_STEPS_YUANYING || '20000', 10),
  },

  // 排行榜配置
  leaderboard: {
    limit: parseInt(process.env.LEADERBOARD_LIMIT || '100', 10),
  },

  // 游戏常量
  game: {
    stepGoal: parseInt(process.env.STEP_GOAL || '10000', 10),
    trialSkipCostCopper: parseInt(process.env.TRIAL_SKIP_COST_COPPER || '2000', 10),
  },

  // 日志配置
  log: {
    level: process.env.LOG_LEVEL || 'info',
  },

  // 支付配置
  payment: {
    wechat: {
      appId: process.env.WECHAT_APP_ID || '',
      mchId: process.env.WECHAT_MCH_ID || '',
      apiV3Key: process.env.WECHAT_API_V3_KEY || '',
      privateKey: process.env.WECHAT_PRIVATE_KEY || '',
      privateKeyPath: process.env.WECHAT_PRIVATE_KEY_PATH || '',
      serialNo: process.env.WECHAT_SERIAL_NO || '',
      notifyUrl: process.env.WECHAT_NOTIFY_URL || 'http://localhost:3000/api/v1/payment/callback/wechat',
      sandbox: process.env.WECHAT_SANDBOX === '1',
    },
    alipay: {
      appId: process.env.ALIPAY_APP_ID || '',
      privateKey: process.env.ALIPAY_PRIVATE_KEY || '',
      privateKeyPath: process.env.ALIPAY_PRIVATE_KEY_PATH || '',
      alipayPublicKey: process.env.ALIPAY_PUBLIC_KEY || '',
      alipayPublicKeyPath: process.env.ALIPAY_PUBLIC_KEY_PATH || '',
      notifyUrl: process.env.ALIPAY_NOTIFY_URL || 'http://localhost:3000/api/v1/payment/callback/alipay',
      gateway: process.env.ALIPAY_GATEWAY || 'https://openapi.alipay.com/gateway.do',
      sandbox: process.env.ALIPAY_SANDBOX === '1',
    },
    invoice: {
      provider: process.env.INVOICE_PROVIDER || 'mock',
      // 票易通（百望云）凭证
      piaoyitong: {
        appKey: process.env.PIAOYITONG_APP_KEY || '',
        appSecret: process.env.PIAOYITONG_APP_SECRET || '',
        sellerId: process.env.PIAOYITONG_SELLER_ID || '',
        endpoint: process.env.PIAOYITONG_ENDPOINT || 'https://openapi.baiwang.com',
      },
      // 平台异步回调验签密钥（平台在回调 header 里带 HMAC-SHA256 签名）
      callbackSecret: process.env.INVOICE_CALLBACK_SECRET || '',
    },
  },

  // SMS 配置
  sms: {
    provider: process.env.SMS_PROVIDER || 'log',
    aliyun: {
      accessKeyId: process.env.ALIYUN_ACCESS_KEY_ID || '',
      accessKeySecret: process.env.ALIYUN_ACCESS_KEY_SECRET || '',
      signName: process.env.SMS_SIGN_NAME || '修仙养生录',
      endpoint: process.env.ALIYUN_SMS_ENDPOINT || 'dysmsapi.aliyuncs.com',
    },
    tencent: {
      secretId: process.env.TENCENT_SECRET_ID || '',
      secretKey: process.env.TENCENT_SECRET_KEY || '',
      sdkAppId: process.env.SMS_SDK_APP_ID || '',
      signName: process.env.SMS_SIGN_NAME || '修仙养生录',
      region: process.env.TENCENT_SMS_REGION || 'ap-guangzhou',
    },
  },

  // 推送配置
  push: {
    provider: process.env.PUSH_PROVIDER || 'log',
    fcm: {
      credentialsPath: process.env.FCM_CREDENTIALS_PATH || '',
      credentialsJson: process.env.FCM_CREDENTIALS_JSON || '',
      projectId: process.env.FCM_PROJECT_ID || '',
    },
    apns: {
      keyId: process.env.APNS_KEY_ID || '',
      teamId: process.env.APNS_TEAM_ID || '',
      keyPath: process.env.APNS_KEY_PATH || '',
      bundleId: process.env.APNS_BUNDLE_ID || '',
      production: process.env.APNS_PRODUCTION === '1',
    },
    jpush: {
      appKey: process.env.JPUSH_APP_KEY || '',
      masterSecret: process.env.JPUSH_MASTER_SECRET || '',
      apnsProduction: process.env.JPUSH_APNS_PRODUCTION === '1',
    },
  },

  // OAuth 配置
  oauth: {
    wechat: {
      appId: process.env.WECHAT_OAUTH_APP_ID || '',
      appSecret: process.env.WECHAT_OAUTH_APP_SECRET || '',
    },
    apple: {
      clientId: process.env.APPLE_CLIENT_ID || '',
      teamId: process.env.APPLE_TEAM_ID || '',
      keyId: process.env.APPLE_KEY_ID || '',
      privateKeyPath: process.env.APPLE_PRIVATE_KEY_PATH || '',
      privateKey: process.env.APPLE_PRIVATE_KEY || '',
    },
    google: {
      clientId: process.env.GOOGLE_OAUTH_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_OAUTH_CLIENT_SECRET || '',
    },
  },

  // 安全：HMAC 签名密钥（敏感端点防伪造）
  security: {
    hmacSecret: process.env.HMAC_SECRET || '',
    // 字段加密密钥（AES-256-GCM，base64 编码的 32 字节）
    fieldEncryptionKey: process.env.FIELD_ENCRYPTION_KEY || '',
    // 登录失败锁定策略
    lockout: {
      maxAttempts: parseInt(process.env.LOGIN_MAX_ATTEMPTS || '5', 10),
      windowMinutes: parseInt(process.env.LOGIN_ATTEMPT_WINDOW_MINUTES || '15', 10),
      lockMinutes: parseInt(process.env.LOGIN_LOCK_MINUTES || '15', 10),
    },
  },

  // T3 静态资源 / 头像 / 朋友圈图片
  storage: {
    backend: (process.env.STORAGE_BACKEND || 'local') as 'local' | 's3',
    localUploadDir: process.env.LOCAL_UPLOAD_DIR || './data/uploads',
    localPublicUrl: process.env.LOCAL_PUBLIC_URL || '',  // 留空 → 自动用 http://<host>
    cdnBaseUrl: process.env.CDN_BASE_URL || '',           // 设置后所有 URL 走 CDN
    cdnCacheMaxAge: parseInt(process.env.CDN_CACHE_MAX_AGE || '31536000', 10),
    s3: {
      endpoint: process.env.S3_ENDPOINT || '',
      bucket: process.env.S3_BUCKET || 'xiuxian-assets',
      region: process.env.S3_REGION || 'us-east-1',
      accessKey: process.env.S3_ACCESS_KEY || '',
      secretKey: process.env.S3_SECRET_KEY || '',
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === '1',  // MinIO 需要
      publicBaseUrl: process.env.S3_PUBLIC_BASE_URL || '',  // 留空 → endpoint+bucket
    },
  },
};

export default config;
