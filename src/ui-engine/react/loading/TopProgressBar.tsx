import React from 'react';

export const TopProgressBar: React.FC<{ active: boolean }> = ({ active }) => {
  if (!active) return null;
  return <div role="progressbar" aria-label="Syncing data" className="uie-top-progress" />;
};
