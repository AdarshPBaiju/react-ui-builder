import type { ComputeRule } from '../../schemas/expression.types';
import { evaluateComputeRule } from './expression';
import { getByPath, setByPath } from '../form-engine/path-utils';

export interface ComputeNodeDescriptor {
  targetPath: string;
  rule: ComputeRule;
  /** When inside a repeater, rowPath points to e.g. "items.0" */
  rowPath?: string;
}

export interface ComputeGraphResult {
  values: Record<string, unknown>;
  cyclesDetected: string[][];
  executionOrder: string[];
  timingsMs: Record<string, number>;
}

function normalizeDep(dep: string, rowPath?: string): string {
  if (dep.startsWith('$row.') && rowPath) {
    return `${rowPath}.${dep.slice(5)}`;
  }
  if (dep.startsWith('$root.')) {
    return dep.slice(6);
  }
  return dep;
}

export function extractRuleDependencies(rule: ComputeRule, rowPath?: string): string[] {
  if ('fn' in rule) {
    return rule.deps.map((d) => normalizeDep(d, rowPath));
  }
  const deps = rule.deps ?? rule.args ?? [];
  return deps.map((d) => normalizeDep(d, rowPath));
}

/**
 * Topologically orders compute nodes with Kahn's algorithm + cycle detection,
 * guaranteeing multi-step chains (qty*price -> lineTotal -> subtotal -> tax -> grandTotal)
 * resolve accurately in a single pass with zero infinite loops.
 */
export function runComputeGraph(
  initialValues: Record<string, unknown>,
  nodes: ComputeNodeDescriptor[]
): ComputeGraphResult {
  if (nodes.length === 0) {
    return { values: initialValues, cyclesDetected: [], executionOrder: [], timingsMs: {} };
  }

  const nodeMap = new Map<string, ComputeNodeDescriptor>();
  for (const node of nodes) {
    nodeMap.set(node.targetPath, node);
  }

  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, Set<string>>();

  for (const node of nodes) {
    inDegree.set(node.targetPath, 0);
    adjacency.set(node.targetPath, new Set());
  }

  for (const node of nodes) {
    const deps = extractRuleDependencies(node.rule, node.rowPath);
    for (const dep of deps) {
      // Exact match or array aggregate prefix match ($rows.items.lineTotal -> items.*.lineTotal)
      if (dep.startsWith('$rows.')) {
        const rest = dep.slice(6);
        const dotIdx = rest.indexOf('.');
        const arrName = dotIdx === -1 ? rest : rest.slice(0, dotIdx);
        const fieldName = dotIdx === -1 ? '' : rest.slice(dotIdx + 1);
        for (const candidate of nodes) {
          if (
            candidate.rowPath &&
            candidate.rowPath.startsWith(`${arrName}.`) &&
            candidate.targetPath.endsWith(`.${fieldName}`)
          ) {
            if (!adjacency.get(candidate.targetPath)!.has(node.targetPath)) {
              adjacency.get(candidate.targetPath)!.add(node.targetPath);
              inDegree.set(node.targetPath, (inDegree.get(node.targetPath) ?? 0) + 1);
            }
          }
        }
      } else if (nodeMap.has(dep) && dep !== node.targetPath) {
        if (!adjacency.get(dep)!.has(node.targetPath)) {
          adjacency.get(dep)!.add(node.targetPath);
          inDegree.set(node.targetPath, (inDegree.get(node.targetPath) ?? 0) + 1);
        }
      }
    }
  }

  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }

  const executionOrder: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    executionOrder.push(current);
    for (const next of adjacency.get(current) ?? []) {
      const nextDeg = (inDegree.get(next) ?? 0) - 1;
      inDegree.set(next, nextDeg);
      if (nextDeg === 0) queue.push(next);
    }
  }

  const cyclesDetected: string[][] = [];
  if (executionOrder.length < nodes.length) {
    const remaining = nodes.filter((n) => !executionOrder.includes(n.targetPath)).map((n) => n.targetPath);
    cyclesDetected.push(remaining);
  }

  let nextValues = initialValues;
  const timingsMs: Record<string, number> = {};

  for (const targetPath of executionOrder) {
    const node = nodeMap.get(targetPath)!;
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const rowObj = node.rowPath ? (getByPath(nextValues, node.rowPath) as Record<string, unknown> | undefined) : undefined;
    const computed = evaluateComputeRule(node.rule, { values: nextValues, row: rowObj });
    if (computed !== undefined) {
      nextValues = setByPath(nextValues, targetPath, computed);
    }
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    timingsMs[targetPath] = Number((t1 - t0).toFixed(3));
  }

  return { values: nextValues, cyclesDetected, executionOrder, timingsMs };
}
