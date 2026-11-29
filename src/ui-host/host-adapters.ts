import { createDefaultAdapters } from '../ui-engine/adapters/defaults';
import type { HostAdapters } from '../ui-engine/adapters/types';
import { ApiEngine } from '../ui-engine/core/engines/api-engine/api-engine';
import { drfCodec } from '../ui-engine/adapters/backend/drf-codec';
import { uiControlConfig } from './ui-control.config';

export function createHostAdapters(): HostAdapters {
  const base = createDefaultAdapters();
  const apiEngine = new ApiEngine(
    uiControlConfig.api,
    {
      getLocale: () => base.i18n.locale,
      getTimeZone: () => uiControlConfig.temporal.timeZone,
    },
    drfCodec
  );

  return {
    ...base,
    apiEngine,
  };
}
