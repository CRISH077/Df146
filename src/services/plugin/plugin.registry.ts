import { logger } from '@utils/logger';
import type { PluginDefinition } from '../../types';

/**
 * Central registry for KISU's plugin/tool system. Each plugin declares
 * which permissions it needs (e.g. "web_search" requires user approval
 * before it can run, per the permission-system spec). Register new
 * plugins by calling `pluginRegistry.register(...)` — routes and the
 * agent runtime never need to know about individual plugins directly.
 */
class PluginRegistry {
  private plugins = new Map<string, PluginDefinition>();

  register(plugin: PluginDefinition): void {
    if (this.plugins.has(plugin.id)) {
      logger.warn({ id: plugin.id }, 'Plugin already registered, overwriting');
    }
    this.plugins.set(plugin.id, plugin);
  }

  get(id: string): PluginDefinition | undefined {
    return this.plugins.get(id);
  }

  list(): Omit<PluginDefinition, 'execute'>[] {
    return [...this.plugins.values()].map((plugin) => ({
      id: plugin.id,
      name: plugin.name,
      description: plugin.description,
      permissions: plugin.permissions,
    }));
  }

  async execute(id: string, input: Record<string, unknown>): Promise<unknown> {
    const plugin = this.plugins.get(id);
    if (!plugin) {
      throw new Error(`Plugin not found: ${id}`);
    }
    return plugin.execute(input);
  }
}

export const pluginRegistry = new PluginRegistry();

// --- Built-in example plugin, demonstrates the shape every plugin follows ---
pluginRegistry.register({
  id: 'calculator',
  name: 'Calculator',
  description: 'Evaluates basic arithmetic expressions.',
  permissions: [{ name: 'calculator', requiresApproval: false }],
  execute: async (input) => {
    const expression = String(input.expression ?? '');
    if (!/^[0-9+\-*/().\s]+$/.test(expression)) {
      throw new Error('Invalid characters in expression');
    }
    // eslint-disable-next-line no-eval
    const result = eval(expression);
    return { result };
  },
});
