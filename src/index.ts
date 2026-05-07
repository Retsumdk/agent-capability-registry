#!/usr/bin/env bun
/**
 * Agent Capability Registry - CLI
 */

import { Command } from "commander";
import { Registry } from "./registry.js";
import { logger } from "./utils.js";
import type { CapabilityType } from "./types.js";

const registry = new Registry();
const program = new Command();

program
  .name("agent-cap")
  .description("AI Agent Capability Registry CLI")
  .version("1.0.0");

// --- Register Command ---
program
  .command("register")
  .description("Register a new capability or version")
  .requiredOption("-n, --name <name>", "Capability name")
  .requiredOption("-v, --version <semver>", "Capability version")
  .requiredOption("-d, --desc <description>", "Capability description")
  .option("-t, --type <type>", "Capability type (tool, service, agent, protocol)", "tool")
  .option("-a, --author <author>", "Author name", "The BookMaster")
  .option("-l, --license <license>", "License", "MIT")
  .option("-g, --tags <tags>", "Comma-separated tags", "")
  .action(async (options) => {
    try {
      const tags = options.tags ? options.tags.split(",").map((s: string) => s.trim()) : [];
      const capability = registry.register(
        options.name,
        options.version,
        options.desc,
        options.type as CapabilityType,
        { input: {}, output: {} }, // Default empty schema
        {
          author: options.author,
          license: options.license,
          tags
        }
      );
      console.log(`\u2713 Registered: ${capability.name} v${options.version} (${capability.id})`);
    } catch (err: any) {
      logger.error(err.message);
      process.exit(1);
    }
  });

// --- Search Command ---
program
  .command("search")
  .description("Search for capabilities")
  .argument("[query]", "Search query")
  .option("-t, --type <type>", "Filter by type")
  .option("-g, --tags <tags>", "Filter by tags (comma-separated)")
  .action((query, options) => {
    const tags = options.tags ? options.tags.split(",").map((s: string) => s.trim()) : undefined;
    const results = registry.search({
      query,
      type: options.type as CapabilityType,
      tags
    });

    if (results.length === 0) {
      console.log("No capabilities found matching your criteria.");
      return;
    }

    console.log(`\nFound ${results.length} capabilities:\n`);
    console.log("  NAME".padEnd(25) + "VERSION".padEnd(12) + "TYPE".padEnd(10) + "DESCRIPTION");
    console.log("  " + "-".repeat(70));

    for (const res of results) {
      const { capability, version } = res;
      console.log(
        `  ${capability.name.padEnd(23)} ${version.version.padEnd(11)} ${capability.type.padEnd(9)} ${capability.description}`
      );
    }
    console.log("");
  });

// --- Info Command ---
program
  .command("info")
  .description("Get detailed info about a capability")
  .argument("<name>", "Capability name")
  .action((name) => {
    const capability = registry.findByName(name);
    if (!capability) {
      console.error(`Error: Capability "${name}" not found.`);
      process.exit(1);
    }

    console.log(`\nCapability: ${capability.name}`);
    console.log(`ID:         ${capability.id}`);
    console.log(`Type:       ${capability.type}`);
    console.log(`Author:     ${capability.metadata.author}`);
    console.log(`License:    ${capability.metadata.license}`);
    console.log(`Tags:       ${capability.metadata.tags.join(", ") || "none"}`);
    console.log(`Description: ${capability.description}`);
    console.log(`\nVersions:`);
    for (const v of capability.versions) {
      const status = v.version === capability.currentVersion ? " (latest)" : "";
      const deprecated = v.deprecated ? " [DEPRECATED]" : "";
      console.log(`  - v${v.version}${status}${deprecated} (created ${new Date(v.createdAt).toLocaleDateString()})`);
    }
    console.log("");
  });

// --- Check Command ---
program
  .command("check")
  .description("Check compatibility for a capability")
  .argument("<name>", "Capability name")
  .argument("<range>", "Semver range (e.g. ^1.0.0)")
  .action((name, range) => {
    const res = registry.checkCompatibility(name, range);
    if (res.compatible) {
      console.log(`\u2713 Compatible: ${name} v${res.version} satisfies ${range}`);
    } else {
      console.log(`\u2717 Incompatible: No version of ${name} satisfies ${range}`);
      process.exit(1);
    }
  });

// --- Deprecate Command ---
program
  .command("deprecate")
  .description("Deprecate a capability version")
  .argument("<name>", "Capability name")
  .argument("<version>", "Version to deprecate")
  .argument("<note>", "Deprecation reason")
  .action((name, version, note) => {
    if (registry.deprecate(name, version, note)) {
      console.log(`\u2713 Deprecated ${name} v${version}`);
    } else {
      console.error(`Error: Could not deprecate ${name} v${version}. Check if name and version are correct.`);
      process.exit(1);
    }
  });

program.parse(process.argv);
