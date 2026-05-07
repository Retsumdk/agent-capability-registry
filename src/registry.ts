/**
 * Registry implementation for Agent Capabilities
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import type { 
  Capability, 
  CapabilityType, 
  CapabilityVersion, 
  RegistryConfig, 
  SearchOptions,
  DiscoveryResult
} from "./types.js";
import { 
  isValidVersion, 
  isCompatible, 
  sortVersions, 
  logger, 
  generateId,
  calculateSimilarity 
} from "./utils.js";

export class Registry {
  private capabilities: Map<string, Capability> = new Map();
  private config: RegistryConfig;

  constructor(config: Partial<RegistryConfig> = {}) {
    this.config = {
      storagePath: config.storagePath || join(process.cwd(), "data", "registry.json"),
      autoSave: config.autoSave ?? true,
      strictVersioning: config.strictVersioning ?? true,
    };
    this.load();
  }

  /**
   * Registers a new capability or adds a version to an existing one
   */
  public register(
    name: string,
    version: string,
    description: string,
    type: CapabilityType,
    schema: any,
    metadata: any = {}
  ): Capability {
    if (this.config.strictVersioning && !isValidVersion(version)) {
      throw new Error(`Invalid semver version: ${version}`);
    }

    let capability = this.findByName(name);

    if (!capability) {
      capability = {
        id: generateId(),
        name,
        description,
        type,
        metadata: {
          author: metadata.author || "unknown",
          license: metadata.license || "MIT",
          tags: metadata.tags || [],
          ...metadata
        },
        versions: [],
        currentVersion: version
      };
      this.capabilities.set(capability.id, capability);
    }

    // Check if version already exists
    const existingVersion = capability.versions.find(v => v.version === version);
    if (existingVersion) {
      logger.warn(`Version ${version} of ${name} already exists. Updating schema.`);
      existingVersion.schema = schema;
      existingVersion.createdAt = new Date().toISOString();
    } else {
      const newVersion: CapabilityVersion = {
        version,
        schema,
        dependencies: metadata.dependencies || {},
        createdAt: new Date().toISOString()
      };
      capability.versions.push(newVersion);
      // Sort versions and update currentVersion to latest
      const versionStrings = capability.versions.map(v => v.version);
      capability.currentVersion = sortVersions(versionStrings)[0];
    }

    if (this.config.autoSave) this.save();
    return capability;
  }

  /**
   * Finds a capability by name
   */
  public findByName(name: string): Capability | undefined {
    return Array.from(this.capabilities.values()).find(c => c.name === name);
  }

  /**
   * Gets a capability by ID
   */
  public getById(id: string): Capability | undefined {
    return this.capabilities.get(id);
  }

  /**
   * Searches for capabilities based on options
   */
  public search(options: SearchOptions): DiscoveryResult[] {
    const results: DiscoveryResult[] = [];

    for (const capability of this.capabilities.values()) {
      let score = 0;
      let matched = true;

      if (options.type && capability.type !== options.type) matched = false;
      if (options.tags && options.tags.length > 0) {
        if (!options.tags.every(tag => capability.metadata.tags.includes(tag))) matched = false;
      }

      if (matched && options.query) {
        const nameSimilarity = calculateSimilarity(capability.name, options.query);
        const descSimilarity = calculateSimilarity(capability.description, options.query);
        score = Math.max(nameSimilarity, descSimilarity);
        if (score < 0.3) matched = false;
      } else if (matched) {
        score = 1.0; // Default score if no query
      }

      if (matched) {
        const latestVersion = capability.versions.find(v => v.version === capability.currentVersion);
        if (latestVersion && (!latestVersion.deprecated || options.includeDeprecated)) {
          results.push({
            capability,
            version: latestVersion,
            score
          });
        }
      }
    }

    return results.sort((a, b) => b.score - a.score);
  }

  /**
   * Checks compatibility for a given capability and version range
   */
  public checkCompatibility(name: string, range: string): { compatible: boolean; version?: string } {
    const capability = this.findByName(name);
    if (!capability) return { compatible: false };

    const compatibleVersions = capability.versions
      .map(v => v.version)
      .filter(v => isCompatible(v, range));

    if (compatibleVersions.length === 0) return { compatible: false };

    const latestVersion = sortVersions(compatibleVersions)[0];

    return {
      compatible: true,
      version: latestVersion
    };
  }

  /**
   * Deprecates a specific version
   */
  public deprecate(name: string, version: string, note: string): boolean {
    const capability = this.findByName(name);
    if (!capability) return false;

    const v = capability.versions.find(ver => ver.version === version);
    if (!v) return false;

    v.deprecated = true;
    v.deprecationNote = note;

    if (this.config.autoSave) this.save();
    return true;
  }

  /**
   * Persists the registry to disk
   */
  private save(): void {
    try {
      const data = JSON.stringify(Array.from(this.capabilities.values()), null, 2);
      const dir = dirname(this.config.storagePath);
      if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
      writeFileSync(this.config.storagePath, data);
      logger.debug(`Registry saved to ${this.config.storagePath}`);
    } catch (err) {
      logger.error("Failed to save registry", err);
    }
  }

  /**
   * Loads the registry from disk
   */
  private load(): void {
    if (!existsSync(this.config.storagePath)) {
      logger.info("No registry file found, starting fresh.");
      return;
    }

    try {
      const data = readFileSync(this.config.storagePath, "utf-8");
      const list: Capability[] = JSON.parse(data);
      this.capabilities = new Map(list.map(c => [c.id, c]));
      logger.info(`Loaded ${this.capabilities.size} capabilities from ${this.config.storagePath}`);
    } catch (err) {
      logger.error("Failed to load registry", err);
    }
  }
}
