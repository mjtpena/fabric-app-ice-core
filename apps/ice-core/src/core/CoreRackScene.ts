import * as THREE from 'three';

import type { IceCoreSnapshot } from '../domain/core';
import type { EvaluatedDay, ParticipantCore } from '../domain/rules';
import type { CoreLens } from '../domain/today';
import type { IcePalette } from './theme';

export interface CoreRackCallbacks {
  onPickCore(personSub: string | null): void;
  onReady(): void;
  onError(message: string): void;
}

const SHELF_SPACING_Y = 2.05;
const CORE_RADIUS = 0.2;
const DISC_HEIGHT_PER_PT = 0.0085;
const AIR_GAP_HEIGHT = 0.045;
const MAX_CORES_PER_SHELF = 6;
const CORE_SPACING_X = 1.05;

export class CoreRackScene {
  private host: HTMLDivElement;
  private callbacks: CoreRackCallbacks;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  private rackGroup = new THREE.Group();
  private coresGroup = new THREE.Group();
  private pickables: THREE.Object3D[] = [];
  private coreGroups = new Map<string, { group: THREE.Group; homePos: THREE.Vector3; targetPos: THREE.Vector3; targetScale: number }>();

  private palette: IcePalette | null = null;
  private snapshot: IceCoreSnapshot | null = null;
  private lens: CoreLens = 'points';
  private focusSub: string | null = null;
  private shiftPx = 0;
  private reduced = false;

  // Orbit state
  private theta = -0.18;
  private phi = 1.44;
  private radius = 14.8;
  private targetTheta = -0.18;
  private targetPhi = 1.44;
  private targetRadius = 14.8;

  private dragging = false;
  private dragMoved = false;
  private lastX = 0;
  private lastY = 0;
  private rafId = 0;
  private disposed = false;
  private resizeObs: ResizeObserver | null = null;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  private ambientLight = new THREE.AmbientLight(0xd8f0ff, 0.95);
  private keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
  private rimLight = new THREE.DirectionalLight(0x67e8f9, 0.75);
  private fillLight = new THREE.DirectionalLight(0xbae6fd, 0.45);

  constructor(host: HTMLDivElement, callbacks: CoreRackCallbacks) {
    this.host = host;
    this.callbacks = callbacks;

    try {
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'default' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      host.appendChild(renderer.domElement);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.cursor = 'grab';
      this.renderer = renderer;
    } catch (err) {
      callbacks.onError(err instanceof Error ? err.message : 'WebGL initialization failed');
      return;
    }

    this.scene.add(this.ambientLight);
    this.keyLight.position.set(6, 10, 8);
    this.scene.add(this.keyLight);
    this.rimLight.position.set(-7, 5, -6);
    this.scene.add(this.rimLight);
    this.fillLight.position.set(0, -4, 6);
    this.scene.add(this.fillLight);

    this.scene.add(this.rackGroup);
    this.rackGroup.add(this.coresGroup);

    this.attachEvents();
    this.handleResize();
    this.resizeObs = new ResizeObserver(() => this.handleResize());
    this.resizeObs.observe(host);

    callbacks.onReady();
    this.loop();
  }

  private attachEvents(): void {
    const dom = this.renderer?.domElement;
    if (!dom) return;

    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  private onPointerDown = (e: PointerEvent) => {
    this.dragging = true;
    this.dragMoved = false;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    if (this.renderer) this.renderer.domElement.style.cursor = 'grabbing';
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    if (Math.abs(dx) + Math.abs(dy) > 3) this.dragMoved = true;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.targetTheta -= dx * 0.0065;
    this.targetPhi = Math.max(0.75, Math.min(1.85, this.targetPhi - dy * 0.005));
  };

  private onPointerUp = (e: PointerEvent) => {
    if (!this.dragging) return;
    this.dragging = false;
    if (this.renderer) this.renderer.domElement.style.cursor = 'grab';
    if (!this.dragMoved) {
      this.pickAt(e.clientX, e.clientY);
    }
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.08 : 0.92;
    this.zoom(factor);
  };

  private onVisibilityChange = () => {
    if (!document.hidden && !this.disposed && !this.rafId) {
      this.loop();
    }
  };

  private pickAt(clientX: number, clientY: number): void {
    if (!this.renderer) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickables, false);
    if (hits.length > 0) {
      const sub = hits[0].object.userData.personSub as string | undefined;
      if (sub) {
        this.callbacks.onPickCore(sub === this.focusSub ? null : sub);
        return;
      }
    }
    this.callbacks.onPickCore(null);
  }

