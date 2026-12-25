// A whole board in a link. The part after # never leaves the browser, so sharing a board
// needs no server: whoever opens the link holds the only copy of it.
import type { BoardState } from './types';
import { readBoard } from './storage';

const toUrl = (bytes: Uint8Array) => {
  let text = '';
  for (const b of bytes) text += String.fromCharCode(b);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromUrl = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function through(bytes: Uint8Array, stream: { readable: ReadableStream; writable: WritableStream }): Promise<Uint8Array> {
  const writer = stream.writable.getWriter();
  void writer.write(bytes).catch(() => {});
  void writer.close().catch(() => {});
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}

/** "#z=…" compressed, or "#b=…" in a browser that cannot compress. */
export async function toHash(state: BoardState): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify({ tasks: state.tasks, limit: state.limit, version: 1 }));
  if (typeof CompressionStream === 'undefined') return `#b=${toUrl(bytes)}`;
  return `#z=${toUrl(await through(bytes, new CompressionStream('deflate-raw')))}`;
}

/** The board in a link, or null when there is none or it is damaged. */
export async function fromHash(hash: string): Promise<BoardState | null> {
  const m = hash.match(/^#([zb])=([\w-]+)$/);
  if (!m) return null;
  try {
    let bytes: Uint8Array = fromUrl(m[2]!);
    if (m[1] === 'z') bytes = await through(bytes, new DecompressionStream('deflate-raw'));
    const board = readBoard(JSON.parse(new TextDecoder().decode(bytes)));
    return board.tasks.length ? board : null;
  } catch {
    return null;
  }
}
