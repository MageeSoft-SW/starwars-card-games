// A small host-authoritative room over PeerJS, independent of any one game.
// The host owns the game; guests send requests and receive whatever the host sends them.
// Room codes are short (6 characters) and namespaced per game, e.g. "sabacc" + "K7Q2MX".

import Peer, { type DataConnection } from 'peerjs';

export interface RoomMember { peerId: string; name: string }

type Envelope<T> =
  | { kind: 'hello'; name: string }
  | { kind: 'members'; hostName: string; members: RoomMember[] }
  | { kind: 'refused'; reason: string }
  | { kind: 'ping' }
  | { kind: 'msg'; body: T };

// Closing a tab does not always close a WebRTC channel, so both sides ping and treat silence as leaving
const PING_MS = 3_000;
const SILENCE_MS = 12_000;

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I
const randomCode = () => Array.from({ length: 6 }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join('');
const peerIdFor = (game: string, code: string) => `swcg-${game}-${code.toUpperCase()}`;
export const normaliseCode = (code: string) => code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

const OPEN_TIMEOUT_MS = 12_000;

function openPeer(id?: string): Promise<Peer> {
  return new Promise((resolve, reject) => {
    const peer = id ? new Peer(id) : new Peer();
    const timer = setTimeout(() => { peer.destroy(); reject(new Error('Could not reach the connection server. Check your internet connection.')); }, OPEN_TIMEOUT_MS);
    peer.once('open', () => { clearTimeout(timer); resolve(peer); });
    peer.once('error', err => { clearTimeout(timer); peer.destroy(); reject(err); });
  });
}

export interface HostCallbacks<In> {
  onMembers: (members: RoomMember[]) => void;
  onMessage: (from: RoomMember, body: In) => void;
  onLeave: (member: RoomMember) => void;
}

export class HostRoom<In, Out> {
  private conns = new Map<string, { conn: DataConnection; name: string | null; lastSeen: number }>();
  private accepting = true;
  private heartbeat: ReturnType<typeof setInterval>;
  private onUnload = () => this.close();
  private peer: Peer;
  readonly code: string;
  readonly hostName: string;
  private maxGuests: number;
  private cb: HostCallbacks<In>;

  private constructor(peer: Peer, code: string, hostName: string, maxGuests: number, cb: HostCallbacks<In>) {
    this.peer = peer;
    this.code = code;
    this.hostName = hostName;
    this.maxGuests = maxGuests;
    this.cb = cb;
    peer.on('connection', conn => this.accept(conn));
    peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
    this.heartbeat = setInterval(() => {
      const now = Date.now();
      for (const [peerId, c] of [...this.conns]) {
        if (now - c.lastSeen > SILENCE_MS) { c.conn.close(); this.drop(peerId); }
        else if (c.conn.open) c.conn.send({ kind: 'ping' } satisfies Envelope<Out>);
      }
    }, PING_MS);
    window.addEventListener('pagehide', this.onUnload);
  }

  static async open<In, Out>(game: string, hostName: string, maxGuests: number, cb: HostCallbacks<In>): Promise<HostRoom<In, Out>> {
    for (let attempt = 0; attempt < 4; attempt++) {
      const code = randomCode();
      try {
        const peer = await openPeer(peerIdFor(game, code));
        return new HostRoom<In, Out>(peer, code, hostName, maxGuests, cb);
      } catch (err) {
        // Code already taken by another room: try a fresh one
        if ((err as { type?: string }).type !== 'unavailable-id') throw err;
      }
    }
    throw new Error('Could not create a room. Please try again.');
  }

  members(): RoomMember[] {
    return [...this.conns.entries()].filter(([, c]) => c.name !== null).map(([peerId, c]) => ({ peerId, name: c.name! }));
  }

  /** Stop letting new players in (e.g. once the game has started). */
  setAccepting(accepting: boolean) { this.accepting = accepting; }

  /** Refuse a guest that already joined (e.g. their name clashes) and drop them quietly. */
  kick(peerId: string, reason: string) {
    const entry = this.conns.get(peerId);
    if (!entry) return;
    this.conns.delete(peerId);
    if (entry.conn.open) entry.conn.send({ kind: 'refused', reason } satisfies Envelope<Out>);
    setTimeout(() => entry.conn.close(), 500);
    if (entry.name !== null) this.announce();
  }

  send(peerId: string, body: Out) { this.raw(peerId, { kind: 'msg', body }); }
  broadcast(body: Out) { for (const m of this.members()) this.send(m.peerId, body); }

  close() {
    clearInterval(this.heartbeat);
    window.removeEventListener('pagehide', this.onUnload);
    this.conns.forEach(c => c.conn.close());
    this.conns.clear();
    this.peer.destroy();
  }

  /** Forget a guest and tell the game, once. */
  private drop(peerId: string) {
    const entry = this.conns.get(peerId);
    if (!entry) return;
    this.conns.delete(peerId);
    if (entry.name !== null) {
      this.cb.onLeave({ peerId, name: entry.name });
      this.announce();
    }
  }

  private raw(peerId: string, env: Envelope<Out>) {
    const c = this.conns.get(peerId);
    if (c?.conn.open) c.conn.send(env);
  }

  private announce() {
    const members = this.members();
    for (const m of members) this.raw(m.peerId, { kind: 'members', hostName: this.hostName, members });
    this.cb.onMembers(members);
  }

  private accept(conn: DataConnection) {
    conn.on('open', () => {
      if (!this.accepting || this.members().length >= this.maxGuests) {
        conn.send({ kind: 'refused', reason: this.accepting ? 'The table is full.' : 'The game has already started.' } satisfies Envelope<Out>);
        setTimeout(() => conn.close(), 500);
        return;
      }
      this.conns.set(conn.peer, { conn, name: null, lastSeen: Date.now() });
    });
    conn.on('data', data => {
      const env = data as Envelope<In>;
      const entry = this.conns.get(conn.peer);
      if (!entry) return;
      entry.lastSeen = Date.now();
      if (env.kind === 'hello') {
        if (entry.name === null) {
          entry.name = String(env.name).slice(0, 24) || 'Guest';
          this.announce();
        }
        return;
      }
      if (env.kind === 'msg' && entry.name !== null) this.cb.onMessage({ peerId: conn.peer, name: entry.name }, env.body);
    });
    conn.on('close', () => this.drop(conn.peer));
    conn.on('error', () => this.drop(conn.peer));
  }
}

export interface GuestCallbacks<In> {
  onMembers: (hostName: string, members: RoomMember[]) => void;
  onMessage: (body: In) => void;
  /** The host closed the room, refused us, or the connection dropped */
  onClosed: (reason: string) => void;
}

export class GuestRoom<Out> {
  private closedByUs = false;
  private lastSeen = Date.now();
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private onUnload = () => this.close();
  private peer: Peer;
  private conn: DataConnection;
  readonly code: string;

  private constructor(peer: Peer, conn: DataConnection, code: string) {
    this.peer = peer;
    this.conn = conn;
    this.code = code;
  }

  get myPeerId() { return this.peer.id; }

  static async join<In, Out>(game: string, code: string, name: string, cb: GuestCallbacks<In>): Promise<GuestRoom<Out>> {
    const clean = normaliseCode(code);
    const peer = await openPeer();
    return new Promise((resolve, reject) => {
      const conn = peer.connect(peerIdFor(game, clean), { reliable: true });
      const timer = setTimeout(() => { peer.destroy(); reject(new Error(`No room found with code ${clean}.`)); }, OPEN_TIMEOUT_MS);
      peer.once('error', err => {
        clearTimeout(timer);
        peer.destroy();
        reject((err as { type?: string }).type === 'peer-unavailable' ? new Error(`No room found with code ${clean}.`) : err);
      });
      conn.on('open', () => {
        clearTimeout(timer);
        const room = new GuestRoom<Out>(peer, conn, clean);
        const lost = (reason: string) => {
          if (room.closedByUs) return;
          room.close();
          cb.onClosed(reason);
        };
        conn.on('data', data => {
          room.lastSeen = Date.now();
          const env = data as Envelope<In>;
          if (env.kind === 'members') cb.onMembers(env.hostName, env.members);
          else if (env.kind === 'refused') lost(env.reason);
          else if (env.kind === 'msg') cb.onMessage(env.body);
        });
        conn.on('close', () => lost('The host left the table.'));
        conn.on('error', () => lost('Lost the connection to the host.'));
        room.heartbeat = setInterval(() => {
          if (Date.now() - room.lastSeen > SILENCE_MS) lost('Lost the connection to the host.');
          else if (conn.open) conn.send({ kind: 'ping' } satisfies Envelope<Out>);
        }, PING_MS);
        window.addEventListener('pagehide', room.onUnload);
        conn.send({ kind: 'hello', name } satisfies Envelope<Out>);
        resolve(room);
      });
    });
  }

  send(body: Out) {
    if (this.conn.open) this.conn.send({ kind: 'msg', body } satisfies Envelope<Out>);
  }

  close() {
    this.closedByUs = true;
    if (this.heartbeat) clearInterval(this.heartbeat);
    window.removeEventListener('pagehide', this.onUnload);
    this.conn.close();
    this.peer.destroy();
  }
}
