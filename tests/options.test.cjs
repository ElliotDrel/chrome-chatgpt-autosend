const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");

const source = readFileSync(join(__dirname, "..", "options.js"), "utf8");
const SECRET = "abcdef0123456789abcdef0123456789";
const setup = {
  url: `https://chatgpt.com/?q=%s&autosend=${SECRET}`,
  raycastUrl: `https://chatgpt.com/?q={argument}&autosend=${SECRET}`
};

async function makeSetup({ reply = setup, clipboardFails = false } = {}) {
  const fields = new Map();
  const copied = [];
  for (const id of ["#search-url", "#raycast-url", "#copy", "#copy-raycast", "#status"]) {
    fields.set(id, {
      value: "Loading…", disabled: true, textContent: "", handlers: {},
      addEventListener(event, fn) { this.handlers[event] = fn; },
      focus() { this.focused = true; },
      select() { this.selected = true; }
    });
  }
  vm.runInNewContext(source, {
    document: { querySelector: (id) => fields.get(id) },
    chrome: { runtime: { sendMessage: async () => reply } },
    navigator: { clipboard: { writeText: async (text) => {
      if (clipboardFails) throw new Error("Clipboard unavailable");
      copied.push(text);
    } } }
  });
  await new Promise(setImmediate);
  return { fields, copied };
}

test("setup copies distinct Raycast and address-bar templates with the private secret", async () => {
  const { fields, copied } = await makeSetup();
  assert.equal(fields.get("#copy-raycast").disabled, false);
  assert.equal(fields.get("#copy").disabled, false);
  await fields.get("#copy-raycast").handlers.click();
  await fields.get("#copy").handlers.click();
  assert.deepEqual(copied, [setup.raycastUrl, setup.url]);
  const prompt = "C++ & café? #1 🚀";
  const expanded = setup.raycastUrl.replace("{argument}", encodeURIComponent(prompt));
  assert.equal(new URL(expanded).searchParams.get("q"), prompt);
  assert.equal(new URL(expanded).searchParams.get("autosend"), SECRET);
});

test("setup failure never enables copying a missing or stale secret", async () => {
  const { fields } = await makeSetup({ reply: { error: "Unavailable" } });
  for (const id of ["#copy", "#copy-raycast"]) assert.equal(fields.get(id).disabled, true);
  for (const id of ["#search-url", "#raycast-url"]) assert.equal(fields.get(id).value, "");
  assert.match(fields.get("#status").textContent, /Reload/);
});

test("clipboard failure selects the Raycast URL for manual copying", async () => {
  const { fields } = await makeSetup({ clipboardFails: true });
  await fields.get("#copy-raycast").handlers.click();
  assert.equal(fields.get("#raycast-url").selected, true);
  assert.equal(fields.get("#raycast-url").focused, true);
  assert.match(fields.get("#status").textContent, /Raycast/);
});
