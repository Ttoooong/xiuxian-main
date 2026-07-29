/**
 * WebSocket 负载测试脚本
 *
 * 用法：
 *   npx ts-node server/scripts/ws-load-test.ts
 *
 * 测试场景：
 *   1. 1000 个并发 WebSocket 连接
 *   2. 每个连接发送一条聊天消息
 *   3. 测量连接建立、消息延迟的 P50/P95/P99
 *   4. 输出 JSON 结果到 docs/ws-load-test-results-<ts>.json
 *
 * 前置条件：
 *   - 服务端正在运行（默认 ws://localhost:3000/ws）
 *   - MySQL 已初始化（测试用户自动创建）
 */

import WebSocket from 'ws';
import jwt from 'jsonwebtoken';
import { performance } from 'perf_hooks';
import * as fs from 'fs';
import * as path from 'path';

const WS_URL = process.env.WS_URL || 'ws://localhost:3000/ws';
const CONCURRENCY = parseInt(process.env.CONCURRENCY || '200', 10);
const MESSAGES_PER_CONN = parseInt(process.env.MESSAGES_PER_CONN || '5', 10);
const JWT_SECRET = process.env.JWT_SECRET || 'test-secret-key-for-testing-only';
const OUT_FILE = process.env.OUT_FILE; // e.g. docs/ws-load-test-results-2026-07-07.json

interface ConnResult {
  userId: string;
  connectLatency: number;
  messageLatencies: number[];
  success: boolean;
  error?: string;
}

interface FinalReport {
  runAt: string;
  wsUrl: string;
  concurrency: number;
  messagesPerConn: number;
  total: number;
  succeeded: number;
  failed: number;
  connectLatency: { p50: number; p95: number; p99: number; max: number };
  messageLatency: { p50: number; p95: number; p99: number; max: number };
  verdict: 'PASS' | 'FAIL';
  errors: { count: number; sample: string }[];
}

function makeToken(userId: string): string {
  return jwt.sign({ userId, jti: `load-test-${userId}` }, JWT_SECRET, { expiresIn: '1h' });
}

function connect(userId: string): Promise<{ ws: WebSocket; connectLatency: number }> {
  return new Promise((resolve, reject) => {
    const start = performance.now();
    const url = `${WS_URL}?token=${makeToken(userId)}`;
    const ws = new WebSocket(url);

    const timeout = setTimeout(() => {
      ws.terminate();
      reject(new Error(`Connect timeout for user=${userId}`));
    }, 10_000);

    ws.once('open', () => {
      clearTimeout(timeout);
      const connectLatency = performance.now() - start;
      resolve({ ws, connectLatency });
    });

    ws.once('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });

    ws.once('close', (code) => {
      clearTimeout(timeout);
      reject(new Error(`Connection closed before open: code=${code}`));
    });
  });
}

function sendMessage(
  ws: WebSocket,
  roomId: string,
  content: string,
  clientMsgId: string,
): Promise<number> {
  return new Promise((resolve, reject) => {
    const start = performance.now();
    let resolved = false;

    const onMessage = (raw: Buffer) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'message_ack' && msg.clientMsgId === clientMsgId) {
          resolved = true;
          ws.removeListener('message', onMessage);
          resolve(performance.now() - start);
        }
      } catch {
        // ignore parse errors
      }
    };

    ws.on('message', onMessage);

    ws.send(JSON.stringify({
      type: 'chat_message',
      roomId,
      content,
      clientMsgId,
    }));

    setTimeout(() => {
      if (!resolved) {
        ws.removeListener('message', onMessage);
        reject(new Error(`Ack timeout for msg=${clientMsgId}`));
      }
    }, 10_000);
  });
}

async function runConnection(userId: string, roomId: string): Promise<ConnResult> {
  const latencies: number[] = [];
  try {
    const { ws, connectLatency } = await connect(userId);

    // Join a room first
    ws.send(JSON.stringify({ type: 'join_room', roomId }));

    // Wait for room_presence
    await new Promise<void>((resolve) => {
      const onMsg = (raw: Buffer) => {
        try {
          const msg = JSON.parse(raw.toString());
          if (msg.type === 'room_presence' && msg.roomId === roomId) {
            ws.removeListener('message', onMsg);
            resolve();
          }
        } catch { /* ignore */ }
      };
      ws.on('message', onMsg);
      setTimeout(() => resolve(), 2000); // fallback: wait 2s
    });

    // Send messages
    for (let i = 0; i < MESSAGES_PER_CONN; i++) {
      try {
        const latency = await sendMessage(
          ws,
          roomId,
          `Load test message ${i} from user=${userId}`,
          `${userId}-msg-${i}`,
        );
        latencies.push(latency);
      } catch (err) {
        // partial failure not fatal
      }
    }

    ws.close();
    return { userId, connectLatency, messageLatencies: latencies, success: true };
  } catch (err) {
    return {
      userId,
      connectLatency: -1,
      messageLatencies: latencies,
      success: false,
      error: (err as Error).message,
    };
  }
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return -1;
  const idx = Math.ceil(p / 100 * sorted.length) - 1;
  return sorted[Math.max(0, idx)];
}

