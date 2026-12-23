/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The table ball's radius in meters. Unset: the one that ships. See src/physics/ball-radius.ts. */
  readonly VITE_BALL_RADIUS_M?: string;
}
