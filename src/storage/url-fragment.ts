/**
 * Text carried in a URL fragment as `#<kind>=<encoding>.<data>`. The kind keeps payload
 * types apart; each caller validates its own schema. Every encoding is base64url over
 * zlib-wrapped deflate, whose checksum catches damaged links. The encoding number names what the
 * text is, which the caller decides: encoding 1 is a session file's JSON, and encoding 2 is the
 * compact session format. Links of every encoding ever made keep opening.
 */
const DEFAULT_ENCODING = "1";

export type FragmentLimits = { readonly encodedLength: number; readonly decodedBytes: number };

class SizeError extends Error {}

export function fragmentValue(hash: string, kind: string): string | undefined {
  const prefix = `#${kind}=`;
  return hash.startsWith(prefix) ? hash.slice(prefix.length) : undefined;
}

function requireCompression() {
  if (typeof CompressionStream === "undefined" || typeof DecompressionStream === "undefined") {
    throw new Error("This browser cannot read or create compressed links. Use a session file or update the browser.");
  }
}

/** Stops reading as soon as output passes the limit, without buffering the rest. */
async function transform(
  bytes: Uint8Array<ArrayBuffer>,
  stream: CompressionStream | DecompressionStream,
  limit: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > limit) {
      await reader.cancel().catch(() => undefined);
      throw new SizeError("The link expands beyond the supported size.");
    }
    chunks.push(value);
  }
  const output = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output;
}

export async function packFragment(kind: string, text: string, encoding: string = DEFAULT_ENCODING): Promise<string> {
  requireCompression();
  const compressed = await transform(new TextEncoder().encode(text), new CompressionStream("deflate"), Infinity);
  let binary = "";
  for (const byte of compressed) binary += String.fromCharCode(byte);
  const data = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `#${kind}=${encoding}.${data}`;
}

/**
 * `value` is the part after `#<kind>=`. It is untrusted input. Only the `accepted` encodings are read, and the
 * one that was used comes back with the text, so the caller reads the text the way that encoding says.
 */
export async function unpackFragment(
  value: string, limits: FragmentLimits, accepted: readonly string[] = [DEFAULT_ENCODING],
): Promise<{ readonly encoding: string; readonly text: string }> {
  if (value.length > limits.encodedLength) throw new Error("The link is longer than Rhapsode accepts.");
  const separator = value.indexOf(".");
  const damaged = "The link is damaged or incomplete. Ask for a new link or a session file.";
  if (separator === -1) throw new Error(damaged);
  const encoding = value.slice(0, separator);
  if (!accepted.includes(encoding)) {
    throw new Error("This link encoding is unsupported. Open it with a compatible Rhapsode version.");
  }
  const data = value.slice(separator + 1);
  // A character no link is made with is said apart from other damage. What put it there cannot be known from here,
  // and it is never stripped out: a link that was changed once may have been changed in ways that do not show.
  if (/[^A-Za-z0-9_-]/.test(data)) {
    throw new Error("This link contains a character that Rhapsode does not use in session links. " +
      "It may have been altered by autocorrect or during copying. Ask for a fresh link or a session file.");
  }
  if (!data || data.length % 4 === 1) throw new Error(damaged);
  requireCompression();
  try {
    const binary = atob(data.replace(/-/g, "+").replace(/_/g, "/"));
    const compressed = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const bytes = await transform(compressed, new DecompressionStream("deflate"), limits.decodedBytes);
    return { encoding, text: new TextDecoder("utf-8", { fatal: true }).decode(bytes) };
  } catch (error) {
    if (error instanceof SizeError) throw error;
    throw new Error(damaged);
  }
}
