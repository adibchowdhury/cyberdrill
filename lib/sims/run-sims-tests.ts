/**
 * Runs the tests of every path simulator under `lib/sims/<path>/`.
 * Each simulator keeps its tests in `lib/sims/<path>/run-tests.ts`, which throws (or sets a
 * non-zero `process.exitCode`) when a test fails. New simulators are picked up automatically,
 * so no shared file has to change when one is added. The Windows simulator keeps its own
 * runner in `lib/sim/run-sim-tests.ts` (`npm run test:sim`).
 */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = join(process.cwd(), "lib", "sims");

async function main() {
  const suites = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(root, entry.name, "run-tests.ts")))
    .map((entry) => entry.name)
    .sort();

  if (suites.length === 0) {
    console.log("No path simulator tests yet.");
    return;
  }

  let failed = 0;
  for (const suite of suites) {
    console.log(`\n== ${suite} ==`);
    try {
      await import(`./${suite}/run-tests.ts`);
    } catch (error) {
      failed += 1;
      console.error(`${suite}: ${error instanceof Error ? error.stack ?? error.message : String(error)}`);
    }
  }

  if (failed > 0 || (process.exitCode ?? 0) !== 0) {
    console.error(`\nPath simulator tests failed${failed > 0 ? ` in ${failed} suite(s)` : ""}.`);
    process.exitCode = 1;
  } else {
    console.log(`\nPath simulator tests passed (${suites.length} suite(s)).`);
  }
}

void main();
