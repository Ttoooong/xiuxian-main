/**
 * 备份 CLI（手动 + CI 用）
 *
 * 用法：
 *   npx ts-node server/scripts/backup.ts daily          # 跑当日全量
 *   npx ts-node server/scripts/backup.ts binlog         # 跑一次 binlog 截取
 *   npx ts-node server/scripts/backup.ts list           # 列所有备份
 *   npx ts-node server/scripts/backup.ts prune [days]   # 清理 >days 天（默认 30）
 *   npx ts-node server/scripts/backup.ts check          # 检查二进制 + DB ping
 *   npx ts-node server/scripts/backup.ts restore <file> [targetDb]
 *   npx ts-node server/scripts/backup.ts encrypt <file> <passphrase>
 *
 * 例（CI 用）：
 *   npm run backup:daily           # 等价于 `npx ts-node scripts/backup.ts daily && scripts/daily-backup.sh upload`
 */

import { backupService } from '../src/services/backup.service';
import db from '../src/models/database';

async function checkConnectivity(): Promise<boolean> {
  try {
    await db.get('SELECT 1 AS ok');
    console.log('✅ DB connectivity: ok');
    return true;
  } catch (err: any) {
    console.error('❌ DB connectivity failed:', err.message);
    return false;
  }
}

async function main() {
  const cmd = process.argv[2] || 'help';

  try {
    if (cmd === 'daily') {
      const ok = await checkConnectivity();
      if (!ok) process.exit(1);
      const result = await backupService.runDailyBackup();
      if (result.success) {
        console.log(`✅ Daily backup: ${result.filePath} (${result.sizeBytes} bytes in ${result.durationMs}ms)`);
      } else {
        console.error(`❌ Daily backup failed: ${result.error}`);
        process.exit(1);
      }
    } else if (cmd === 'binlog') {
      const result = await backupService.runBinlogBackup();
      if (result.success) {
        console.log(`✅ Binlog backup: ${result.filePath} (${result.sizeBytes} bytes)`);
      } else {
        console.error(`❌ Binlog backup failed: ${result.error}`);
        process.exit(1);
      }
    } else if (cmd === 'list') {
      const list = await backupService.listBackups();
      console.log(`📦 Backups (${list.length}):`);
      for (const b of list) {
        console.log(`  ${b.modifiedAt}  ${b.sizeBytes.toString().padStart(10)}  ${b.encrypted ? '🔒 ' : '   '}${b.name}`);
      }
    } else if (cmd === 'prune') {
      const days = parseInt(process.argv[3] || '30', 10);
      const result = await backupService.pruneOldBackups(days);
      console.log(`🗑️  Pruned ${result.deleted} files older than ${days} days`);
    } else if (cmd === 'check') {
      const bins = await backupService.checkBinaries();
      console.log('🔍 Backup binary check:');
      console.log(`  mysqldump:   ${bins.mysqldump ? '✅' : '❌ (install mysql-client)'}`);
      console.log(`  mysqlbinlog: ${bins.mysqlbinlog ? '✅' : '❌ (install mysql-client)'}`);
      console.log(`  gpg:         ${bins.gpg ? '✅' : '❌ (install gnupg)'}`);
      const dbOk = await checkConnectivity();
      process.exit(dbOk ? 0 : 1);
    } else if (cmd === 'restore') {
      const file = process.argv[3];
      const target = process.argv[4];
      if (!file) {
        console.error('Usage: backup.ts restore <file> [targetDb]');
        process.exit(1);
      }
      const result = await backupService.restoreBackup(file, target);
      if (result.success) {
        console.log(`✅ Restore ${file} done in ${result.durationMs}ms`);
      } else {
        console.error(`❌ Restore failed: ${result.error}`);
        process.exit(1);
      }
    } else if (cmd === 'encrypt') {
      const file = process.argv[3];
      const pass = process.argv[4] || process.env.BACKUP_PASSPHRASE;
      if (!file || !pass) {
        console.error('Usage: backup.ts encrypt <file> <passphrase>');
        process.exit(1);
      }
      const result = await backupService.encryptBackup(file, pass);
      if (result.success) {
        console.log(`✅ Encrypted: ${result.filePath}`);
      } else {
        console.error(`❌ Encrypt failed: ${result.error}`);
        process.exit(1);
      }
    } else if (cmd === 'help' || cmd === '--help' || cmd === '-h') {
      console.log(`Backup CLI:
  daily          跑当日全量 mysqldump → backups/daily-*.sql.gz
  binlog         截一段 binlog → backups/binlog-*.sql
  list           列所有备份（含加密 + 过期清理）
  prune [days]   清理 >days 天（默认 30）
  check          检查二进制 + DB ping
  restore <f>    从备份还原到 DB（演练用）
  encrypt <f>    GPG 加密备份文件
  help           本帮助

环境变量：
  BACKUP_PASSPHRASE   GPG 加密密码（>=16 字符，建议从环境注入）
  BACKUP_DIR          输出目录（默认 server/backups/）
  MYSQL_PWD           DB 密码（推荐；不要写到 CLI 参数）`);
    } else {
      console.error(`Unknown command: ${cmd}. Run 'help' for usage.`);
      process.exit(1);
    }
    process.exit(0);
  } catch (err) {
    console.error('❌ Unexpected error:', err);
    process.exit(1);
  }
}

main();
