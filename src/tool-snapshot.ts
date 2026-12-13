import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { z } from 'zod';

import { PACK_DIR } from './pack-dir.js';

const TOOL_SNAPSHOT_FILE = 'tools.json';

/**
 * One tool as the Nexus MCP server registers it. Hints are optional here so a missing one is
 * reported by `validateToolMetadata` with the tool's name, not as a schema error.
 */
const listedToolSchema = z.strictObject({
  name: z.string().min(1),
  title: z.string(),
  description: z.string(),
  annotations: z
    .strictObject({
      readOnlyHint: z.boolean().optional(),
      destructiveHint: z.boolean().optional(),
      idempotentHint: z.boolean().optional(),
      openWorldHint: z.boolean().optional(),
    })
    .optional(),
  /** The JSON Schema `tools/list` advertises for the tool's arguments. */
  inputSchema: z.looseObject({ type: z.literal('object') }),
});
export type ListedTool = z.infer<typeof listedToolSchema>;

/** `tools.json`: written by the nexus repository, never edited by hand here. */
export const toolSnapshotSchema = z.strictObject({
  source: z.strictObject({
    repository: z.string().min(1),
    commit: z.string().regex(/^[0-9a-f]{7,40}$/),
  }),
  tools: z.array(listedToolSchema).min(1),
});
export type ToolSnapshot = z.infer<typeof toolSnapshotSchema>;

export function loadToolSnapshot(packDir: string = PACK_DIR): ToolSnapshot {
  return toolSnapshotSchema.parse(JSON.parse(readFileSync(join(packDir, TOOL_SNAPSHOT_FILE), 'utf8')));
}
