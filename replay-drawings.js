/**
 * Minimal drawing layer model. Coordinates are chart logical time and price,
 * so drawings can be stored independently of screen pixels.
 */
export class DrawingStore {
  constructor(storageKey = "historical-chart-drawings") {
    this.storageKey = storageKey;
    this.items = this.load();
    this.pending = null;
  }
  load() {
    try { return JSON.parse(localStorage.getItem(this.storageKey) || "[]"); }
    catch { return []; }
  }
  save() { localStorage.setItem(this.storageKey, JSON.stringify(this.items)); }
  add(type, points, style = {}) {
    const item = { id: crypto.randomUUID(), type, points, style: { color: "#e5b84b", width: 2, ...style } };
    this.items.push(item); this.save(); return item;
  }
  remove(id) { this.items = this.items.filter(item => item.id !== id); this.save(); }
  clear() { this.items = []; this.save(); }
}