  public zoom(factor: number): void {
    this.targetRadius = Math.max(6.8, Math.min(18.5, this.targetRadius * factor));
  }

  public rotateBy(rad: number): void {
    this.targetTheta += rad;
  }

  public resetView(): void {
    this.targetTheta = -0.18;
    this.targetPhi = 1.44;
    this.targetRadius = 14.8;
  }

  public setTheme(palette: IcePalette): void {
    this.palette = palette;
    this.ambientLight.intensity = palette.dark ? 0.72 : 1.05;
    this.keyLight.intensity = palette.dark ? 1.3 : 1.25;
    this.rimLight.color.set(palette.dark ? '#38bdf8' : '#0891b2');
    this.rebuild();
  }

  public setData(snapshot: IceCoreSnapshot, lens: CoreLens): void {
    this.snapshot = snapshot;
    this.lens = lens;
    this.rebuild();
  }

  public setFocus(personSub: string | null): void {
    this.focusSub = personSub;
    this.updateCoreTargets();
  }

  public setShift(shiftPx: number): void {
    this.shiftPx = shiftPx;
    this.updateCameraProjection();
  }

  public setReduced(reduced: boolean): void {
    this.reduced = reduced;
  }

  private handleResize(): void {
    if (!this.renderer) return;
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.updateCameraProjection();
  }

  private updateCameraProjection(): void {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    if (this.shiftPx > 0 && w > this.shiftPx + 200) {
      // Shift view frustum so the rack sits cleanly left of the desktop Today panel
      this.camera.setViewOffset(w, h, this.shiftPx * 0.42, 0, w, h);
    } else {
      this.camera.clearViewOffset();
    }
    this.camera.updateProjectionMatrix();
  }

