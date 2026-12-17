export const sessionSeconds = 24 * 60 * 60;

export class DemoSessions {
  #entries = new Map();
  constructor(now = Date.now) {
    this.now = now;
  }

  set(token, uid) {
    this.#entries.set(token, {
      uid,
      expires: this.now() + sessionSeconds * 1000,
    });
  }
  get(token) {
    const session = this.#entries.get(token);
    if (!session) return;
    if (this.now() >= session.expires) {
      this.delete(token);
      return;
    }
    return session.uid;
  }
  delete(token) {
    this.#entries.delete(token);
  }
  prune() {
    const now = this.now();
    for (const [token, session] of this.#entries)
      if (now >= session.expires) this.delete(token);
  }
}
