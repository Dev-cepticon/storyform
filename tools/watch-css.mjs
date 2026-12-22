// Rebuilds storyform.css whenever a LESS source changes. Replaces the editor-only "Easy LESS" step.
// Usage: npm run watch   (stop with Ctrl+C)
import { spawn } from "node:child_process";
import { watch } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lessDir = path.join(repoRoot, "less");

/** Delay after the last change before rebuilding, so one save that touches several files builds once. */
const DEBOUNCE_MS = 150;

let pendingTimer = null;
let buildRunning = false;
let buildQueued = false;

/** Runs `npm run build:css` and logs the result. Queues one more build if a change arrives mid-build. */
function runBuild() {
  if (buildRunning) {
    buildQueued = true;
    return;
  }
  buildRunning = true;
  const startedAt = Date.now();
  // shell: true lets Windows resolve npm.cmd.
  const child = spawn("npm", ["run", "--silent", "build:css"], {
    cwd: repoRoot,
    stdio: "inherit",
    shell: true
  });
  child.on("exit", (exitCode) => {
    buildRunning = false;
    const time = new Date().toLocaleTimeString();
    if (exitCode === 0)
      console.log(`[${time}] storyform.css rebuilt in ${Date.now() - startedAt} ms`);
    else
      console.error(
        `[${time}] LESS build failed (exit code ${exitCode}); fix the error and save again`
      );
    if (buildQueued) {
      buildQueued = false;
      runBuild();
    }
  });
}

runBuild();
watch(lessDir, { recursive: true }, (_eventType, fileName) => {
  if (!fileName || !fileName.endsWith(".less")) return;
  clearTimeout(pendingTimer);
  pendingTimer = setTimeout(runBuild, DEBOUNCE_MS);
});
console.log(`Watching ${path.relative(repoRoot, lessDir)}/ for changes...`);
