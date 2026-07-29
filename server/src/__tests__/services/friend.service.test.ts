import { initTestDatabase, cleanDatabase, createTestUser } from '../helpers/database';
import db from '../../models/database';
import { friendService } from '../../services/friend.service';

describe('FriendService', () => {
  let user1: { id: string; username: string; nickname: string };
  let user2: { id: string; username: string; nickname: string };

  beforeAll(async () => {
    await initTestDatabase();
  });

  beforeEach(async () => {
    user1 = await createTestUser({ username: 'alice', nickname: 'Alice' });
    user2 = await createTestUser({ username: 'bob', nickname: 'Bob' });
  });

  afterEach(async () => {
    await cleanDatabase();
  });

  // ===== sendRequest =====
  describe('sendRequest', () => {
    it('should create a pending friendship', async () => {
      const result = await friendService.sendRequest(user1.id, user2.id);

      expect(result.friendship.status).toBe('pending');
      expect(result.message).toBe('好友请求已发送');
      expect(result.friendship.id).toBeTruthy();
    });

    it('should create a notification for the recipient', async () => {
      await friendService.sendRequest(user1.id, user2.id);

      const notifications = await db.all('SELECT * FROM notifications WHERE user_id = ?', [user2.id]);
      expect(notifications.length).toBe(1);
      expect(notifications[0].type).toBe('friend_request');
    });

    it('should prevent self-add', async () => {
      await expect(friendService.sendRequest(user1.id, user1.id)).rejects.toThrow('不能添加自己为好友');
    });

    it('should prevent duplicate request', async () => {
      await friendService.sendRequest(user1.id, user2.id);

      await expect(friendService.sendRequest(user1.id, user2.id)).rejects.toThrow('已发送好友请求，等待对方确认');
    });

    it('should prevent adding non-existent user', async () => {
      await expect(friendService.sendRequest(user1.id, 'nonexistent-id')).rejects.toThrow('用户不存在');
    });

    it('should prevent adding already accepted friend', async () => {
      await friendService.sendRequest(user1.id, user2.id);
      await friendService.acceptRequest(user2.id, user1.id);

      await expect(friendService.sendRequest(user1.id, user2.id)).rejects.toThrow('已经是好友了');
    });
  });

  // ===== acceptRequest =====
  describe('acceptRequest', () => {
    it('should accept a pending request', async () => {
      await friendService.sendRequest(user1.id, user2.id);

      const result = await friendService.acceptRequest(user2.id, user1.id);

      expect(result.success).toBe(true);
      expect(result.message).toBe('已添加好友');

      // Verify status in DB
      const friendship = await db.get('SELECT * FROM friendships WHERE user_id = ? AND friend_id = ?', [user1.id, user2.id]);
      expect(friendship.status).toBe('accepted');
    });

    it('should create a notification for the sender', async () => {
      await friendService.sendRequest(user1.id, user2.id);
      await friendService.acceptRequest(user2.id, user1.id);

      const notifications = await db.all('SELECT * FROM notifications WHERE user_id = ? AND type = ?', [user1.id, 'friend_accepted']);
      expect(notifications.length).toBe(1);
    });

    it('should throw if request does not exist', async () => {
      await expect(friendService.acceptRequest(user2.id, user1.id)).rejects.toThrow('好友请求不存在或已处理');
    });
  });

  // ===== rejectRequest =====
  describe('rejectRequest', () => {
    it('should reject a pending request', async () => {
      await friendService.sendRequest(user1.id, user2.id);

      const result = await friendService.rejectRequest(user2.id, user1.id);

      expect(result.success).toBe(true);
      expect(result.message).toBe('已拒绝好友请求');

      // Verify status in DB
      const friendship = await db.get('SELECT * FROM friendships WHERE user_id = ? AND friend_id = ?', [user1.id, user2.id]);
      expect(friendship.status).toBe('rejected');
    });

    it('should throw if request does not exist', async () => {
      await expect(friendService.rejectRequest(user2.id, user1.id)).rejects.toThrow('好友请求不存在或已处理');
    });
  });

  // ===== deleteFriend =====
  describe('deleteFriend', () => {
    it('should remove a friendship', async () => {
      await friendService.sendRequest(user1.id, user2.id);
      await friendService.acceptRequest(user2.id, user1.id);

      const result = await friendService.deleteFriend(user1.id, user2.id);

      expect(result.success).toBe(true);
      expect(result.message).toBe('已删除好友');

      // Verify friendship removed
      const friendships = await db.all('SELECT * FROM friendships WHERE user_id = ? AND friend_id = ?', [user1.id, user2.id]);
      expect(friendships.length).toBe(0);
    });

    it('should throw if not friends', async () => {
      await expect(friendService.deleteFriend(user1.id, user2.id)).rejects.toThrow('不是好友关系');
    });
  });

  // ===== blockUser =====
  describe('blockUser', () => {
    it('should block a user', async () => {
      const result = await friendService.blockUser(user1.id, user2.id);

      expect(result.success).toBe(true);
      expect(result.message).toBe('已拉黑该用户');

      // Verify in DB
      const friendship = await db.get('SELECT * FROM friendships WHERE user_id = ? AND friend_id = ?', [user1.id, user2.id]);
      expect(friendship.status).toBe('blocked');
    });

    it('should prevent self-blocking', async () => {
      await expect(friendService.blockUser(user1.id, user1.id)).rejects.toThrow('不能拉黑自己');
    });

    it('should prevent blocking non-existent user', async () => {
      await expect(friendService.blockUser(user1.id, 'nonexistent-id')).rejects.toThrow('用户不存在');
    });
  });

  // ===== unblockUser =====
  describe('unblockUser', () => {
    it('should unblock a blocked user', async () => {
      await friendService.blockUser(user1.id, user2.id);

      const result = await friendService.unblockUser(user1.id, user2.id);

      expect(result.success).toBe(true);
      expect(result.message).toBe('已取消拉黑');
    });

    it('should throw if user is not blocked', async () => {
      await expect(friendService.unblockUser(user1.id, user2.id)).rejects.toThrow('未拉黑该用户');
    });
  });

  // ===== getFriends =====
  describe('getFriends', () => {
    it('should return friend list', async () => {
      await friendService.sendRequest(user1.id, user2.id);
      await friendService.acceptRequest(user2.id, user1.id);

      const friends = await friendService.getFriends(user1.id);

      expect(friends.length).toBe(1);
      expect(friends[0].username).toBe('bob');
      expect(friends[0].nickname).toBe('Bob');
      expect(friends[0].realm_name).toBeTruthy();
    });

    it('should return empty list when no friends', async () => {
      const friends = await friendService.getFriends(user1.id);
      expect(friends.length).toBe(0);
    });

    it('should include realm_name in results', async () => {
      await friendService.sendRequest(user1.id, user2.id);
      await friendService.acceptRequest(user2.id, user1.id);

      const friends = await friendService.getFriends(user1.id);
      expect(friends[0]).toHaveProperty('realm_name');
    });
  });

  // ===== getPendingRequests =====
  describe('getPendingRequests', () => {
    it('should return incoming friend requests', async () => {
      await friendService.sendRequest(user1.id, user2.id);

      const requests = await friendService.getPendingRequests(user2.id);

      expect(requests.length).toBe(1);
      expect(requests[0].username).toBe('alice');
      expect(requests[0].nickname).toBe('Alice');
    });

    it('should return empty list when no pending requests', async () => {
      const requests = await friendService.getPendingRequests(user1.id);
      expect(requests.length).toBe(0);
    });
  });

  // ===== checkFriendship =====
  describe('checkFriendship', () => {
    it('should return no friendship when none exists', async () => {
      const result = await friendService.checkFriendship(user1.id, user2.id);

      expect(result.isFriend).toBe(false);
      expect(result.status).toBeNull();
    });

    it('should return pending status', async () => {
      await friendService.sendRequest(user1.id, user2.id);

      const result = await friendService.checkFriendship(user1.id, user2.id);

      expect(result.isFriend).toBe(false);
      expect(result.status).toBe('pending');
    });

    it('should return accepted status', async () => {
      await friendService.sendRequest(user1.id, user2.id);
      await friendService.acceptRequest(user2.id, user1.id);

      const result = await friendService.checkFriendship(user1.id, user2.id);

      expect(result.isFriend).toBe(true);
      expect(result.status).toBe('accepted');
    });
  });

  // ===== sendRequestByUsername =====
  describe('sendRequestByUsername', () => {
    it('should send request by username', async () => {
      const result = await friendService.sendRequestByUsername(user1.id, 'bob');

      expect(result.friendship.status).toBe('pending');
      expect(result.message).toBe('好友请求已发送');
    });

    it('should throw for non-existent username', async () => {
      await expect(friendService.sendRequestByUsername(user1.id, 'nobody')).rejects.toThrow('用户不存在');
    });
  });

  // ===== getBlockedList =====
  describe('getBlockedList', () => {
    it('should return blocked users', async () => {
      await friendService.blockUser(user1.id, user2.id);

      const blocked = await friendService.getBlockedList(user1.id);

      expect(blocked.length).toBe(1);
      expect(blocked[0].username).toBe('bob');
    });

    it('should return empty list when no blocked users', async () => {
      const blocked = await friendService.getBlockedList(user1.id);
      expect(blocked.length).toBe(0);
    });
  });

  // ===== getFriendCount =====
  describe('getFriendCount', () => {
    it('should return 0 when no friends', async () => {
      expect(await friendService.getFriendCount(user1.id)).toBe(0);
    });

    it('should return correct count after adding friends', async () => {
      await friendService.sendRequest(user1.id, user2.id);
      await friendService.acceptRequest(user2.id, user1.id);

      expect(await friendService.getFriendCount(user1.id)).toBe(1);
    });
  });
});