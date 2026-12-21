// Creates the GitHub milestones, labels and issues described in a sprint ISSUES.md file.
// Dry run by default: prints every gh command and changes nothing. Add --apply to create things.
//
// Usage (PowerShell or any shell, from the repo root, with the GitHub CLI signed in: `gh auth login`):
//   node tools/create-github-issues.mjs --file <path-to-ISSUES.md>            # dry run
//   node tools/create-github-issues.mjs --file <path-to-ISSUES.md> --apply    # create
// Options: --repo owner/name (default: the **Repo:** line in the file) · --milestone "<title>"
//          (default: the **Milestone for all:** line) · --no-assign (don't assign issues to you)
//
// Safe to run twice: labels, milestones and issues whose title already exists are skipped.
// ISSUES.md lives in the private planning folder, so it is passed in rather than read from the repo.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

/** The project's milestones (ROADMAP phases). Created if missing, in this order. */
const MILESTONES = [
  "M0 Foundations",
  "M1 Playable Core",
  "M2 Content Complete",
  "M3 Polish & Beta",
  "M4 1.0 Release"
];

/** GitHub rejects label descriptions longer than this. */
const LABEL_DESCRIPTION_MAX = 100;

const { values: options } = parseArgs({
  options: {
    file: { type: "string" },
    repo: { type: "string" },
    milestone: { type: "string" },
    apply: { type: "boolean", default: false },
    "dry-run": { type: "boolean", default: false },
    "no-assign": { type: "boolean", default: false }
  }
});

if (!options.file) {
  console.error("Missing --file <path-to-ISSUES.md>. Nothing was changed.");
  process.exit(1);
}
const isDryRun = !options.apply || options["dry-run"];
const markdown = readFileSync(options.file, "utf8").replace(/\r\n/g, "\n");

/** Returns the first backticked value on the line that starts with `**<label>:**`. */
function headerValue(label) {
  const match = markdown.match(new RegExp(`\\*\\*${label}:\\*\\*\\s*\`([^\`]+)\``));
  return match?.[1];
}

/**
 * Parses the "Labels to create first" table. A row may list several labels separated by " / "
 * that share one colour and description.
 * @returns {{name: string, color: string, description: string}[]}
 */
