// Regroupe le son du micro en paquets de 2048 échantillons (43 ms à 48 kHz).
registerProcessor('micro', class extends AudioWorkletProcessor {
  constructor() { super(); this.t = new Float32Array(2048); this.n = 0; }
  process([e]) {
    const c = e[0]; if (!c) return true;
    for (const v of c) { this.t[this.n++] = v; if (this.n === this.t.length) { this.port.postMessage(this.t, [this.t.buffer]); this.t = new Float32Array(2048); this.n = 0; } }
    return true;
  }
});
