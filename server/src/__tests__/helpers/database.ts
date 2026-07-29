import path from 'path';
import fs from 'fs';
import db, { initDatabaseAsync, saveDatabase } from '../../models/database';

let schemaInitialized = false;

export async function cleanDatabase(): Promise<void> {
  const tables = [
    'trial_event_logs',
    'user_heaven_trials',
    'heaven_trial_types',
    'trial_preparations',
    'token_blacklist',
    'checkin_records',
    'breakthrough_tasks',
    'daily_qi_records',
    'sect_members',
    'sects',
    'friendships',
    'notifications',
    'user_items',
    'user_skills',
    'user_pills',
    'pill_effects',
    'user_vip',
    'orders',
    'user_roles',
    'role_permissions',
    'roles',
    'permissions',
    'user_cultivation',
    'users',
  ];

  for (const table of tables) {
    try {
      await db.run(`DELETE FROM ${table}`);
    } catch (e) {
      // 表可能不存在
    }
  }

  // Re-seed base data (skills, pills, etc.) after cleaning
  await reseedBaseData();

  saveDatabase();
}

async function reseedBaseData(): Promise<void> {
  const { initBaseData } = await import('../../models/database');
  await initBaseData();
}

export async function initTestDatabase(): Promise<void> {
  await initDatabaseAsync();
  if (!schemaInitialized) {
    await applySchema();
    schemaInitialized = true;
  }
  await reseedBaseData();
}

async function applySchema(): Promise<void> {
  const schemaPath = path.resolve(__dirname, '../../../migrations/001_schema.sql');
  const raw = fs.readFileSync(schemaPath, 'utf-8');

  // Strip out SQL comments (lines starting with --)
  const cleaned = raw
    .split('\n')
    .filter(line => !line.trim().startsWith('--'))
    .join('\n');

  // Split into individual statements on `;`
  const statements = cleaned
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0);

  for (const stmt of statements) {
    try {
      await db.exec(stmt);
    } catch (e: any) {
      if (!e.message.includes('already exists')) {
        console.error('Schema error:', e.message, '\nStatement:', stmt.substring(0, 200));
      }
    }
  }
}

export async function createTestUser(data: {
  username?: string;
  nickname?: string;
  phone?: string;
  email?: string;
  password?: string;
} = {}): Promise<any> {
  const bcrypt = require('bcrypt');
  const { v4: uuidv4 } = require('uuid');
  const now = new Date().toISOString();

  const id = uuidv4();
  const username = data.username || `testuser_${Date.now()}`;
  const nickname = data.nickname || `TestUser_${Date.now()}`;
  const phone = data.phone || `138${String(Date.now()).slice(-8)}`;
  const email = data.email || `test_${Date.now()}@example.com`;
  const passwordHash = bcrypt.hashSync(data.password || 'password123', 10);

  await db.prepare(`
    INSERT INTO users (id, username, nickname, phone, email, password_hash, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, username, nickname, phone, email, passwordHash, 1, now, now);

  await db.prepare(`
    INSERT INTO user_cultivation (id, user_id, realm_level, realm_name, total_qi, current_qi, breakthrough_count, tribulation_count, stones, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(uuidv4(), id, 1, '凡人', 0, 0, 0, 0, 100, now, now);

  return { id, username, nickname, phone, email };
}

export function getTestToken(userId: string): string {
  const jwt = require('jsonwebtoken');
  return jwt.sign(
    { userId, jti: 'test-jti' },
    process.env.JWT_SECRET || 'test-secret',
    { expiresIn: '1h' }
  );
}