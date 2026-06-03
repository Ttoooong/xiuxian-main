import dotenv from 'dotenv';
import path from 'path';
import crypto from 'crypto';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// 验证必需的安全配置
function validateSecurityConfig(): void {
  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('FATAL: JWT_SECRET environment variable is required in production');
    }
    console.warn('WARNING: JWT_SECRET not set. Using random secret (tokens will be invalidated on restart).');
  } else {
    if (jwtSecret.length < 32) {
      const msg = 'FATAL: JWT_SECRET must be at least 32 characters';
      if (process.env.NODE_ENV === 'production') throw new Error(msg);
      console.warn(`WARNING: ${msg}`);
    }
    if (jwtSecret === 'default-secret-key' || jwtSecret === 'your-secret-key' || jwtSecret === 'dev-only-secret-key-do-not-use-in-production') {
      const msg = 'FATAL: JWT_SECRET cannot be a default or placeholder value';
      if (process.env.NODE_ENV === 'production') throw new Error(msg);
      console.warn(`WARNING: ${msg}`);
    }
  }

  // 开发环境警告
  if (!process.env.JWT_SECRET && process.env.NODE_ENV !== 'production') {
    console.warn('⚠️  WARNING: Using default JWT_SECRET in development. Set JWT_SECRET in .env for production.');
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
    type: process.env.DATABASE_TYPE || 'sqlite', // 'sqlite' | 'postgres'
    path: process.env.DATABASE_PATH || './data/xianyang.db',
    // PostgreSQL 配置
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER || 'postgres',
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
      apiKey: process.env.WECHAT_API_KEY || '',
      notifyUrl: process.env.WECHAT_NOTIFY_URL || 'http://localhost:3000/api/v1/payment/callback/wechat',
    },
    alipay: {
      appId: process.env.ALIPAY_APP_ID || '',
      privateKey: process.env.ALIPAY_PRIVATE_KEY || '',
      alipayPublicKey: process.env.ALIPAY_PUBLIC_KEY || '',
      notifyUrl: process.env.ALIPAY_NOTIFY_URL || 'http://localhost:3000/api/v1/payment/callback/alipay',
      gateway: process.env.ALIPAY_GATEWAY || 'https://openapi.alipay.com/gateway.do',
    },
  },
};

export default config;
