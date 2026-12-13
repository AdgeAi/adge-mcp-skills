import { fileURLToPath } from 'node:url';

/** The repository root: `pack.json`, `tools.json` and `skills/` sit here. */
export const PACK_DIR = fileURLToPath(new URL('..', import.meta.url));
