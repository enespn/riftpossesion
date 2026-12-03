'use strict';

const DURATIONS = [30, 60, 0];

// Queue key: `${chaining}_${locking}_${duration}`; only identical rule sets are matched.
function getMatchmakingKey(settings = {}) {
  const chaining = Boolean(settings.chainingEnabled);
  const locking = settings.championLocking !== undefined ? Boolean(settings.championLocking) : true;
  const parsedDuration = parseInt(settings.roundDuration, 10);
  const duration = DURATIONS.includes(parsedDuration) ? parsedDuration : 30;
  return `${chaining ? 1 : 0}_${locking ? 1 : 0}_${duration}`;
}

class Matchmaker {
  constructor() {
    this.queues = new Map(); // key -> [{ socket, settings }]
    this.keyOf = new Map(); // socket.id -> key
  }

  remove(socketId) {
    const key = this.keyOf.get(socketId);
    if (key === undefined) return;
    this.keyOf.delete(socketId);
    const queue = this.queues.get(key);
    if (!queue) return;
    const filtered = queue.filter((entry) => entry.socket.id !== socketId);
    if (filtered.length > 0) this.queues.set(key, filtered);
    else this.queues.delete(key);
  }

  // Returns the waiting opponent entry (and removes it from the queue), or null after enqueueing `entry`.
  matchOrEnqueue(entry) {
    this.remove(entry.socket.id);
    const key = getMatchmakingKey(entry.settings);
    // Drop sockets that disconnected while waiting.
    const queue = (this.queues.get(key) || []).filter((item) => item.socket.connected);

    if (queue.length > 0) {
      const opponent = queue.shift();
      if (queue.length > 0) this.queues.set(key, queue);
      else this.queues.delete(key);
      this.keyOf.delete(opponent.socket.id);
      return opponent;
    }

    queue.push(entry);
    this.queues.set(key, queue);
    this.keyOf.set(entry.socket.id, key);
    return null;
  }
}

module.exports = { Matchmaker, getMatchmakingKey };
