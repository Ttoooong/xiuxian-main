import db, { initDatabaseAsync, saveDatabase } from '../../models/database';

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
    'user_meditation_logs',
    'user_sect_contributions',
    'sect_applications',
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
    'feedback',
    'settings',
    'user_roles',
    'role_permissions',
    'roles',
    'permissions',
    'user_cultivation',
    'users',
  ];

  for (const table of tables) {
    try {
      db.run(`DELETE FROM ${table}`);
    } catch (e) {
      // 表可能不存在
    }
  }

  saveDatabase();
}

export async function initTestDatabase(): Promise<void> {
  await initDatabaseAsync();
}

export function createTestUser(data: {
  username?: string;
  nickname?: string;
  phone?: string;
  email?: string;
  password?: string;
} = {}): any {
  const bcrypt = require('bcrypt');
  const { v4: uuidv4 } = require('uuid');
  const now = new Date().toISOString();

  const id = uuidv4();
  const username = data.username || `testuser_${Date.now()}`;
  const nickname = data.nickname || `TestUser_${Date.now()}`;
  const phone = data.phone || `138${String(Date.now()).slice(-8)}`;
  const email = data.email || `test_${Date.now()}@example.com`;
  const passwordHash = bcrypt.hashSync(data.password || 'password123', 10);

  db.prepare(`
    INSERT INTO users (id, username, nickname, phone, email, password_hash, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, username, nickname, phone, email, passwordHash, 1, now, now);

  db.prepare(`
    INSERT INTO user_cultivation (id, user_id, realm_level, realm_name, total_qi, current_qi, breakthrough_count, tribulation_count, stones, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(uuidv4(), id, 1, '练气期', 0, 0, 0, 0, 100, now, now);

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
