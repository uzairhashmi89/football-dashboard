import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

/** Documented example response for a `req` (extracted from the Postman collection). */
export function fixture(req: string): unknown {
  return JSON.parse(fs.readFileSync(path.join(dir, `${req}.json`), 'utf8'));
}
