/** Default export so Three.js is lazy-loaded into a separate chunk. */
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { useThemeColors } from '@x10/shared/ui';

import type { IceCoreSnapshot } from '../domain/core';
import type { CoreLens } from '../domain/today';
import { CoreRackScene } from './CoreRackScene';
import { buildIcePalette } from './theme';

export interface CoreRackApi {
  zoom(factor: number): void;
  rotateBy(rad: number): void;
  resetView(): void;
}

export interface CoreRackCanvasProps {
  snapshot: IceCoreSnapshot;
  lens: CoreLens;
  focusSub: string | null;
  shiftPx: number;
  reduced: boolean;
  label: string;
  onPickCore(personSub: string | null): void;
  onError(message: string): void;
  apiRef?: Ref<CoreRackApi | null>;
}

export default function CoreRackCanvas({
  snapshot,
  lens,
  focusSub,
  shiftPx,
  reduced,
  label,
  onPickCore,
  onError,
  apiRef,
}: CoreRackCanvasProps) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<CoreRackScene | null>(null);
  const [ready, setReady] = useState(false);
  const colors = useThemeColors();

  const pickRef = useRef(onPickCore);
  pickRef.current = onPickCore;
  const errRef = useRef(onError);
  errRef.current = onError;

  useEffect(() => {
    const s = new CoreRackScene(host.current!, {
      onPickCore: (sub) => pickRef.current(sub),
      onReady: () => setReady(true),
      onError: (msg) => errRef.current(msg),
    });
    scene.current = s;
    return () => {
      s.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    scene.current?.setTheme(buildIcePalette(colors));
  }, [colors]);

  useEffect(() => {
    scene.current?.setData(snapshot, lens);
  }, [snapshot, lens]);

  useEffect(() => {
    scene.current?.setFocus(focusSub);
  }, [focusSub]);

  useEffect(() => {
    scene.current?.setShift(shiftPx);
  }, [shiftPx]);

  useEffect(() => {
    scene.current?.setReduced(reduced);
  }, [reduced]);

  useImperativeHandle(
    apiRef,
    () => ({
      zoom: (f: number) => scene.current?.zoom(f),
      rotateBy: (rad: number) => scene.current?.rotateBy(rad),
      resetView: () => scene.current?.resetView(),
    }),
    [],
  );

  return (
    <div
      ref={host}
      role="group"
      aria-label={label}
      className="absolute inset-0 overflow-hidden"
      data-testid="ice-core-canvas"
      data-renderer="webgl"
      data-ready={ready ? 'true' : 'false'}
    />
  );
}
