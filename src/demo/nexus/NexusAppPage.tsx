import React from 'react';
import { UIControlProvider } from '../../ui-engine/react/providers/UIControlProvider';
import { EngineProvider } from '../../ui-engine/react/providers/EngineProvider';
import { KeymapProvider } from '../../ui-engine/react/keymap/KeymapProvider';
import { ToastProvider } from '../../ui-engine/react/overlays/ToastCenter';
import { NEXUS_CONTROL_CONFIG } from './nexus.config';
import { NexusWorkspace } from './NexusWorkspace';

export const NexusAppPage: React.FC<{ onBackToMain?: () => void }> = ({ onBackToMain }) => (
  <UIControlProvider config={NEXUS_CONTROL_CONFIG} scope="root">
    <EngineProvider>
      <KeymapProvider scope="window">
        <ToastProvider>
          <NexusWorkspace onBackToMain={onBackToMain} />
        </ToastProvider>
      </KeymapProvider>
    </EngineProvider>
  </UIControlProvider>
);

export default NexusAppPage;
