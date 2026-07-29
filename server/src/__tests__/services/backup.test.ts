import { spawn } from 'child_process';
import { promises as fs } from 'fs';
import path from 'path';
import os from 'os';

// Mock child_process.spawn so we can drive behaviour without real binaries
jest.mock('child_process', () => {
  const original = jest.requireActual('child_process');
  return {
    ...original,
    spawn: jest.fn(),
  };
});

import { backupService } from '../../services/backup.service';

const mockedSpawn = spawn as jest.MockedFunction<typeof spawn>;

function fakeStreamProcess(opts: { stdout?: Buffer; stderr?: Buffer; exitCode: number }) {
  const EventEmitter = require('events').EventEmitter;
  const stdout = new EventEmitter();
  const stderr = new EventEmitter();
  const proc: any = new EventEmitter();
  proc.stdout = stdout;
  proc.stderr = stderr;
  proc.stdio = ['ignore', 'pipe', 'pipe'];

  setImmediate(() => {
    if (opts.stdout) stdout.emit('data', opts.stdout);
    if (opts.stderr) stderr.emit('data', opts.stderr);
    proc.emit('exit', opts.exitCode);
  });

  return proc;
}

function fakeProcessThatExitsWithCode(code: number) {
  const EventEmitter = require('events').EventEmitter;
  const proc: any = new EventEmitter();
  proc.stdout = new EventEmitter();
  proc.stderr = new EventEmitter();
  proc.stdio = ['ignore', 'pipe', 'pipe'];
  setImmediate(() => proc.emit('exit', code));
  return proc;
}

