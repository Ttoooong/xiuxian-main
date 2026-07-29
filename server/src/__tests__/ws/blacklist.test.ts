/**
 * Friendship Blacklist — Integration Tests
 *
 * These tests require a live MySQL test database.
 * They will be skipped automatically if the DB is not reachable.
 *
 * To run: ensure MySQL is running and DB_NAME points to a test database.
 */

import { friendshipRepository } from '../../models/friendship.repository';
import db from '../../models/database';

let dbReachable = false;

beforeAll(async () => {
  try {
    // Try a trivial query to verify DB connectivity
    await db.get('SELECT 1 as ok');
    dbReachable = true;
  } catch {
    dbReachable = false;
  }
});

describe('Friendship Repository — Blacklist (integration)', () => {
  const userA = 'blacklist-test-user-a';
  const userB = 'blacklist-test-user-b';

  afterAll(async () => {
    if (!dbReachable) return;
    try {
      await friendshipRepository.unblockUser(userA, userB);
      await friendshipRepository.unblockUser(userB, userA);
    } catch {
      // ignore cleanup errors
    }
  });

  (dbReachable ? it : it.skip)('should block a user successfully', async () => {
    const result = await friendshipRepository.blockUser(userA, userB);
    expect(result).toBe(true);
  });

  (dbReachable ? it : it.skip)('should detect blocked user via isBlocked', async () => {
    const blocked = await friendshipRepository.isBlocked(userA, userB);
    expect(blocked).toBe(true);
  });

  (dbReachable ? it : it.skip)('should list blocked users', async () => {
    const blockedList = await friendshipRepository.getBlockedList(userA);
    expect(blockedList.some(b => b.user_id === userB || b.friend_id === userB)).toBe(true);
  });

  (dbReachable ? it : it.skip)('should unblock a user successfully', async () => {
    const result = await friendshipRepository.unblockUser(userA, userB);
    expect(result).toBe(true);
  });

  (dbReachable ? it : it.skip)('should not detect as blocked after unblock', async () => {
    const blocked = await friendshipRepository.isBlocked(userA, userB);
    expect(blocked).toBe(false);
  });

  (dbReachable ? it : it.skip)('should be idempotent — unblocking again returns false', async () => {
    const result = await friendshipRepository.unblockUser(userA, userB);
    expect(result).toBe(false);
  });

  (dbReachable ? it : it.skip)('should handle blocking in the reverse direction independently', async () => {
    await friendshipRepository.blockUser(userB, userA);
    const bBlockedA = await friendshipRepository.isBlocked(userB, userA);
    expect(bBlockedA).toBe(true);

    const aBlockedB = await friendshipRepository.isBlocked(userA, userB);
    expect(aBlockedB).toBe(false);

    await friendshipRepository.unblockUser(userB, userA);
  });

  (dbReachable ? it : it.skip)('should clear existing friendship when blocking', async () => {
    await friendshipRepository.blockUser(userA, userB);
    await friendshipRepository.unblockUser(userA, userB);

    const existing = await friendshipRepository.findFriendship(userA, userB);
    expect(existing).toBeNull();
  });
});

describe('Friendship Repository — Blacklist (API surface)', () => {
  it('should expose blockUser', () => {
    expect(typeof friendshipRepository.blockUser).toBe('function');
  });

  it('should expose unblockUser', () => {
    expect(typeof friendshipRepository.unblockUser).toBe('function');
  });

  it('should expose isBlocked', () => {
    expect(typeof friendshipRepository.isBlocked).toBe('function');
  });

  it('should expose getBlockedList', () => {
    expect(typeof friendshipRepository.getBlockedList).toBe('function');
  });

  it('should expose findFriendship', () => {
    expect(typeof friendshipRepository.findFriendship).toBe('function');
  });
});