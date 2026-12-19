import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// useConst, noExplicitAny, noNonNullAssertion, useImportType, then recommended and repository checks.
const invalid = [
	["eslint(prefer-const)", "let n = 1; export const result = n;"],
	["typescript(no-explicit-any)", "export type Value = any;"],
	["typescript(no-non-null-assertion)", "export const read = (s?: string) => s!;"],
	["typescript(consistent-type-imports)", 'import { Stats } from "node:fs"; export type Info = Stats;'],
	["eslint(eqeqeq)", "export const isOne = (n: unknown) => n == 1;"],
	["eslint(no-var)", "export var n = 1;"],
	["eslint(no-debugger)", "export function debug() { debugger; }"],
	["eslint(default-case-last)", "export function f(n: number) { switch(n) { default: return 0; case 1: return 1; } }"],
	["eslint(no-cond-assign)", "export function f(n: number, x: number) { if ((n = x)) return n; }"],
	["eslint(no-duplicate-imports)", 'import { a } from "./a.js"; import { b } from "./a.js"; export { a, b };'],
	["eslint(no-empty)", "export function check(n: number) { if (n) {} }"],
	["eslint(no-fallthrough)", "export function check(n: number) { switch(n) { case 1: n++; case 2: return n; } }"],
	["eslint(array-callback-return)", "export const result = [1].map(n => { console.log(n); });"],
	["eslint(no-label-var)", "export function f(n: number) { n: while(n) { break n; } }"],
	["eslint(no-lone-blocks)", "export function f() { { console.log(1); } }"],
	["eslint(no-prototype-builtins)", 'export const has = (x: object) => x.hasOwnProperty("x");'],
	["eslint(no-regex-spaces)", "export const pattern = /a   b/;"],
	["eslint(no-self-compare)", "export const equal = (n: number) => n === n;"],
	["eslint(no-restricted-globals)", "export const test = isNaN(1);"],
	["eslint(no-restricted-syntax)", "export enum Mode { Default }"],
	["eslint(no-restricted-syntax)", "export const isList = (x: unknown) => x instanceof Array;"],
	["eslint(no-sequences)", "export const result = (console.log(1), 2);"],
	["eslint(no-template-curly-in-string)", `export const message = "\${value}";`],
	["eslint(no-undef-init)", "export let n = undefined;"],
	["oxc(no-accumulating-spread)", "export const result = [1].reduce((acc, n) => [...acc, n], []);"],
	["typescript(ban-ts-comment)", "// @ts-ignore\nexport const n = 1;"],
	["typescript(ban-ts-comment)", "// @ts-expect-error: ignored with description\nexport const n = 1;"],
	["typescript(consistent-type-exports)", "interface Info { n: number } export { Info };"],
	["typescript(no-empty-object-type)", "export type Value = {};"],
	["eslint(no-redeclare)", "var n; var n; export { n };"],
	["typescript(no-redundant-type-constituents)", "export type Result = Promise<unknown> | unknown;"],
	["typescript(no-unnecessary-type-constraint)", "export const id = <T extends unknown>(v: T) => v;"],
	["typescript(no-unsafe-function-type)", "export type Fn = Function;"],
	["eslint(no-useless-constructor)", "export class Empty { constructor() {} }"],
	["unicorn(no-array-for-each)", "[1].forEach(n => console.log(n));"],
	["unicorn(no-static-only-class)", "export class Only { static getValue() { return 1; } }"],
	["vitest(no-focused-tests)", 'import { it } from "vitest"; it.only("focused", () => {});'],
	["vitest(no-disabled-tests)", 'import { it } from "vitest"; it.skip("disabled", () => {});'],
	["vitest(no-duplicate-hooks)", 'import { beforeAll } from "vitest"; beforeAll(() => {}); beforeAll(() => {});'],
	["vitest(no-standalone-expect)", 'import { expect } from "vitest"; expect(1).toBe(1);'],
];

// useNodejsImportProtocol, useLiteralKeys, noControlCharactersInRegex and noEmptyInterface were off.
const allowed = [
	'import { readFile } from "fs"; export const read = readFile;',
	'export const key = { name: 1 }["name"];',
	"export const control = /\\x01/;",
	"export interface Empty {}",
];

const cwd = mkdtempSync(join(tmpdir(), "pi-bash-timeout-"));
function run(command, args, status) {
	const result = spawnSync(process.execPath, [command, "--no-script", ...args], { cwd, encoding: "utf8" });
	if (result.error) throw result.error;
	assert.equal(result.status, status, `${command} ${args.join(" ")}\n${result.stderr}${result.stdout}`);
	return result.stdout;
}

try {
	for (const name of [".oxlintrc.json", ".oxfmtrc.json", ".gitignore"]) {
		copyFileSync(new URL(`../${name}`, import.meta.url), join(cwd, name));
	}
	mkdirSync(join(cwd, "src"));
	mkdirSync(join(cwd, "test"));
	for (const dir of ["src/dist", "test/node_modules"]) {
		mkdirSync(join(cwd, dir));
		writeFileSync(join(cwd, dir, "ignored.ts"), "export type Ignored = any;");
	}
	const lint = ["--type-aware", "--deny-warnings", "--format=json"];
	writeFileSync(join(cwd, "src/allowed.ts"), allowed.join("\n"));
	const scope = "{src,test}/**/*.ts";
	const clean = JSON.parse(run("lint", [...lint, scope], 0));
	assert.equal(clean.number_of_files, 1);
	assert.deepEqual(clean.diagnostics, []);

	const cases = invalid.map(([code, source], index) => {
		const file = code.startsWith("vitest(") ? `test/${index}.test.ts` : `src/${index}.ts`;
		writeFileSync(join(cwd, file), source);
		return { file, code };
	});
	const report = JSON.parse(run("lint", [...lint, scope], 1));
	assert.equal(report.number_of_files, cases.length + 1);
	for (const { file, code } of cases) {
		assert.ok(
			report.diagnostics.some((d) => d.filename === file && d.code === code && d.severity === "error"),
			`Expected ${code} in ${file}`,
		);
	}

	const file = "test/format.ts";
	const path = join(cwd, file);
	writeFileSync(
		path,
		`import { z } from "./z.js";\nimport { a } from "./a.js";\n\nexport function read(){return [a,z]}`,
	);
	run("fmt", ["--check", file], 1);
	run("fmt", [file], 0);
	assert.equal(
		readFileSync(path, "utf8"),
		'import { a } from "./a.js";\nimport { z } from "./z.js";\n\nexport function read() {\n\treturn [a, z];\n}\n',
	);
	run("fmt", ["--check", file], 0);

	// Like formatWithErrors: false, a syntax error must fail without rewriting the file.
	const broken = "export const = ;\n";
	writeFileSync(path, broken);
	run("fmt", [file], 2);
	assert.equal(readFileSync(path, "utf8"), broken);
	console.log(`Bun: ${cases.length} expected errors, ${allowed.length} allowed cases, scope and formatting passed.`);
} finally {
	rmSync(cwd, { recursive: true, force: true });
}
