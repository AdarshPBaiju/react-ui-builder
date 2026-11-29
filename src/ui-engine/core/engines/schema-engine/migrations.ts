export type SchemaMigrationFn = (payload: Record<string, unknown>) => Record<string, unknown>;

export class SchemaMigrationRegistry {
  private migrations = new Map<string, Array<{ from: string; to: string; up: SchemaMigrationFn }>>();

  register(schemaId: string, from: string, to: string, up: SchemaMigrationFn) {
    const list = this.migrations.get(schemaId) ?? [];
    list.push({ from, to, up });
    this.migrations.set(schemaId, list);
  }

  migrate(
    schemaId: string,
    payload: Record<string, unknown>,
    fromVersion: string,
    targetVersion: string
  ): { values: Record<string, unknown>; migrated: boolean } {
    if (fromVersion === targetVersion) return { values: payload, migrated: false };
    const chain = this.migrations.get(schemaId) ?? [];
    let currentVer = fromVersion;
    let current = structuredClone(payload);
    let steps = 0;

    while (currentVer !== targetVersion && steps < 20) {
      const next = chain.find((m) => m.from === currentVer);
      if (!next) break;
      current = next.up(current);
      currentVer = next.to;
      steps++;
    }

    return { values: current, migrated: steps > 0 };
  }
}
