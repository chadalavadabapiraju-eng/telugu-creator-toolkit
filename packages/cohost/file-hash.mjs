// SHA-256 of a file read in 8 MB chunks, synchronously (1 Nov 2026). The old pattern
// createHash("sha256").update(readFileSync(f)) loads the whole file into memory, and Node refuses files over 2 GiB
// (ERR_FS_FILE_TOO_LARGE) - a full-HD episode from a high-quality master is ~2.8 GB. Same digest, any size.
import { openSync, readSync, closeSync } from "node:fs";
import { createHash } from "node:crypto";

export function sha256FileSync(file) {
  const h = createHash("sha256"), buf = Buffer.allocUnsafe(8 * 1024 * 1024), fd = openSync(file, "r");
  try {
    for (let n; (n = readSync(fd, buf, 0, buf.length, null)) > 0;) h.update(buf.subarray(0, n));
  } finally { closeSync(fd); }
  return h.digest("hex");
}
