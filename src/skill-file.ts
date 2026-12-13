const FRONTMATTER_FENCE = '---';
const FRONTMATTER_LINE = /^([a-z][a-z0-9-]*):\s+(.+)$/;

const DOUBLE_QUOTED = /^"([^"\\]*)"$/;

/** Vendors read frontmatter as YAML, where `"text"` and `text` are the same string. */
function unquote(value: string): string {
  return DOUBLE_QUOTED.exec(value)?.[1] ?? value;
}

export interface ParsedSkillFile {
  frontmatter: Record<string, string>;
  body: string;
}

/**
 * Reads a `SKILL.md`. Frontmatter is one `key: value` per line and nothing else: the pack
 * needs two string fields, so a YAML parser would only add shapes the validation must reject.
 */
export function parseSkillFile(text: string): ParsedSkillFile {
  const lines = text.split('\n');
  if (lines[0] !== FRONTMATTER_FENCE) throw new Error('SKILL.md must start with a --- frontmatter fence');
  const closingIndex = lines.indexOf(FRONTMATTER_FENCE, 1);
  if (closingIndex === -1) throw new Error('SKILL.md frontmatter has no closing --- fence');

  const frontmatter: Record<string, string> = {};
  for (const line of lines.slice(1, closingIndex)) {
    const match = FRONTMATTER_LINE.exec(line);
    if (!match) throw new Error(`SKILL.md frontmatter line is not "key: value": ${line}`);
    const [, key, value] = match;
    if (key in frontmatter) throw new Error(`SKILL.md frontmatter repeats "${key}"`);
    frontmatter[key] = unquote(value.trim());
  }
  return { frontmatter, body: lines.slice(closingIndex + 1).join('\n') };
}
