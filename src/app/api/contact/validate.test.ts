import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX, MIN_FILL_MS, escapeHtml, validate } from "./validate.ts";

const NOW = 1_000_000;
const good = {
  name: "  Ada ",
  email: "ada@example.com",
  message: "Hello",
  company: "",
  startedAt: NOW - MIN_FILL_MS - 1,
};

test("accepts a normal submission and trims fields", () => {
  assert.deepEqual(validate(good, NOW), {
    kind: "ok",
    name: "Ada",
    email: "ada@example.com",
    message: "Hello",
  });
});

test("drops honeypot and too-fast submissions", () => {
  assert.equal(validate({ ...good, company: "Acme" }, NOW).kind, "drop");
  assert.equal(validate({ ...good, startedAt: NOW - 100 }, NOW).kind, "drop");
});

test("missing or garbage startedAt is not treated as too fast", () => {
  assert.equal(validate({ ...good, startedAt: undefined }, NOW).kind, "ok");
  assert.equal(validate({ ...good, startedAt: "x" }, NOW).kind, "ok");
});

test("rejects non-object JSON bodies instead of throwing", () => {
  for (const body of [null, "x", 42, true]) {
    assert.equal(validate(body, NOW).kind, "invalid");
  }
});

test("rejects missing fields and non-string fields", () => {
  assert.equal(validate({ ...good, name: "   " }, NOW).kind, "invalid");
  assert.equal(validate({ ...good, message: { a: 1 } }, NOW).kind, "invalid");
});

test("rejects implausible email addresses", () => {
  for (const email of ["ada", "ada@example", "a b@example.com"]) {
    assert.equal(validate({ ...good, email }, NOW).kind, "invalid");
  }
});

test("truncates over-long fields", () => {
  const v = validate({ ...good, message: "m".repeat(MAX.message + 50) }, NOW);
  assert.ok(v.kind === "ok" && v.message.length === MAX.message);
});

test("escapeHtml neutralises markup", () => {
  assert.equal(
    escapeHtml(`<script>"&'</script>`),
    "&lt;script&gt;&quot;&amp;&#39;&lt;/script&gt;",
  );
});
