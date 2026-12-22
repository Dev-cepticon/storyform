#!/usr/bin/env node
/**
 * PO-session readiness check for markdown session scripts (DoD 9).
 * Usage: node tests/harness/check-script.mjs <script.md> [more.md …]
 *
 * For each file: finds every console snippet (fenced ```js, or inline code starting with a
 * space) and shell block, checks the snippet rules, and runs each console snippet on its own
 * in a FRESH fake world seeded with the SF-QA fixtures (so a snippet that relies on an earlier
 * paste fails). Exit code 1 if anything fails.
 *
 * A pass means "no rule violations and no runtime error against the fake". It does not mean the
 * snippet does the right thing in Foundry; that is the PO's first live run.
 */
import { readFileSync } from "node:fs";
import { createFakeEnvironment, runWithFakeGlobals } from "./fake-foundry.mjs";
import { extractSnippets, snippetRuleViolations } from "./snippets.mjs";

const FIXTURE_URL = new URL("../fixtures/s0-fixture.js", import.meta.url);

/** A fresh fake world with the SF-QA fixtures created by the real fixture macro. */
export async function seededEnvironment(options) {
  const env = createFakeEnvironment(options);
  const { error } = await runWithFakeGlobals(env, readFileSync(FIXTURE_URL, "utf8"));
  if (error) throw new Error(`harness: the fixture macro failed while seeding: ${error.message}`);
  return env;
}

/**
 * Checks one markdown file. Returns one result per snippet.
 * @returns {Promise<{line: number, kind: string, code: string, problems: string[]}[]>}
 */
export async function checkScript(path) {
  const results = [];
  for (const snippet of extractSnippets(readFileSync(path, "utf8"))) {
    const problems = snippetRuleViolations(snippet);
    if (
      snippet.kind === "console" &&
      !problems.some((problem) => problem.startsWith("doesn't parse"))
    ) {
      const env = await seededEnvironment();
      const { error } = await runWithFakeGlobals(env, snippet.code);
      if (error)
        problems.push(`fails against the fake world: ${error.constructor.name}: ${error.message}`);
    }
    results.push({ line: snippet.line, kind: snippet.kind, code: snippet.code, problems });
  }
  return results;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())) {
  let failed = 0;
  for (const file of process.argv.slice(2)) {
    const results = await checkScript(file);
    for (const result of results) {
      const status = result.problems.length ? "FAIL" : "ok  ";
      const preview = result.code.trim().split("\n")[0].slice(0, 70);
      console.log(`${status} ${file}:${result.line} [${result.kind}] ${preview}`);
      for (const problem of result.problems) console.log(`       - ${problem}`);
      if (result.problems.length) failed++;
    }
    console.log(
      `${file}: ${results.length} snippet(s), ${results.filter((r) => r.problems.length).length} failing`
    );
  }
  process.exitCode = failed ? 1 : 0;
}
