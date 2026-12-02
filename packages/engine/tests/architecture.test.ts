import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const SOURCE_DIR = join(__dirname, "..", "src");
const FORBIDDEN = [
  "@nestjs/",
  'from "next"',
  'from "react"',
  "mongoose",
  "@prisma/client",
  "axios",
  "node:fs",
];

describe("engine dependency boundary", () => {
  test("never imports HTTP, framework or database code", () => {
    const files = readdirSync(SOURCE_DIR).filter((name) => name.endsWith(".ts"));
    expect(files.length).toBeGreaterThan(5);

    for (const name of files) {
      if (name.endsWith(".test.ts")) continue;
      const source = readFileSync(join(SOURCE_DIR, name), "utf8");
      for (const needle of FORBIDDEN) {
        expect(`${name}: ${source}`).not.toContain(needle);
      }
    }
  });
});
