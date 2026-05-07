import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { Registry } from "../src/registry";
import { rmSync, existsSync } from "node:fs";
import { join } from "node:path";

describe("Agent Capability Registry", () => {
  const testStorage = join(process.cwd(), "test-data", "registry.json");
  let registry: Registry;

  beforeAll(() => {
    registry = new Registry({ storagePath: testStorage, autoSave: true });
  });

  afterAll(() => {
    if (existsSync(join(process.cwd(), "test-data"))) {
      rmSync(join(process.cwd(), "test-data"), { recursive: true, force: true });
    }
  });

  test("should register a new capability", () => {
    const cap = registry.register(
      "test-tool",
      "1.0.0",
      "A test tool",
      "tool",
      { input: {}, output: {} },
      { author: "test", tags: ["test", "demo"] }
    );

    expect(cap.name).toBe("test-tool");
    expect(cap.currentVersion).toBe("1.0.0");
    expect(cap.versions.length).toBe(1);
  });

  test("should add a new version to existing capability", () => {
    registry.register(
      "test-tool",
      "1.1.0",
      "Updated test tool",
      "tool",
      { input: {}, output: {} }
    );

    const cap = registry.findByName("test-tool");
    expect(cap?.versions.length).toBe(2);
    expect(cap?.currentVersion).toBe("1.1.0");
  });

  test("should handle semver sorting correctly", () => {
    registry.register("test-tool", "2.0.0-beta.1", "Beta version", "tool", {});
    registry.register("test-tool", "1.9.9", "Older version", "tool", {});
    
    const cap = registry.findByName("test-tool");
    expect(cap?.currentVersion).toBe("2.0.0-beta.1");
  });

  test("should search capabilities", () => {
    const results = registry.search({ query: "test" });
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].capability.name).toBe("test-tool");
  });

  test("should check compatibility", () => {
    const res = registry.checkCompatibility("test-tool", "^1.0.0");
    expect(res.compatible).toBe(true);
    expect(res.version).toBe("1.9.9");

    const res2 = registry.checkCompatibility("test-tool", ">=2.0.0");
    expect(res2.compatible).toBe(false);
  });

  test("should deprecate a version", () => {
    const success = registry.deprecate("test-tool", "1.0.0", "Security fix");
    expect(success).toBe(true);

    const cap = registry.findByName("test-tool");
    const v1 = cap?.versions.find(v => v.version === "1.0.0");
    expect(v1?.deprecated).toBe(true);
    expect(v1?.deprecationNote).toBe("Security fix");
  });

  test("should persist and load data", () => {
    // Create a new registry instance pointing to the same file
    const newRegistry = new Registry({ storagePath: testStorage });
    const cap = newRegistry.findByName("test-tool");
    expect(cap).toBeDefined();
    expect(cap?.name).toBe("test-tool");
  });
});
