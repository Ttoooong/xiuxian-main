/**
 * 手动触发历史消息归档（开发/测试用）
 *
 * 用法：
 *   npx ts-node server/scripts/trigger-archive.ts archive  # 执行归档
 *   npx ts-node server/scripts/trigger-archive.ts purge    # 清理 2 年以上归档
 *   npx ts-node server/scripts/trigger-archive.ts stats    # 查看归档统计
 *   npx ts-node server/scripts/trigger-archive.ts seed     # 插入一条 200 天前的测试消息
 */

import db from '../src/models/database';
import { archiveService } from '../src/services/archive.service';
import crypto from 'crypto';

async function seedOldMessage() {
  // 找一个现有房间与发送者
  const room = await db.get('SELECT id FROM chat_rooms LIMIT 1') as any;
  const sender = await db.get('SELECT id FROM users LIMIT 1') as any;
  if (!room || !sender) {
    console.error('No rooms or users found. Run dev server first to seed base data.');
    process.exit(1);
  }
  // 强制 200 天前 created_at
  const old = new Date(Date.now() - 200 * 24 * 60 * 60 * 1000);
  const id = crypto.randomUUID();
  await db.run(
    `INSERT INTO messages (id, room_id, sender_id, content, type, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, room.id, sender.id, '[Test] Old archive candidate', 'text', old],
  );
  console.log(`Seeded old message: id=${id} created_at=${old.toISOString()}`);
  return id;
}

async function main() {
  const cmd = process.argv[2] || 'archive';
  try {
    if (cmd === 'seed') {
      await seedOldMessage();
    } else if (cmd === 'archive') {
      console.log('Triggering archive...');
      const result = await archiveService.archive();
      console.log(`✅ Archive done: archived=${result.archived} deleted=${result.deleted}`);
    } else if (cmd === 'purge') {
      console.log('Triggering purge...');
      const purged = await archiveService.purge();
      console.log(`✅ Purge done: purged=${purged}`);
    } else if (cmd === 'stats') {
      const stats = await archiveService.stats();
      console.log('📊 Archive stats:');
      console.log(`  - archiveCount: ${stats.archiveCount}`);
      console.log(`  - oldestArchive: ${stats.oldestArchive ?? '(empty)'}`);
    } else {
      console.error(`Unknown command: ${cmd}`);
      console.error('Usage: trigger-archive.ts [archive|purge|stats|seed]');
      process.exit(1);
    }
    process.exit(0);
  } catch (err) {
    console.error('❌ Command failed:', err);
    process.exit(1);
  }
}

main();