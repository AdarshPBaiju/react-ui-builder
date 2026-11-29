import type { FormLayoutNode } from '../../schemas/form.schema';

export interface IssueLocationChain {
  path: string;
  wizardStepId?: string;
  tabIds: Array<{ tabsId: string; tabId: string }>;
  accordionPanels: Array<{ accordionId: string; panelId: string }>;
  repeaterRow?: { repeaterName: string; rowIdOrIndex: string };
}

function collectFieldLocations(
  nodes: FormLayoutNode[],
  chain: Omit<IssueLocationChain, 'path'>,
  out: Map<string, IssueLocationChain>
) {
  for (const node of nodes) {
    switch (node.kind) {
      case 'field':
        out.set(node.name, { path: node.name, ...chain });
        break;
      case 'grid':
      case 'flex':
      case 'section':
        collectFieldLocations(node.children, chain, out);
        break;
      case 'split':
        collectFieldLocations(node.primary, chain, out);
        collectFieldLocations(node.secondary, chain, out);
        break;
      case 'tabs': {
        const tabsId = node.id ?? 'tabs';
        for (const tab of node.tabs) {
          collectFieldLocations(
            tab.children,
            { ...chain, tabIds: [...chain.tabIds, { tabsId, tabId: tab.id }] },
            out
          );
        }
        break;
      }
      case 'accordion': {
        const accordionId = node.id ?? 'accordion';
        for (const panel of node.panels) {
          collectFieldLocations(
            panel.children,
            { ...chain, accordionPanels: [...chain.accordionPanels, { accordionId, panelId: panel.id }] },
            out
          );
        }
        break;
      }
      case 'wizard':
        for (const step of node.steps) {
          collectFieldLocations(step.children, { ...chain, wizardStepId: step.id }, out);
        }
        break;
      case 'repeater':
        for (const f of node.fields) {
          out.set(`${node.name}.*.${f.name}`, {
            path: `${node.name}.*.${f.name}`,
            ...chain,
            repeaterRow: { repeaterName: node.name, rowIdOrIndex: '*' },
          });
        }
        if (node.itemLayout) {
          const inner = new Map<string, IssueLocationChain>();
          collectFieldLocations(node.itemLayout, { tabIds: [], accordionPanels: [] }, inner);
          for (const [k, v] of inner.entries()) {
            out.set(`${node.name}.*.${k}`, {
              ...v,
              path: `${node.name}.*.${k}`,
              wizardStepId: chain.wizardStepId ?? v.wizardStepId,
              tabIds: [...chain.tabIds, ...v.tabIds],
              accordionPanels: [...chain.accordionPanels, ...v.accordionPanels],
              repeaterRow: { repeaterName: node.name, rowIdOrIndex: '*' },
            });
          }
        }
        break;
    }
  }
}

export function resolveIssueLocation(layout: FormLayoutNode[], issuePath: string): IssueLocationChain {
  const index = new Map<string, IssueLocationChain>();
  collectFieldLocations(layout, { tabIds: [], accordionPanels: [] }, index);

  const direct = index.get(issuePath);
  if (direct) return direct;

  // Match repeater path e.g. items.r_abc.taxRate or items.0.taxRate -> items.*.taxRate
  const segs = issuePath.split('.');
  if (segs.length >= 3) {
    const pattern = `${segs[0]}.*.${segs.slice(2).join('.')}`;
    const match = index.get(pattern);
    if (match) {
      return {
        ...match,
        path: issuePath,
        repeaterRow: { repeaterName: segs[0], rowIdOrIndex: segs[1] },
      };
    }
  }

  return { path: issuePath, tabIds: [], accordionPanels: [] };
}
