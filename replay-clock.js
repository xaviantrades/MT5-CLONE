/**
 * Plays indexed historical records at a configurable multiple of market time.
 * Speed 10 means one historical second passes per 100ms of wall-clock time.
 */
export class ReplayClock {
  constructor(onRecord, onState = () => {}) {
    this.onRecord = onRecord;
    this.onState = onState;
    this.rows = [];
    this.index = 0;
    this.speed = 1;
    this.running = false;
    this.timer = null;
    this.lastWallTime = 0;
    this.marketCursor = 0;
  }

  load(rows) {
    this.pause();
    this.rows = rows;
    this.index = 0;
    this.marketCursor = rows[0]?.timestamp || 0;
    this.onState(this.state());
  }

  setSpeed(speed) {
    this.speed = Math.max(0.1, Math.min(1000, Number(speed) || 1));
    this.onState(this.state());
  }

  seek(timestamp) {
    this.pause();
    let low = 0, high = this.rows.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (this.rows[mid].timestamp < timestamp) low = mid + 1;
      else high = mid;
    }
    this.index = low;
    this.marketCursor = timestamp;
    this.onState(this.state());
  }

  play() {
    if (this.running || this.index >= this.rows.length) return;
    this.running = true;
    this.lastWallTime = performance.now();
    this.marketCursor = this.rows[this.index].timestamp;
    this.timer = setInterval(() => this.step(), 16);
    this.onState(this.state());
  }

  pause() {
    this.running = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.onState(this.state());
  }

  step() {
    if (!this.running) return;
    const now = performance.now();
    const elapsed = now - this.lastWallTime;
    this.lastWallTime = now;
    this.marketCursor += elapsed * this.speed;
    let processed = 0;
    while (this.index < this.rows.length &&
      this.rows[this.index].timestamp <= this.marketCursor && processed < 5000) {
      this.onRecord(this.rows[this.index], this.index);
      this.index++;
      processed++;
    }
    if (this.index >= this.rows.length) this.pause();
    this.onState(this.state());
  }

  state() {
    return {
      running: this.running, speed: this.speed, index: this.index,
      total: this.rows.length, timestamp: this.marketCursor,
      progress: this.rows.length ? this.index / this.rows.length : 0
    };
  }
}
