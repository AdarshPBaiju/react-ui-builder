import React from 'react';
import { UIControlProvider } from '../../ui-engine/react/providers/UIControlProvider';
import { EngineProvider } from '../../ui-engine/react/providers/EngineProvider';
import { KeymapProvider } from '../../ui-engine/react/keymap/KeymapProvider';
import { ToastProvider } from '../../ui-engine/react/overlays/ToastCenter';
import { SHOWCASE_CONTROL_CONFIG } from './showcase.config';
import { ShowcaseWorkspace } from './ShowcaseWorkspace';

export const ShowcaseAppPage: React.FC<{ onBackToMain?: () => void }> = ({ onBackToMain }) => (
  <UIControlProvider config={SHOWCASE_CONTROL_CONFIG} scope="root">
    <EngineProvider>
      <KeymapProvider scope="window">
        <ToastProvider>
          <ShowcaseWorkspace onBackToMain={onBackToMain} />
        </ToastProvider>
      </KeymapProvider>
    </EngineProvider>
  </UIControlProvider>
);

export default ShowcaseAppPage;
