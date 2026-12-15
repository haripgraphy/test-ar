import type { DetailedHTMLProps, HTMLAttributes } from 'react';

export interface ModelViewerElement extends HTMLElement {
  src?: string;
  iosSrc?: string;
  poster?: string;
  alt?: string;
  scale?: string;
  cameraOrbit?: string;
  cameraTarget?: string;
  fieldOfView?: string;
  autoRotate?: boolean;
  ar?: boolean;
  arModes?: string;
  arScale?: 'auto' | 'fixed';
  arPlacement?: 'floor' | 'wall';
  readonly canActivateAR: boolean;
  readonly loaded: boolean;
  activateAR(): Promise<void>;
  zoom(delta: number): void;
  getDimensions(): { x: number; y: number; z: number };
  getBoundingBoxCenter(): { x: number; y: number; z: number };
  updateHotspot(options: { name: string; position?: string; normal?: string }): void;
  toBlob(options?: { mimeType?: string; qualityArgument?: number; idealAspect?: boolean }): Promise<Blob>;
  resetTurntableRotation(): void;
}

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'model-viewer': DetailedHTMLProps<HTMLAttributes<ModelViewerElement>, ModelViewerElement> & {
        src?: string;
        'ios-src'?: string;
        poster?: string;
        alt?: string;
        scale?: string;
        'camera-controls'?: boolean | string;
        'touch-action'?: string;
        'auto-rotate'?: boolean | string;
        'auto-rotate-delay'?: string | number;
        'rotation-per-second'?: string;
        'shadow-intensity'?: string | number;
        'shadow-softness'?: string | number;
        exposure?: string | number;
        'environment-image'?: string;
        'camera-orbit'?: string;
        'camera-target'?: string;
        'field-of-view'?: string;
        'interaction-prompt'?: string;
        ar?: boolean | string;
        'ar-modes'?: string;
        'ar-scale'?: 'auto' | 'fixed';
        'ar-placement'?: 'floor' | 'wall';
        loading?: 'auto' | 'lazy' | 'eager';
        reveal?: 'auto' | 'manual';
      };
    }
  }
}
