import test from "node:test";
import assert from "node:assert/strict";
import { sampleHeading } from "./sampleHeading.js";

test("sample heading names the cover and the pictures that are really shown", () => {
  assert.equal(sampleHeading([{ label: "Cover" }, { pageNumber: 4 }, { pageNumber: 8 }, { pageNumber: 12 }]), "Cover and three pictures");
  assert.equal(sampleHeading([{ label: "Cover" }, { pageNumber: 4 }, { pageNumber: 8 }]), "Cover and two pictures");
  assert.equal(sampleHeading([{ label: "Cover" }, { pageNumber: 4 }]), "Cover and one picture");
  assert.equal(sampleHeading([{ label: "Cover" }]), "Cover");
  assert.equal(sampleHeading([{ pageNumber: 4 }, { pageNumber: 8 }, { pageNumber: 12 }]), "Three pictures");
  assert.equal(sampleHeading([{ pageNumber: 4 }]), "One picture");
  assert.equal(sampleHeading([]), "Sample pages");
});
