import type { UIControlConfig } from '../../ui-engine/core/engines/control-engine/types';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import { MODULE_META } from './modules';
import type { YafeiModuleId } from './types';

export const buildYafeiControlConfig = (moduleId: YafeiModuleId): UIControlConfig => ({
  ...uiControlConfig,
  activePreset: 'custom',
  tokens: {
    ...uiControlConfig.tokens,
    radiusScale: 'md',
    shadowIntensity: 'elevated',
    backdropBlurPx: 12,
  },
  components: {
    ...uiControlConfig.components,
    cardSurface: 'elevated',
    tabsVariant: 'pills',
  },
  shell: { ...uiControlConfig.shell, layout: 'sidebar-collapsible', maxWidth: 'full' },
  theme: {
    ...uiControlConfig.theme,
    mode: 'light',
    seeds: {
      ...uiControlConfig.theme.seeds,
      brand: MODULE_META[moduleId].brandHex,
      accent: MODULE_META[moduleId].accentHex,
      neutralTintStrength: 0.18,
    },
  },
});