  private disposeGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
        }
      });
    }
  }

  private discColor(day: EvaluatedDay, core: ParticipantCore, palette: IcePalette): { color: string; opacity: number; emissive?: string } {
    if (!day.log) {
      return { color: palette.airGap, opacity: 0.22 };
    }
    if (this.lens === 'flags') {
      if (day.stratum === 'dust') {
        return { color: palette.dustBand, opacity: 0.96, emissive: palette.dustBand };
      }
      return { color: palette.cloudyIce, opacity: 0.34 };
    }
    if (this.lens === 'team') {
      const tc = palette.teamColors[core.participant.team] ?? palette.accent;
      return { color: tc, opacity: day.stratum === 'dust' ? 0.92 : 0.78 };
    }
    if (this.lens === 'streak') {
      const onStreak = core.currentStreak >= 4;
      return {
        color: onStreak ? palette.blueWhiteIce : palette.cloudyIce,
        opacity: onStreak ? 0.88 : 0.52,
      };
    }
    if (this.lens === 'ratio') {
      if (day.stratum === 'dust') return { color: palette.dustBand, opacity: 0.95 };
      if (day.ratio >= 1.25) return { color: palette.blueWhiteIce, opacity: 0.92, emissive: palette.accent };
      if (day.ratio >= 0.95) return { color: palette.clearIce, opacity: 0.82 };
      return { color: palette.cloudyIce, opacity: 0.65 };
    }

    // Default 'points' lens: physical ice strata
    switch (day.stratum) {
      case 'blue-white':
        return { color: palette.blueWhiteIce, opacity: 0.9 };
      case 'clear':
        return { color: palette.clearIce, opacity: 0.8 };
      case 'cloudy':
        return { color: palette.cloudyIce, opacity: 0.68 };
      case 'dust':
        return { color: palette.dustBand, opacity: 0.96, emissive: palette.dustBand };
      default:
        return { color: palette.airGap, opacity: 0.2 };
    }
  }

  private rebuild(): void {
    if (!this.palette || !this.snapshot) return;
    const palette = this.palette;
    const snapshot = this.snapshot;

    this.disposeGroup(this.coresGroup);
    // Remove previous rack frame meshes (keep coresGroup)
    for (let i = this.rackGroup.children.length - 1; i >= 0; i--) {
      const c = this.rackGroup.children[i];
      if (c !== this.coresGroup) {
        this.rackGroup.remove(c);
      }
    }
    this.pickables = [];
    this.coreGroups.clear();

    const teamCount = snapshot.teams.length;
    const rackWidth = MAX_CORES_PER_SHELF * CORE_SPACING_X + 0.9;
    const rackHeight = teamCount * SHELF_SPACING_Y + 0.35;
    const baseY = -(teamCount - 1) * SHELF_SPACING_Y * 0.5 - 0.6;

    const steelMat = new THREE.MeshStandardMaterial({
      color: palette.steelFrame,
      metalness: 0.72,
      roughness: 0.32,
    });
    const steelBrightMat = new THREE.MeshStandardMaterial({
      color: palette.steelBright,
      metalness: 0.82,
      roughness: 0.22,
    });

    // Vertical cold-room rack posts (left & right, front & back)
    const postGeo = new THREE.CylinderGeometry(0.055, 0.055, rackHeight + 0.4, 12);
    for (const sx of [-rackWidth / 2, rackWidth / 2]) {
      for (const sz of [-0.45, 0.45]) {
        const post = new THREE.Mesh(postGeo, steelMat);
        post.position.set(sx, baseY + rackHeight / 2, sz);
        this.rackGroup.add(post);
      }
    }

    // Subtle frosted cold-room floor plate
    const floorGeo = new THREE.PlaneGeometry(rackWidth + 6, 8);
    const floorMat = new THREE.MeshStandardMaterial({
      color: palette.floorColor,
      roughness: 0.85,
      metalness: 0.05,
      transparent: true,
      opacity: palette.dark ? 0.45 : 0.35,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = baseY - 0.22;
    this.rackGroup.add(floor);

    const shelfGeo = new THREE.BoxGeometry(rackWidth + 0.1, 0.075, 0.96);
    const ringGeo = new THREE.TorusGeometry(CORE_RADIUS + 0.035, 0.016, 10, 24);
    const cradleGeo = new THREE.CylinderGeometry(CORE_RADIUS + 0.05, CORE_RADIUS + 0.07, 0.07, 20);
    const ringMat = new THREE.MeshStandardMaterial({
      color: palette.baselineRing,
      metalness: 0.88,
      roughness: 0.18,
    });

    // Build shelves top-to-bottom in team rank order
    snapshot.teams.forEach((team, shelfIdx) => {
      const shelfY = baseY + (teamCount - 1 - shelfIdx) * SHELF_SPACING_Y;

      const shelf = new THREE.Mesh(shelfGeo, steelMat);
      shelf.position.set(0, shelfY, 0);
      this.rackGroup.add(shelf);

      // Colored team accent strip along the front edge of the shelf
      const stripGeo = new THREE.BoxGeometry(rackWidth + 0.08, 0.025, 0.03);
      const stripMat = new THREE.MeshStandardMaterial({
        color: palette.teamColors[team.team] ?? palette.accent,
        roughness: 0.35,
        metalness: 0.2,
      });
      const strip = new THREE.Mesh(stripGeo, stripMat);
      strip.position.set(0, shelfY, 0.49);
      this.rackGroup.add(strip);

      const n = team.members.length;
      const startX = -((n - 1) * CORE_SPACING_X) / 2;

      team.members.forEach((core, memberIdx) => {
        const cx = startX + memberIdx * CORE_SPACING_X;
        const coreGroup = new THREE.Group();
        const homePos = new THREE.Vector3(cx, shelfY + 0.04, 0);
        coreGroup.position.copy(homePos);

        // Steel specimen cradle at base
        const cradle = new THREE.Mesh(cradleGeo, steelBrightMat);
        cradle.position.y = 0.035;
        coreGroup.add(cradle);

        // Stack day discs from day 1 (bottom) to day N (top)
        let cursorY = 0.075;
        for (const day of core.days) {
          const h = day.log
            ? Math.max(0.045, day.points * DISC_HEIGHT_PER_PT)
            : AIR_GAP_HEIGHT;

          const style = this.discColor(day, core, palette);
          const discGeo = new THREE.CylinderGeometry(
            day.log ? CORE_RADIUS : CORE_RADIUS * 0.72,
            day.log ? CORE_RADIUS : CORE_RADIUS * 0.72,
            Math.max(0.02, h - 0.012),
            20,
          );
          const discMat = new THREE.MeshPhysicalMaterial({
            color: style.color,
            transparent: true,
            opacity: style.opacity,
            roughness: day.stratum === 'blue-white' ? 0.14 : day.stratum === 'clear' ? 0.22 : 0.55,
            metalness: 0.04,
            clearcoat: day.stratum === 'dust' || !day.log ? 0.0 : 0.65,
            emissive: style.emissive ? new THREE.Color(style.emissive) : new THREE.Color(0x000000),
            emissiveIntensity: style.emissive ? 0.25 : 0,
          });
          const disc = new THREE.Mesh(discGeo, discMat);
          disc.position.y = cursorY + h / 2;
          disc.userData.personSub = core.participant.personSub;
          coreGroup.add(disc);
          this.pickables.push(disc);

          cursorY += h;
        }

        // Translucent quartz glass containment sleeve around the core
        const sleeveH = Math.max(1.25, cursorY + 0.14);
        const sleeveGeo = new THREE.CylinderGeometry(CORE_RADIUS + 0.028, CORE_RADIUS + 0.028, sleeveH, 20, 1, true);
        const sleeveMat = new THREE.MeshPhysicalMaterial({
          color: palette.dark ? '#bae6fd' : '#ffffff',
          transparent: true,
          opacity: palette.dark ? 0.14 : 0.22,
          roughness: 0.08,
          metalness: 0.05,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const sleeve = new THREE.Mesh(sleeveGeo, sleeveMat);
        sleeve.position.y = sleeveH / 2 + 0.04;
        sleeve.userData.personSub = core.participant.personSub;
        coreGroup.add(sleeve);
        this.pickables.push(sleeve);

        // Steel ring at standard cumulative baseline height (daysElapsed * 10 pts)
        const normalY = 0.075 + snapshot.daysElapsed * 10 * DISC_HEIGHT_PER_PT;
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = normalY;
        coreGroup.add(ring);

        this.coresGroup.add(coreGroup);
        this.coreGroups.set(core.participant.personSub, {
          group: coreGroup,
          homePos,
          targetPos: homePos.clone(),
          targetScale: 1,
        });
      });
    });

    this.updateCoreTargets();
  }

  private updateCoreTargets(): void {
    for (const [sub, entry] of this.coreGroups.entries()) {
      if (this.focusSub && sub === this.focusSub) {
        // Lift selected core slightly forward and upward into inspection space
        entry.targetPos.set(entry.homePos.x * 0.65, entry.homePos.y + 0.25, 1.55);
        entry.targetScale = 1.24;
      } else {
        entry.targetPos.copy(entry.homePos);
        entry.targetScale = this.focusSub ? 0.94 : 1;
      }
    }
  }

  private loop = (): void => {
    if (this.disposed || document.hidden) {
      this.rafId = 0;
      return;
    }
    this.rafId = requestAnimationFrame(this.loop);

    const lerp = this.reduced ? 1 : 0.1;
    this.theta += (this.targetTheta - this.theta) * lerp;
    this.phi += (this.targetPhi - this.phi) * lerp;
    this.radius += (this.targetRadius - this.radius) * lerp;

    const sinPhi = Math.sin(this.phi);
    this.camera.position.set(
      this.radius * sinPhi * Math.sin(this.theta),
      this.radius * Math.cos(this.phi) + 0.4,
      this.radius * sinPhi * Math.cos(this.theta),
    );
    this.camera.lookAt(0, 0.15, 0);

    for (const entry of this.coreGroups.values()) {
      entry.group.position.lerp(entry.targetPos, lerp);
      const s = entry.group.scale.x + (entry.targetScale - entry.group.scale.x) * lerp;
      entry.group.scale.setScalar(s);
    }

    this.renderer?.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.disposed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.resizeObs?.disconnect();
    const dom = this.renderer?.domElement;
    if (dom) {
      dom.removeEventListener('pointerdown', this.onPointerDown);
      dom.removeEventListener('wheel', this.onWheel);
    }
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.disposeGroup(this.rackGroup);
    this.renderer?.dispose();
    if (dom?.parentElement === this.host) {
      this.host.removeChild(dom);
    }
  }
}
