/**
 * Core type definitions for Agent Capability Registry
 */

export type CapabilityType = "tool" | "service" | "agent" | "protocol";

export interface CapabilityMetadata {
  author: string;
  license: string;
  tags: string[];
  homepage?: string;
  repository?: string;
  [key: string]: any;
}

export interface ParameterSchema {
  type: "string" | "number" | "boolean" | "object" | "array";
  description?: string;
  required?: boolean;
  default?: any;
  schema?: any; // For nested objects/arrays
}

export interface CapabilitySchema {
  input: Record<string, ParameterSchema>;
  output: Record<string, ParameterSchema>;
}

export interface CapabilityVersion {
  version: string; // semver
  schema: CapabilitySchema;
  dependencies: Record<string, string>; // name -> semver range
  createdAt: string;
  deprecated?: boolean;
  deprecationNote?: string;
}

export interface Capability {
  id: string;
  name: string;
  description: string;
  type: CapabilityType;
  metadata: CapabilityMetadata;
  versions: CapabilityVersion[];
  currentVersion: string;
}

export interface RegistryConfig {
  storagePath: string;
  autoSave: boolean;
  strictVersioning: boolean;
}

export interface DiscoveryResult {
  capability: Capability;
  version: CapabilityVersion;
  score: number; // For search relevance
}

export interface SearchOptions {
  type?: CapabilityType;
  tags?: string[];
  query?: string;
  includeDeprecated?: boolean;
}
