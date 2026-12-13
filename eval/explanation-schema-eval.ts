import assert from "node:assert/strict";
import { normalizeModelStringList } from "@/lib/explanationGenerator";

assert.deepEqual(normalizeModelStringList("One provider question."), ["One provider question."]);
assert.deepEqual(normalizeModelStringList(["First item.", "Second item."]), ["First item.", "Second item."]);
assert.deepEqual(normalizeModelStringList("   "), []);
assert.equal(normalizeModelStringList(null), null);

console.log("Groq explanation list normalization checks passed.");
