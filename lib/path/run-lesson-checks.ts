// Checks rewritten lessons against docs/agents/lesson-standard.md.
// Run with `npm run test:lessons`. CI runs it on every pull request.
//
// A lesson counts as rewritten once it has a teaching section: a `###` heading that is not one of the
// closing sections. Rewritten lessons must meet the standard; the others are only counted, so the
// rewrite can land one module at a time. To require every lesson of a module to be rewritten:
//   npm run test:lessons -- cloud-administration 1

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseMarkdown, SUPPORT_HEADINGS, type Block, type Inline } from "./markdown";

const MIN_WORDS = 700;
const MIN_SECTIONS = 3;
const MIN_SECTION_WORDS = 80;

const lessonsDir = join(process.cwd(), "content", "lessons");
const [onlyPath, onlyModule] = process.argv.slice(2);
const failures: string[] = [];

const plain = (nodes: Inline[]): string => nodes.map((node) => (node.type === "bold" ? plain(node.children) : node.value)).join("");
const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const proseWords = (blocks: Block[]) =>
  blocks.reduce((total, block) => total + (block.type === "paragraph" ? words(plain(block.inlines)) : 0), 0);

function splitSections(blocks: Block[]) {
  const sections: { heading: string; blocks: Block[] }[] = [{ heading: "", blocks: [] }];
  for (const block of blocks) {
    if (block.type === "heading") sections.push({ heading: block.text, blocks: [] });
    else sections[sections.length - 1].blocks.push(block);
  }
  return sections;
}

/** Null when the lesson has not been rewritten yet, otherwise what is wrong with it. */
function checkLesson(markdown: string): string[] | null {
  const [intro, ...sections] = splitSections(parseMarkdown(markdown));
  const teaching = sections.filter((section) => !SUPPORT_HEADINGS.includes(section.heading));
  if (teaching.length === 0) return null;

  const problems: string[] = [];
  if (teaching.length < MIN_SECTIONS) problems.push(`has ${teaching.length} teaching sections, needs at least ${MIN_SECTIONS}`);
  const total = proseWords(intro.blocks) + teaching.reduce((sum, section) => sum + proseWords(section.blocks), 0);
  if (total < MIN_WORDS) problems.push(`has ${total} words of teaching paragraphs, needs at least ${MIN_WORDS} (lists, tables and code do not count)`);
  for (const section of teaching) {
    const count = proseWords(section.blocks);
    if (count < MIN_SECTION_WORDS) problems.push(`"${section.heading}" has ${count} words of paragraphs, needs at least ${MIN_SECTION_WORDS}`);
  }
  if (proseWords(intro.blocks) === 0) problems.push("needs an opening paragraph before the first heading");

  const closing = sections.map((section) => section.heading).filter((heading) => SUPPORT_HEADINGS.includes(heading));
  if (closing.join("|") !== SUPPORT_HEADINGS.join("|")) {
    problems.push(`must close with ${SUPPORT_HEADINGS.join(", ")}, once each and in that order`);
  }
  if (sections.slice(0, teaching.length).some((section) => SUPPORT_HEADINGS.includes(section.heading))) {
    problems.push("has a closing section before the end of the teaching sections");
  }
  return problems;
}

let checkedModules = 0;
for (const pathSlug of readdirSync(lessonsDir).sort()) {
  if (onlyPath && pathSlug !== onlyPath) continue;
  let rewritten = 0;
  let lessonCount = 0;
  let modulesDone = 0;
  const files = readdirSync(join(lessonsDir, pathSlug)).filter((file) => file.endsWith(".md"));
  for (const file of files) {
    if (onlyModule && Number(file.split("-")[0]) !== Number(onlyModule)) continue;
    checkedModules += 1;
    const source = readFileSync(join(lessonsDir, pathSlug, file), "utf8").replace(/\r\n/g, "\n");
    const lessons = source.split(/^(?=## Lesson \d+:)/m).slice(1);
    let done = 0;
    for (const lesson of lessons) {
      const [title, ...body] = lesson.split("\n");
      const problems = checkLesson(body.join("\n"));
      if (problems) done += 1;
      else if (onlyModule) failures.push(`${pathSlug}/${file} ${title.slice(3)}: not rewritten yet (no teaching sections)`);
      for (const problem of problems ?? []) failures.push(`${pathSlug}/${file} ${title.slice(3)}: ${problem}`);
    }
    rewritten += done;
    lessonCount += lessons.length;
    if (done === lessons.length) modulesDone += 1;
  }
  console.log(`${pathSlug}: ${rewritten} of ${lessonCount} lessons rewritten, ${modulesDone} of ${onlyModule ? 1 : files.length} modules done`);
}

if (checkedModules === 0) failures.push(`no lesson file found for ${onlyPath} module ${onlyModule ?? "(any)"}`);
if (failures.length > 0) {
  console.error(`\n${failures.length} problems:\n${failures.map((failure) => `- ${failure}`).join("\n")}`);
  process.exit(1);
}
console.log("Every rewritten lesson meets the standard.");
