import React from 'react';
import { UIControlProvider } from '../../ui-engine/react/providers/UIControlProvider';
import { EngineProvider } from '../../ui-engine/react/providers/EngineProvider';
import { KeymapProvider } from '../../ui-engine/react/keymap/KeymapProvider';
import { ToastProvider } from '../../ui-engine/react/overlays/ToastCenter';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import { PlatformWorkspace } from './PlatformWorkspace';

export const PlatformDemoPage: React.FC<{ onBackToMain?: () => void }> = ({ onBackToMain }) => (
  <UIControlProvider config={uiControlConfig} scope="root">
    <EngineProvider>
      <KeymapProvider>
        <ToastProvider>
          <PlatformWorkspace onBackToMain={onBackToMain} />
        </ToastProvider>
      </KeymapProvider>
    </EngineProvider>
  </UIControlProvider>
);

export default PlatformDemoPage;
