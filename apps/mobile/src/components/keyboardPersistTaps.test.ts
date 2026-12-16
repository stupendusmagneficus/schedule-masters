import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sourceRoot = join(__dirname, "..");

function listTsx(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) return listTsx(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}

/** Opening `<ScrollView …>` / `<SectionList …>` / `<FlatList …>` tags. */
function findScrollTags(source: string): string[] {
  const tags: string[] = [];
  const opening = /(?<![\w.])<(ScrollView|SectionList|FlatList)(?=[\s>])/g;
  for (const match of source.matchAll(opening)) {
    let depth = 0;
    let end = match.index + match[0].length;
    for (; end < source.length; end += 1) {
      const char = source[end];
      if (char === "{") depth += 1;
      else if (char === "}") depth -= 1;
      else if (char === ">" && depth === 0 && source[end - 1] !== "=") break;
    }
    tags.push(source.slice(match.index, end + 1));
  }
  return tags;
}

describe("scroll containers and the keyboard", () => {
  // A scroll container without this prop swallows the first tap while the
  // keyboard is open: it only closes the keyboard, and the master has to tap
  // Save again. React Native routes taps through React parents, so even a
  // modal rendered inside a page ScrollView is affected (pilot 16.12).
  it("lets taps through to buttons while the keyboard is open", () => {
    const missing = listTsx(sourceRoot).flatMap((file) =>
      findScrollTags(readFileSync(file, "utf8"))
        .filter((tag) => !tag.includes('keyboardShouldPersistTaps="handled"'))
        .map(
          (tag) =>
            `${file.slice(sourceRoot.length + 1)}: ${tag.split("\n")[0]}`,
        ),
    );

    expect(missing).toEqual([]);
  });
});