describe('BackupService', () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'backup-test-'));
    process.env.BACKUP_DIR = tempDir;
    mockedSpawn.mockReset();
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
    delete process.env.BACKUP_DIR;
  });

  describe('checkBinaries', () => {
    it('reports missing binaries when which calls fail', async () => {
      mockedSpawn.mockImplementation(() => fakeProcessThatExitsWithCode(1));
      const result = await backupService.checkBinaries();
      expect(result.mysqldump).toBe(false);
      expect(result.mysqlbinlog).toBe(false);
      expect(result.gpg).toBe(false);
    });

    it('reports present binaries when which returns 0', async () => {
      mockedSpawn.mockImplementation(() => fakeProcessThatExitsWithCode(0));
      const result = await backupService.checkBinaries();
      expect(result.mysqldump).toBe(true);
      expect(result.mysqlbinlog).toBe(true);
      expect(result.gpg).toBe(true);
    });
  });

  describe('runDailyBackup', () => {
    it('returns failure with clear error when mysqldump missing', async () => {
      mockedSpawn.mockImplementation(() => fakeProcessThatExitsWithCode(1));

      const result = await backupService.runDailyBackup();
      expect(result.success).toBe(false);
      expect(result.error || '').toMatch(/mysqldump.*PATH/);
    });

    it('writes .sql.gz when mysqldump returns valid dump', async () => {
      // Use incompressible random data so gzipped output is still > 1KB
      const header =
        '-- MySQL dump 10.13\n' +
        'CREATE DATABASE `xiuxian`;\n' +
        'USE `xiuxian`;\n' +
        'DROP TABLE IF EXISTS `users`;\n' +
        'CREATE TABLE `users` (id INT);\n';
      const randomPart = require('crypto').randomBytes(4096);
      const validDump = Buffer.concat([Buffer.from(header, 'utf8'), randomPart]);

      let callIndex = 0;
      mockedSpawn.mockImplementation((cmd: string) => {
        callIndex++;
        if (callIndex === 1) {
          // which mysqldump → ok
          return fakeProcessThatExitsWithCode(0);
        }
        if (cmd === 'mysqldump') {
          return fakeStreamProcess({ stdout: validDump, stderr: Buffer.alloc(0), exitCode: 0 });
        }
        return fakeStreamProcess({ stdout: Buffer.alloc(0), exitCode: 1 });
      });

      const result = await backupService.runDailyBackup();
      expect(result.success).toBe(true);
      expect(result.filePath || '').toMatch(/daily-.*\.sql\.gz$/);
      expect(result.sizeBytes || 0).toBeGreaterThanOrEqual(1024);

      if (result.filePath) {
        const stat = await fs.stat(result.filePath);
        expect(stat.size).toBe(result.sizeBytes);
      }
    });

    it('rejects tiny dumps as suspicious (< 1KB)', async () => {
      const tinyDump = Buffer.from('-- partial\n', 'utf8');

      let callIndex = 0;
      mockedSpawn.mockImplementation((cmd: string) => {
        callIndex++;
        if (callIndex === 1) {
          return fakeProcessThatExitsWithCode(0);
        }
        if (cmd === 'mysqldump') {
          return fakeStreamProcess({ stdout: tinyDump, stderr: Buffer.alloc(0), exitCode: 0 });
        }
        return fakeStreamProcess({ exitCode: 1 });
      });

      const result = await backupService.runDailyBackup();
      expect(result.success).toBe(false);
      expect(result.error || '').toMatch(/too small/);
    });
  });

  describe('runBinlogBackup', () => {
    it('returns failure when mysqlbinlog not in PATH', async () => {
      mockedSpawn.mockImplementation(() => fakeProcessThatExitsWithCode(1));
      const result = await backupService.runBinlogBackup();
      expect(result.success).toBe(false);
      expect(result.error || '').toMatch(/mysqlbinlog/);
    });
  });

  describe('pruneOldBackups', () => {
    it('deletes files older than retainDays, keeps fresh', async () => {
      const oldFile = path.join(tempDir, 'daily-20200101-000000.sql.gz');
      const newFile = path.join(tempDir, 'daily-20260723-120000.sql.gz');
      await fs.writeFile(oldFile, 'old');
      await fs.writeFile(newFile, 'new');
      const oldTime = new Date(Date.now() - 100 * 24 * 60 * 60 * 1000);
      const newTime = new Date();
      await fs.utimes(oldFile, oldTime, oldTime);
      await fs.utimes(newFile, newTime, newTime);

      const result = await backupService.pruneOldBackups(30);
      expect(result.deleted).toBe(1);
      expect(result.files.some((f) => f.includes('20200101'))).toBe(true);
      const still = await fs.stat(newFile);
      expect(still.size).toBe(3);
      await expect(fs.stat(oldFile)).rejects.toThrow();
    });

    it('is no-op when outDir is empty', async () => {
      const result = await backupService.pruneOldBackups(30);
      expect(result.deleted).toBe(0);
    });
  });

  describe('listBackups', () => {
    it('lists files with size and mtime, marks .gpg as encrypted', async () => {
      await fs.writeFile(path.join(tempDir, 'daily-20260723-120000.sql.gz'), 'sql');
      await fs.writeFile(path.join(tempDir, 'daily-20260723-120000.sql.gz.gpg'), 'gpg');

      const list = await backupService.listBackups();
      expect(list.length).toBe(2);

      const gpg = list.find((b) => b.name.endsWith('.gpg'));
      const sql = list.find((b) => b.name.endsWith('.sql.gz') && !b.name.endsWith('.gpg'));
      expect(gpg ? gpg.encrypted : false).toBe(true);
      expect(sql ? sql.encrypted : true).toBe(false);
      expect(list[0].modifiedAt >= list[1].modifiedAt).toBe(true);
    });

    it('returns empty when outDir does not exist', async () => {
      process.env.BACKUP_DIR = path.join(tempDir, 'nonexistent');
      const list = await backupService.listBackups();
      expect(list).toEqual([]);
    });
  });

  describe('encryptBackup', () => {
    it('rejects too-short passphrases', async () => {
      const f = path.join(tempDir, 'fake.sql');
      await fs.writeFile(f, 'x');
      const result = await backupService.encryptBackup(f, 'short');
      expect(result.success).toBe(false);
      expect(result.error || '').toMatch(/passphrase too short/);
    });

    it('rejects when gpg binary missing', async () => {
      const f = path.join(tempDir, 'fake.sql');
      await fs.writeFile(f, 'x');
      mockedSpawn.mockImplementation(() => fakeProcessThatExitsWithCode(1));
      const result = await backupService.encryptBackup(f, 'a-very-strong-passphrase-32-chars');
      expect(result.success).toBe(false);
      expect(result.error || '').toMatch(/gpg not found/);
    });
  });

  describe('restoreBackup', () => {
    it('returns error when file does not exist', async () => {
      const result = await backupService.restoreBackup('/nonexistent/path.sql.gz');
      expect(result.success).toBe(false);
      expect(result.error || '').toMatch(/file not found/);
    });
  });
});
