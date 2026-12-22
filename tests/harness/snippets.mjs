/**
 * Finds the console snippets in a PO session script and checks them against the snippet rules
 * (DoD 9). By convention a PO console snippet is either a fenced ```js block or an inline code
 * span that starts with a space (the rule's leading space marks it as something to paste).
 */

/** Fenced code languages treated as Foundry console snippets. */
const CONSOLE_LANGUAGES = new Set(["js", "javascript"]);

/** Fenced code languages treated as shell commands for Windows PowerShell 5. */
const SHELL_LANGUAGES = new Set(["powershell", "ps", "ps1", "pwsh", "bat", "cmd"]);

/**
 * Extracts snippets from markdown.
 * @param {string} markdown
 * @returns {{kind: "console"|"shell", code: string, line: number, source: "fenced"|"inline"}[]}
 */
export function extractSnippets(markdown) {
  const snippets = [];
  const lines = markdown.split("\n");
  let fence = null;
  lines.forEach((line, index) => {
    const opener = line.match(/^\s*```(\w*)\s*$/);
    if (fence) {
      if (/^\s*```\s*$/.test(line)) {
        if (fence.kind)
          snippets.push({
            kind: fence.kind,
            code: fence.body.join("\n"),
            line: fence.line,
            source: "fenced"
          });
        fence = null;
      } else fence.body.push(line);
      return;
    }
    if (opener) {
      const language = opener[1].toLowerCase();
      const kind = CONSOLE_LANGUAGES.has(language)
        ? "console"
        : SHELL_LANGUAGES.has(language)
          ? "shell"
          : null;
      fence = { kind, body: [], line: index + 2 };
      return;
    }
    for (const span of inlineCodeSpans(line)) {
      if (span.startsWith(" ") && span.trim().length > 0) {
        snippets.push({ kind: "console", code: span, line: index + 1, source: "inline" });
      }
    }
  });
  return snippets;
}

/**
 * Inline code spans on one line, paired left to right as CommonMark does: a run of N backticks
 * opens a span that the next run of exactly N backticks closes.
 */
export function inlineCodeSpans(line) {
  const spans = [];
  let position = 0;
  while (position < line.length) {
    const open = line.indexOf("`", position);
    if (open < 0) break;
    let width = 0;
    while (line[open + width] === "`") width++;
    const fence = "`".repeat(width);
    let search = open + width;
    let close = line.indexOf(fence, search);
    while (close >= 0 && line[close + width] === "`") {
      search = close + width + 1;
      close = line.indexOf(fence, search);
    }
    if (close < 0) break;
    spans.push(line.slice(open + width, close));
    position = close + width;
  }
  return spans;
}

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

/**
 * Checks one snippet against the snippet rules. Returns a list of rule violations (strings).
 * Running the snippet (the "standalone" rule) is done separately, in a fresh fake world.
 */
export function snippetRuleViolations(snippet) {
  const problems = [];
  if (snippet.kind === "console") {
    if (!snippet.code.startsWith(" "))
      problems.push(
        "doesn't start with a space (the PO's console drops the first pasted character)"
      );
    try {
      new AsyncFunction(snippet.code);
    } catch (error) {
      problems.push(`doesn't parse: ${error.message}`);
      return problems;
    }
    try {
      new Function(snippet.code);
    } catch (error) {
      if (/await/.test(error.message))
        problems.push("uses top-level await (the PO's console rejects it; use .then)");
      else if (!/return/.test(error.message))
        problems.push(`doesn't parse as a plain script: ${error.message}`);
    }
    if (/\bsf(Char|Npc|Class|Entries)\b/.test(snippet.code))
      problems.push("uses a saved shortcut (sfChar/sfNpc/…) instead of re-finding its documents");
  } else {
    if (/--jq\s+["']/.test(snippet.code))
      problems.push(
        "uses a quoted --jq (PowerShell 5 strips inner quotes; pipe to ConvertFrom-Json)"
      );
    if (/\\Desktop\\|\/Desktop\//i.test(snippet.code))
      problems.push(
        "uses a Desktop path (OneDrive-redirected; use %USERPROFILE% or $env:USERPROFILE)"
      );
  }
  return problems;
}
