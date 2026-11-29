import React, { useMemo } from 'react';
import type { StateSyncMode } from '../../ui-engine/core/engines/control-engine/types';
import { UIControlProvider } from '../../ui-engine/react/providers/UIControlProvider';
import { EngineProvider } from '../../ui-engine/react/providers/EngineProvider';
import { KeymapProvider } from '../../ui-engine/react/keymap/KeymapProvider';
import { ToastProvider } from '../../ui-engine/react/overlays/ToastCenter';
import { useSyncedState } from '../../ui-engine/react/hooks/useControllableUrlState';
import { buildYafeiControlConfig } from './yafei.config';
import { YafeiWorkspace } from './YafeiWorkspace';
import type { YafeiModuleId } from './types';

const VALID_YAFEI_MODULES = new Set<YafeiModuleId>(['healthcare', 'accounting', 'hrms', 'inventory']);

export const YafeiCommandCenterPage: React.FC<{
  onBackToMain?: () => void;
  /** Developer-chosen persistence for routes, tabs, drawers, pagination & filters ('url' | 'state' | 'hybrid') */
  stateSync?: StateSyncMode;
}> = ({ onBackToMain, stateSync }) => {
  const [moduleId, setModuleId] = useSyncedState<YafeiModuleId>({
    paramKey: 'mod',
    defaultValue: 'healthcare',
    mode: stateSync,
    deserialize: (raw) =>
      raw && VALID_YAFEI_MODULES.has(raw as YafeiModuleId) ? (raw as YafeiModuleId) : null,
  });

  const yafeiControlConfig = useMemo(() => {
    const base = buildYafeiControlConfig(moduleId);
    if (!stateSync) return base;
    return {
      ...base,
      navigation: { ...base.navigation, stateSyncMode: stateSync },
    };
  }, [moduleId, stateSync]);

  return (
    <UIControlProvider config={yafeiControlConfig} scope="root">
      <EngineProvider>
        <KeymapProvider scope="window">
          <ToastProvider>
            <YafeiWorkspace
              moduleId={moduleId}
              onChangeModule={setModuleId}
              onBackToMain={onBackToMain}
              stateSync={stateSync}
            />
          </ToastProvider>
        </KeymapProvider>
      </EngineProvider>
    </UIControlProvider>
  );
};

export default YafeiCommandCenterPage;
