import fs from 'fs';
import path from 'path';

export interface ConfigLoaderOptions {
  configDir?: string;
  env?: string;
}

export class ConfigLoader {
  private configDir: string;
  private env: string;

  constructor(options: ConfigLoaderOptions = {}) {
    this.configDir = options.configDir || path.resolve(__dirname, '../../config');
    this.env = options.env || process.env.NODE_ENV || 'development';
  }

  load(): Record<string, any> {
    const config: Record<string, any> = {};

    this.loadDefault(config);
    this.loadEnv(config);
    this.loadEnvVariables(config);

    return config;
  }

  private loadDefault(target: Record<string, any>): void {
    const defaultPath = path.join(this.configDir, 'default.json');
    if (fs.existsSync(defaultPath)) {
      const defaultConfig = JSON.parse(fs.readFileSync(defaultPath, 'utf-8'));
      this.merge(target, defaultConfig);
    }
  }

  private loadEnv(target: Record<string, any>): void {
    const envPath = path.join(this.configDir, `${this.env}.json`);
    if (fs.existsSync(envPath)) {
      const envConfig = JSON.parse(fs.readFileSync(envPath, 'utf-8'));
      this.merge(target, envConfig);
    }
  }

  private loadEnvVariables(target: Record<string, any>): void {
    const envMappings: Record<string, { path: string[]; transform: (v: string) => any }> = {
      PORT: { path: ['server', 'port'], transform: (v) => parseInt(v, 10) },
      HOST: { path: ['server', 'host'], transform: (v) => v },
      NODE_ENV: { path: ['nodeEnv'], transform: (v) => v },
      JWT_SECRET: { path: ['jwt', 'secret'], transform: (v) => v },
      JWT_EXPIRES_IN: { path: ['jwt', 'expiresIn'], transform: (v) => v },
      JWT_REFRESH_EXPIRES_IN: { path: ['jwt', 'refreshExpiresIn'], transform: (v) => v },
      DATABASE_TYPE: { path: ['database', 'type'], transform: (v) => v },
      DATABASE_PATH: { path: ['database', 'path'], transform: (v) => v },
      DB_HOST: { path: ['database', 'host'], transform: (v) => v },
      DB_PORT: { path: ['database', 'port'], transform: (v) => parseInt(v, 10) },
      DB_USER: { path: ['database', 'user'], transform: (v) => v },
      DB_PASSWORD: { path: ['database', 'password'], transform: (v) => v },
      DB_NAME: { path: ['database', 'database'], transform: (v) => v },
      LOG_LEVEL: { path: ['log', 'level'], transform: (v) => v },
    };

    for (const [envKey, config] of Object.entries(envMappings)) {
      const envValue = process.env[envKey];
      if (envValue !== undefined) {
        this.setNestedValue(target, config.path, config.transform(envValue));
      }
    }
  }

  private setNestedValue(obj: Record<string, any>, path: string[], value: any): void {
    let current = obj;
    for (let i = 0; i < path.length - 1; i++) {
      const key = path[i];
      if (!(key in current)) {
        current[key] = {};
      }
      current = current[key];
    }
    current[path[path.length - 1]] = value;
  }

  private merge(target: Record<string, any>, source: Record<string, any>): void {
    for (const key of Object.keys(source)) {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        if (!(key in target)) {
          target[key] = {};
        }
        this.merge(target[key] as Record<string, any>, source[key] as Record<string, any>);
      } else {
        target[key] = source[key];
      }
    }
  }
}
