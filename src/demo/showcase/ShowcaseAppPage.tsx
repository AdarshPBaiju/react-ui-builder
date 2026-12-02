import React from 'react';
import { MemoryRouter, useInRouterContext } from 'react-router-dom';
import { UIControlProvider } from '../../ui-engine/react/providers/UIControlProvider';
import { EngineProvider } from '../../ui-engine/react/providers/EngineProvider';
import { KeymapProvider } from '../../ui-engine/react/keymap/KeymapProvider';
import { ToastProvider } from '../../ui-engine/react/overlays/ToastCenter';
import { SHOWCASE_CONTROL_CONFIG } from './showcase.config';
import { ShowcaseWorkspace } from './ShowcaseWorkspace';

const ShowcaseAppProviders: React.FC<{ onBackToMain?: () => void }> = ({ onBackToMain }) => (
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

export const ShowcaseAppPage: React.FC<{ onBackToMain?: () => void }> = ({ onBackToMain }) => {
  const inRouter = useInRouterContext();
  const page = <ShowcaseAppProviders onBackToMain={onBackToMain} />;
  return inRouter ? page : <MemoryRouter initialEntries={['/showcase/executive-overview']}>{page}</MemoryRouter>;
};

export default ShowcaseAppPage;
