export type OverlaySurface =
  | 'modal'
  | 'drawer-right'
  | 'drawer-left'
  | 'drawer-bottom';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | 'fullscreen';

export interface OverlayLayerConfig {
  id: string;
  surface: OverlaySurface;
  size?: ModalSize;
  widthPx?: number;
  resizable?: boolean;
  minWidthPx?: number;
  maxWidthPx?: number;
  minHeightPx?: number;
  maxHeightPx?: number;
  title: string;
  subtitle?: string;
  dirty?: boolean;
  enableFullscreenToggle?: boolean;
  recordStepping?: {
    currentIndex: number;
    totalCount: number;
    onPrev: () => void;
    onNext: () => void;
  };
  onRequestClose?: () => void;
  data?: Record<string, unknown>;
}