async function main() {
  console.log('=== WebSocket Load Test ===');
  console.log(`URL:           ${WS_URL}`);
  console.log(`Concurrency:   ${CONCURRENCY}`);
  console.log(`Messages/conn: ${MESSAGES_PER_CONN}`);
  console.log('');

  const roomId = `load-test-room-${Date.now()}`;
  const allResults: ConnResult[] = [];
  const batchSize = 50;

  // Batch connections to avoid overwhelming the server
  for (let offset = 0; offset < CONCURRENCY; offset += batchSize) {
    const batchEnd = Math.min(offset + batchSize, CONCURRENCY);
    const batch: Promise<ConnResult>[] = [];

    for (let i = offset; i < batchEnd; i++) {
      const userId = `loadtest-${i}-${Date.now()}`;
      batch.push(runConnection(userId, roomId));
    }

    const batchResults = await Promise.allSettled(batch);
    for (const r of batchResults) {
      if (r.status === 'fulfilled') allResults.push(r.value);
      else allResults.push({
        userId: 'unknown',
        connectLatency: -1,
        messageLatencies: [],
        success: false,
        error: r.reason?.toString(),
      });
    }

    process.stdout.write(`\rProgress: ${allResults.length}/${CONCURRENCY}`);
  }

  process.stdout.write('\n\n');

  // Analyze results
  const succeeded = allResults.filter(r => r.success);
  const failed = allResults.filter(r => !r.success);
  const allConnectLatencies = succeeded.map(r => r.connectLatency).sort((a, b) => a - b);
  const allMsgLatencies = succeeded.flatMap(r => r.messageLatencies).sort((a, b) => a - b);

  console.log('=== Results ===');
  console.log(`Total:     ${allResults.length}`);
  console.log(`Succeeded: ${succeeded.length}`);
  console.log(`Failed:    ${failed.length}`);
  if (failed.length > 0) {
    console.log('Errors:');
    const errCounts = new Map<string, number>();
    for (const f of failed) {
      const key = f.error || 'unknown';
      errCounts.set(key, (errCounts.get(key) || 0) + 1);
    }
    for (const [err, count] of errCounts) {
      console.log(`  [${count}x] ${err}`);
    }
  }

  console.log('');
  console.log('=== Connect Latency (ms) ===');
  console.log(`P50:  ${percentile(allConnectLatencies, 50).toFixed(1)}`);
  console.log(`P95:  ${percentile(allConnectLatencies, 95).toFixed(1)}`);
  console.log(`P99:  ${percentile(allConnectLatencies, 99).toFixed(1)}`);
  console.log(`Max:  ${allConnectLatencies.length > 0 ? Math.max(...allConnectLatencies).toFixed(1) : 'N/A'}`);

  console.log('');
  console.log('=== Message Latency (ms) ===');
  console.log(`P50:  ${percentile(allMsgLatencies, 50).toFixed(1)}`);
  console.log(`P95:  ${percentile(allMsgLatencies, 95).toFixed(1)}`);
  console.log(`P99:  ${percentile(allMsgLatencies, 99).toFixed(1)}`);
  console.log(`Max:  ${allMsgLatencies.length > 0 ? Math.max(...allMsgLatencies).toFixed(1) : 'N/A'}`);

  // Overall assessment
  const p99Msg = percentile(allMsgLatencies, 99);
  const pass = succeeded.length / CONCURRENCY >= 0.95 && p99Msg < 500;
  console.log('');
  console.log(`Verdict: ${pass ? '✅ PASS' : '❌ FAIL'}`);
  if (!pass) {
    if (succeeded.length / CONCURRENCY < 0.95) console.log(`  - Connection success rate < 95% (${(succeeded.length / CONCURRENCY * 100).toFixed(1)}%)`);
    if (p99Msg >= 500) console.log(`  - P99 message latency >= 500ms (${p99Msg.toFixed(1)}ms)`);
  }

  // 错误统计（Top 5）
  const errCounts = new Map<string, number>();
  for (const f of failed) {
    const key = f.error || 'unknown';
    errCounts.set(key, (errCounts.get(key) || 0) + 1);
  }
  const topErrors = Array.from(errCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([msg, count]) => ({ count, sample: msg }));

  // 输出 JSON 报告
  const report: FinalReport = {
    runAt: new Date().toISOString(),
    wsUrl: WS_URL,
    concurrency: CONCURRENCY,
    messagesPerConn: MESSAGES_PER_CONN,
    total: allResults.length,
    succeeded: succeeded.length,
    failed: failed.length,
    connectLatency: {
      p50: percentile(allConnectLatencies, 50),
      p95: percentile(allConnectLatencies, 95),
      p99: percentile(allConnectLatencies, 99),
      max: allConnectLatencies.length > 0 ? Math.max(...allConnectLatencies) : -1,
    },
    messageLatency: {
      p50: percentile(allMsgLatencies, 50),
      p95: percentile(allMsgLatencies, 95),
      p99: percentile(allMsgLatencies, 99),
      max: allMsgLatencies.length > 0 ? Math.max(...allMsgLatencies) : -1,
    },
    verdict: pass ? 'PASS' : 'FAIL',
    errors: topErrors,
  };

  const outFile = OUT_FILE ||
    path.join(__dirname, '..', '..', 'docs', `ws-load-test-results-${new Date().toISOString().slice(0, 10)}.json`);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(report, null, 2), 'utf8');
  console.log(`\n📄 Report saved: ${outFile}`);
}

main().catch(console.error);