function parseLabels() {
  const section = markdown.split(/^## /m).find((part) => part.startsWith("Labels"));
  if (!section) return [];
  const labels = [];
  for (const row of section.split("\n").filter((line) => line.startsWith("| `"))) {
    const [namesCell, colorCell, descriptionCell = ""] = row
      .split("|")
      .slice(1)
      .map((cell) => cell.trim());
    const color = colorCell.replace(/[`#]/g, "");
    const description = descriptionCell.slice(0, LABEL_DESCRIPTION_MAX);
    for (const [, name] of namesCell.matchAll(/`([^`]+)`/g))
      labels.push({ name, color, description });
  }
  return labels;
}

/**
 * Parses each "### <title>" section: its **Labels:** line and the body inside its ```markdown fence.
 * @returns {{title: string, labels: string[], body: string}[]}
 */
function parseIssues() {
  const issues = [];
  for (const section of markdown.split(/^### /m).slice(1)) {
    const lines = section.split("\n");
    const title = lines[0].trim();
    const labelsLine = lines.find((line) => line.startsWith("**Labels:**")) ?? "";
    const labels = [...labelsLine.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
    const fenceStart = lines.findIndex((line) => line.trim() === "```markdown");
    const fenceEnd = lines.findIndex((line, index) => index > fenceStart && line.trim() === "```");
    if (fenceStart === -1 || fenceEnd === -1) {
      console.warn(`Skipping "${title}": no \`\`\`markdown body found.`);
      continue;
    }
    issues.push({
      title,
      labels,
      body:
        lines
          .slice(fenceStart + 1, fenceEnd)
          .join("\n")
          .trim() + "\n"
    });
  }
  return issues;
}

/** Shows a command the way a person would type it. */
function formatCommand(args) {
  return [
    "gh",
    ...args.map((arg) => (/[\s"&|<>]/.test(arg) ? `"${arg.replace(/"/g, '\\"')}"` : arg))
  ].join(" ");
}

/** Runs a gh command that only reads from GitHub. Runs in dry-run mode too. */
function ghRead(args) {
  return execFileSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
}

/** Runs a gh command that changes GitHub, or just prints it in dry-run mode. */
function ghWrite(args, stdinText) {
  console.log(`${isDryRun ? "[dry-run] " : ""}${formatCommand(args)}`);
  if (isDryRun) return;
  execFileSync("gh", args, { input: stdinText, stdio: ["pipe", "inherit", "inherit"] });
}

const repo = options.repo ?? headerValue("Repo");
const milestoneForAll = options.milestone ?? headerValue("Milestone for all");
const labels = parseLabels();
const issues = parseIssues();
if (!repo || !milestoneForAll) {
  console.error(
    "Could not find the repo or milestone in the file; pass --repo and --milestone. Nothing was changed."
  );
  process.exit(1);
}
const unknownLabels = [...new Set(issues.flatMap((issue) => issue.labels))].filter(
  (name) => !labels.some((label) => label.name === name)
);
if (unknownLabels.length > 0) {
  console.error(
    `Issues use labels not defined in the labels table: ${unknownLabels.join(", ")}. Nothing was changed.`
  );
  process.exit(1);
}

console.log(`${isDryRun ? "DRY RUN (add --apply to create)" : "APPLYING"} · repo ${repo}`);
console.log(
  `${labels.length} labels · ${MILESTONES.length} milestones · ${issues.length} issues → milestone "${milestoneForAll}"\n`
);

let existingLabels = new Set();
let existingMilestones = new Set();
let existingIssueTitles = new Set();
try {
  existingLabels = new Set(
    JSON.parse(ghRead(["label", "list", "-R", repo, "--limit", "500", "--json", "name"])).map(
      (label) => label.name
    )
  );
  existingMilestones = new Set(
    JSON.parse(ghRead(["api", `repos/${repo}/milestones?state=all&per_page=100`])).map(
      (milestone) => milestone.title
    )
  );
  existingIssueTitles = new Set(
    JSON.parse(
      ghRead(["issue", "list", "-R", repo, "--state", "all", "--limit", "1000", "--json", "title"])
    ).map((issue) => issue.title)
  );
} catch {
  if (!isDryRun) {
    console.error("Could not read the repo with gh (run `gh auth login`?). Nothing was changed.");
    process.exit(1);
  }
  console.warn("Could not read the repo with gh; the dry run assumes nothing exists yet.\n");
}

for (const label of labels) {
  if (existingLabels.has(label.name)) console.log(`skip label "${label.name}" (exists)`);
  else
    ghWrite([
      "label",
      "create",
      label.name,
      "--color",
      label.color,
      "--description",
      label.description,
      "-R",
      repo
    ]);
}
for (const title of MILESTONES) {
  if (existingMilestones.has(title)) console.log(`skip milestone "${title}" (exists)`);
  else ghWrite(["api", "--method", "POST", `repos/${repo}/milestones`, "-f", `title=${title}`]);
}
for (const issue of issues) {
  if (existingIssueTitles.has(issue.title)) {
    console.log(`skip issue "${issue.title}" (exists)`);
    continue;
  }
  const args = [
    "issue",
    "create",
    "-R",
    repo,
    "--title",
    issue.title,
    "--body-file",
    "-",
    "--milestone",
    milestoneForAll
  ];
  if (issue.labels.length > 0) args.push("--label", issue.labels.join(","));
  if (!options["no-assign"]) args.push("--assignee", "@me");
  ghWrite(args, issue.body);
  if (isDryRun) console.log(`          body: ${issue.body.split("\n").length - 1} lines`);
}
console.log(`\nDone${isDryRun ? " (dry run, nothing changed)" : ""}.`);
