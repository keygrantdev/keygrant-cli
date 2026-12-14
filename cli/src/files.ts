import { lstat, open } from 'node:fs/promises'

/**
 * Saves `text` at `path`: a license file is a license, so owner-only, and never
 * over a file already there unless told (without `overwrite` it rejects, with
 * the error code `EEXIST`, whatever is there, a dangling link included). The
 * link is looked for first: on Windows an exclusive open goes through a
 * dangling link and writes the file where it points. The mode is for a file
 * made here: one replaced keeps its own, so it is set again BEFORE the new text
 * is written (Windows has no such bits, and a file system with none says so by
 * failing: it is left as it is).
 */
export async function saveFile(path: string, text: string, overwrite: boolean): Promise<void> {
  if (!overwrite && (await entryThere(path))) throw Object.assign(new Error(`EEXIST: file already exists, open '${path}'`), { code: 'EEXIST', path })
  const handle = await open(path, overwrite ? 'w' : 'wx', 0o600)
  try {
    if (overwrite) await handle.chmod(0o600).catch(() => {})
    await handle.writeFile(text, 'utf8')
  } finally {
    await handle.close()
  }
}

/** Whether anything is at `path` itself, a link that points nowhere included. */
async function entryThere(path: string): Promise<boolean> {
  try {
    await lstat(path)
    return true
  } catch (e) {
    if ((e as { code?: unknown }).code === 'ENOENT') return false
    throw e
  }
}

/**
 * A stream's bytes, whole: raw, never decoded here, since a license file is
 * judged by its bytes (valid UTF-8 or not a license file). Standard input is
 * read through this.
 */
export async function readAll(stream: AsyncIterable<Uint8Array | string>): Promise<Uint8Array> {
  const chunks: Buffer[] = []
  for await (const chunk of stream) chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : Buffer.from(chunk))
  return Buffer.concat(chunks)
}
