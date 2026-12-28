import type { NextConfig } from 'next'

export default {
  poweredByHeader: false,
  turbopack: { root: import.meta.dirname },
  // Next would otherwise write its own rules into AGENTS.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
} satisfies NextConfig
