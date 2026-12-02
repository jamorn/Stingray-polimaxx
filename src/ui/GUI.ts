/**
 * DebugGUI — lil-gui panel bound to the live config.
 */
import GUI from "lil-gui";
import type * as THREE from "three";
import { config, envSettings } from "../config";
import type { EnvironmentPreset } from "../types";
import type { OrbitInput } from "../controls/OrbitInput";

export interface GUIHandlers {
  onPresetChange: (preset: EnvironmentPreset) => void;
  onGridVisibilityChange: (visible: boolean) => void;
  onBodyStructureChange: () => void;
  onBodyColorChange: (color: string) => void;
  onEyeColorChange: (color: string) => void;
  onTailColorChange: (color: string) => void;
  /** Re-applies eye + tail emissive intensity from config. */
  onGlowChange: () => void;
  /** Shows/hides the per-ray debug detection cones (Bat Echolocation). */
  onShowEchoConesChange: (visible: boolean) => void;
  /** Called when the user presses "Reset All" — after defaults are restored. */
  onReset: () => void;
}

/**
 * Live references the GUI needs to drive the camera and fog from sliders.
 * The camera state lives inside {@link OrbitInput}; the fog lives in the scene.
 * Both are passed in so the GUI can read/write the real objects instead of a
 * detached copy (which would drift out of sync with mouse/touch input).
 */
export interface GUIView {
  orbit: OrbitInput;
  fog: THREE.Fog;
}

/**
 * Builds the debug GUI. The panel starts closed to keep the scene clean.
 *
 * When `view` is supplied a "Camera & Fog" folder is added. Its sliders are
 * two-way synced: moving a slider writes to the real camera/fog, and the
 * caller re-displays them via `syncView()` while the user drags the scene.
 */
export function createGUI(handlers: GUIHandlers, view?: GUIView): GUI {
  const gui = new GUI({ title: "Polimaxx Stingray Swarm" });

  const envFolder = gui.addFolder("Environment Settings");
  envFolder
    .add(envSettings, "preset", ["Dark", "Daylight"] as const)
    .name("Mode Preset")
    .onChange((v: EnvironmentPreset) => handlers.onPresetChange(v));
  envFolder
    .add(envSettings, "showGrid")
    .name("Show Grid")
    .onChange((v: boolean) => {
      handlers.onGridVisibilityChange(v);
    });

  // --- Camera & Fog (only when live references are provided) ---
  if (view) {
    const { orbit, fog } = view;
    const camFolder = gui.addFolder("Camera & Fog");

    camFolder
      .add(orbit.orbitRotation, "x", -Math.PI / 2 + 0.1, Math.PI / 2 - 0.1, 0.01)
      .name("Camera Pitch")
      .onChange(() => orbit.updateCamera());
    camFolder
      .add(orbit.orbitRotation, "y", -Math.PI, Math.PI, 0.01)
      .name("Camera Yaw")
      .onChange(() => orbit.updateCamera());
    camFolder
      .add(orbit, "zoom", 30, 600, 1)
      .name("Zoom")
      .onChange(() => orbit.updateCamera());
    camFolder
      .add(fog, "near", 0, 300, 1)
      .name("Fog Near")
      // Guard so near can never cross far (which would break the depth cue).
      .onChange((v: number) => {
        fog.near = v;
        envSettings.fogNear = v;
        if (fog.near >= fog.far) {
          fog.far = fog.near + 1;
          envSettings.fogFar = fog.far;
        }
      });
    camFolder
      .add(fog, "far", 50, 800, 1)
      .name("Fog Far")
      .onChange((v: number) => {
        fog.far = v;
        envSettings.fogFar = v;
        if (fog.far <= fog.near) {
          fog.near = fog.far - 1;
          envSettings.fogNear = fog.near;
        }
      });
  }

  const motionFolder = gui.addFolder("Stingray Motion");
  motionFolder.add(config, "flapSpeed", 0.1, 2.0).name("Flap Speed");
  motionFolder.add(config, "flapStrength", 0.1, 2.0).name("Flap Strength");
  motionFolder.add(config, "verticalSpread", 0, 1.0, 0.01).name("Climb / Dive");
  motionFolder
    .add(config, "spawnHeadingBias", 0, 1, 0.01)
    .name("Inward Bias (spawn)")
    .onChange(() => handlers.onBodyStructureChange());

  // --- Bat Echolocation (forward-sensing reciprocal avoidance) ---
  const echoFolder = gui.addFolder("Bat Echolocation");
  echoFolder.add(config, "enableBatEcholocation").name("Enable");
  echoFolder
    .add(config, "echolocationConeAngle", 0.15, Math.PI, 0.01)
    .name("Cone Angle (rad)");
  echoFolder
    .add(config, "echolocationRange", 5, 80, 1)
    .name("Detection Range");
  echoFolder
    .add(config, "echolocationStrength", 0, 0.3, 0.001)
    .name("Avoid Strength");
  echoFolder
    .add(config, "showEchoCones")
    .name("Show Cones")
    .onChange((v: boolean) => handlers.onShowEchoConesChange(v));

  const bodyFolder = gui.addFolder("Body Structure");
  bodyFolder
    .add(config, "bodyDepth", 0.1, 1.0)
    .name("Center Thickness")
    .onChange(() => handlers.onBodyStructureChange());
  bodyFolder
    .add(config, "wingTaper", 0.05, 1.0)
    .name("Wing Taper (Slope)")
    .onChange(() => handlers.onBodyStructureChange());
  bodyFolder
    .add(config, "segmentCount", 0, 8, 1)
    .name("Body Segments")
    .onChange(() => handlers.onBodyStructureChange());
  bodyFolder
    .add(config, "segmentBulge", 0, 0.3, 0.01)
    .name("Segment Bulge")
    .onChange(() => handlers.onBodyStructureChange());
  bodyFolder
    .add(config, "tailLength", 1.0, 10.0, 0.1)
    .name("Tail Length")
    .onChange(() => handlers.onBodyStructureChange());

  const colorFolder = gui.addFolder("Stingray Appearance");
  colorFolder
    .addColor(config, "baseColor")
    .name("Body Color")
    .onChange((v: string) => handlers.onBodyColorChange(v));
  colorFolder
    .addColor(config, "eyeColor")
    .name("Eye Color")
    .onChange((v: string) => handlers.onEyeColorChange(v));
  colorFolder
    .addColor(config, "tailColor")
    .name("Tail Color")
    .onChange((v: string) => handlers.onTailColorChange(v));

  const glowFolder = gui.addFolder("Neon Glow (Night)");
  glowFolder
    .add(config, "eyeGlow", 0, 5, 0.05)
    .name("Eye Glow")
    .onChange(() => handlers.onGlowChange());
  glowFolder
    .add(config, "tailGlow", 0, 5, 0.05)
    .name("Tail Glow")
    .onChange(() => handlers.onGlowChange());
  glowFolder
    .add(config, "bodyGlow", 0, 3, 0.05)
    .name("Body Glow")
    .onChange(() => handlers.onGlowChange());
  glowFolder
    .add(config, "artworkGlow", 0, 3, 0.05)
    .name("Artwork Glow")
    .onChange(() => handlers.onGlowChange());

  // --- Actions — restores every value to its initial state ---
  const actions = {
    resetAll: () => handlers.onReset(),
  };
  gui.add(actions, "resetAll").name("⟲ Reset All");

  gui.close();
  return gui;
}
