import type { ConditionRule, PermissionRule } from './expression.types';
import type { FormSchema } from './form.schema';
import type { TableSchema } from './table.schema';
import type { TreeListSchema, TreeNodeItem } from './tree-list.schema';

export type DetailLayoutType =
  | 'single-column'
  | 'main-plus-right-rail'
  | 'split-master-detail'
  | 'bento-executive';

export interface DetailActionSchema<TRecord = Record<string, unknown>> {
  id: string;
  label: string;
  tone?: 'primary' | 'neutral' | 'success' | 'warning' | 'danger';
  permissions?: PermissionRule;
  visibleWhen?: ConditionRule;
  onAction: (record: TRecord) => void | Promise<void>;
}

export interface DetailKeyValueItem {
  key: string;
  label?: string;
  format?: 'text' | 'currency' | 'date' | 'datetime' | 'badge' | 'masked';
  emptyValue?: string;
  copyable?: boolean;
  inlineEditable?: boolean;
  auditReveal?: boolean;
  permissions?: PermissionRule;
}

export type DetailBlockSchema =
  | {
      id: string;
      kind: 'key-value-grid';
      title?: string;
      columns?: 1 | 2 | 3;
      items: DetailKeyValueItem[];
    }
  | {
      id: string;
      kind: 'kpi-strip';
      title?: string;
      metrics: Array<{ label: string; fieldKey: string; tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger'; prefix?: string; suffix?: string }>;
    }
  | {
      id: string;
      kind: 'chart-block';
      title: string;
      variant?: 'bar' | 'area' | 'line' | 'donut';
      dataKey: string;
    }
  | {
      id: string;
      kind: 'related-table';
      title: string;
      schema: TableSchema<any>;
      rowsKey: string;
    }
  | {
      id: string;
      kind: 'related-tree';
      title: string;
      schema: TreeListSchema<any>;
      rootsKey: string;
    }
  | {
      id: string;
      kind: 'activity-timeline';
      title?: string;
      eventsKey: string;
      allowComments?: boolean;
    }
  | {
      id: string;
      kind: 'attachment-gallery';
      title?: string;
      filesKey: string;
    }
  | {
      id: string;
      kind: 'version-diff';
      title?: string;
      leftLabel?: string;
      rightLabel?: string;
      leftRecordKey: string;
      rightRecordKey: string;
    }
  | {
      id: string;
      kind: 'embedded-form';
      title?: string;
      schema: FormSchema;
    };

export interface DetailActivityEvent {
  id: string;
  category: 'change' | 'comment' | 'workflow' | 'system';
  actor: string;
  timestamp: string;
  message: string;
  diffs?: Array<{ field: string; before: unknown; after: unknown }>;
}

export interface DetailSchema<TRecord = Record<string, unknown>> {
  id: string;
  layout: DetailLayoutType;
  enableInlineFieldEdit?: boolean;
  enableRecordStepping?: boolean;
  hero: {
    titleField: string;
    subtitleField?: string;
    codeField?: string;
    avatarField?: string;
    statusField?: string;
    slaDueAtField?: string;
    collapseOnScroll?: boolean;
    actions?: Array<DetailActionSchema<TRecord>>;
  };
  pinnedBanners?: Array<{
    id: string;
    tone: 'info' | 'warning' | 'danger' | 'success';
    message: string;
    visibleWhen: ConditionRule;
  }>;
  workflowRibbon?: {
    stageField: string;
    stages: Array<{ id: string; label: string }>;
    actions?: Array<DetailActionSchema<TRecord>>;
  };
  tabs?: Array<{
    id: string;
    label: string;
    blocks: DetailBlockSchema[];
  }>;
  mainBlocks?: DetailBlockSchema[];
  railBlocks?: DetailBlockSchema[];
  printConfig?: {
    expandAllTabs?: boolean;
    hideActions?: boolean;
    headerTemplate?: string;
    watermarkTemplate?: string;
    forceLightTokens?: boolean;
  };
}

export type RelatedTreeRoots = Array<TreeNodeItem<any>>;
