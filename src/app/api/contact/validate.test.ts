import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX, MIN_FILL_MS, escapeHtml, validate } from "./validate.ts";

const good = {
  name: "  Ada ",
  email: "ada@example.com",
  message: "Hello",
  extra: "",
  elapsedMs: MIN_FILL_MS + 1,
};

test("accepts a normal submission and trims fields", () => {
  assert.deepEqual(validate(good), {
    kind: "ok",
    name: "Ada",
    email: "ada@example.com",
    message: "Hello",
  });
});

test("drops honeypot submissions", () => {
  assert.equal(validate({ ...good, extra: "Acme" }).kind, "drop");
});

test("too-fast submissions get a visible error, never a fake success", () => {
  assert.equal(validate({ ...good, elapsedMs: 100 }).kind, "invalid");
});

test("reports missing fields before the too-fast check", () => {
  const v = validate({ ...good, name: "", elapsedMs: 100 });
  assert.ok(v.kind === "invalid" && v.error.includes("required"));
});

test("missing or garbage elapsedMs is not treated as too fast", () => {
  assert.equal(validate({ ...good, elapsedMs: undefined }).kind, "ok");
  assert.equal(validate({ ...good, elapsedMs: "x" }).kind, "ok");
});

test("rejects non-object JSON bodies instead of throwing", () => {
  for (const body of [null, "x", 42, true]) {
    assert.equal(validate(body).kind, "invalid");
  }
});

test("rejects missing fields and non-string fields", () => {
  assert.equal(validate({ ...good, name: "   " }).kind, "invalid");
  assert.equal(validate({ ...good, message: { a: 1 } }).kind, "invalid");
});

test("rejects implausible email addresses", () => {
  for (const email of ["ada", "ada@example", "a b@example.com"]) {
    assert.equal(validate({ ...good, email }).kind, "invalid");
  }
});

test("truncates over-long fields", () => {
  const v = validate({ ...good, message: "m".repeat(MAX.message + 50) });
  assert.ok(v.kind === "ok" && v.message.length === MAX.message);
});

test("escapeHtml neutralises markup", () => {
  assert.equal(
    escapeHtml(`<script>"&'</script>`),
    "&lt;script&gt;&quot;&amp;&#39;&lt;/script&gt;",
  );
});
