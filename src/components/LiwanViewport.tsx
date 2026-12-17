import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Layers,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Sun,
  Wind,
  X,
} from 'lucide-react';
import { LIWAN_PARTS } from '../data/liwanKnowledge';
import { buildLiwanModel, BuiltLiwanModel } from '../three/LiwanModelBuilder';
import { createEarthTerrainTexture } from '../three/proceduralTextures';
import {
  CameraPreset,
  LiwanConfig,
  PartId,
  RoomCount,
  SectionMode,
  StoriesCount,
  TOGGLEABLE_ELEMENTS,
  ToggleableElementId,
} from '../types/liwan';

interface LiwanViewportProps {
  config: LiwanConfig;
  onChange: (updater: (prev: LiwanConfig) => LiwanConfig) => void;
  selectedPartId: PartId | null;
  onSelectPart: (partId: PartId | null) => void;
  onReset: () => void;
}

const CAMERA_PRESETS: Record<CameraPreset, { label: string; pos: [number, number, number]; target: [number, number, number] }> = {
  hero: { label: 'מבט שלושת רבעים', pos: [14.5, 10.5, 16.5], target: [0, 2.1, 1.4] },
  facade: { label: 'חזית הקשתות', pos: [0, 3.6, 17.5], target: [0, 2.4, 1.5] },
  interior: { label: 'פנים הליוואן', pos: [0.4, 2.5, 5.8], target: [0, 2.2, -2.0] },
  top: { label: 'מבט תוכנית מלמעלה', pos: [0.01, 21.0, 2.5], target: [0, 0.5, 1.2] },
};

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const LiwanViewport: React.FC<LiwanViewportProps> = ({
  config,
  onChange,
  selectedPartId,
  onSelectPart,
  onReset,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [dockOpen, setDockOpen] = useState(true);
  const [dockTab, setDockTab] = useState<'sliders' | 'visibility'>('sliders');
  const [activePreset, setActivePreset] = useState<CameraPreset>('hero');
  const [webglLost, setWebglLost] = useState(false);

  // Mutable refs so React state updates never recreate the WebGLRenderer
  const configRef = useRef<LiwanConfig>(config);
  configRef.current = config;

  const onSelectPartRef = useRef(onSelectPart);
  onSelectPartRef.current = onSelectPart;

  const modelRef = useRef<BuiltLiwanModel | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const requestRenderRef = useRef<() => void>(() => {});
  const sectionPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(-1, 0, 0), 100));
  const sectionGuideRef = useRef<THREE.Group | null>(null);
  const cameraTransitionRef = useRef<{ active: boolean; pos: THREE.Vector3; target: THREE.Vector3 }>({
    active: false,
    pos: new THREE.Vector3(...CAMERA_PRESETS.hero.pos),
    target: new THREE.Vector3(...CAMERA_PRESETS.hero.target),
  });
  const currentExplodeRef = useRef(config.explode);
  const currentSectionPosRef = useRef(config.sectionPosition);

  // Initialize WebGL scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = container.clientWidth || 1200;
    const height = container.clientHeight || 680;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xeae6de);
    scene.fog = new THREE.FogExp2(0xeae6de, 0.011);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 160);
    camera.position.set(...CAMERA_PRESETS.hero.pos);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = configRef.current.sectionMode !== 'none';
    rendererRef.current = renderer;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const handleContextRestored = () => {
      setWebglLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // Procedural Studio Environment Map
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Natural Mediterranean earth terrain plateau
    const maxAnisoInit = renderer.capabilities.getMaxAnisotropy();
    const earthTex = createEarthTerrainTexture(maxAnisoInit);
    const groundGeo = new THREE.CircleGeometry(54, 48);
    const groundMat = new THREE.MeshStandardMaterial({
      map: earthTex,
      roughness: 0.96,
      metalness: 0.0,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = -0.01;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // 3-Point Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0xb89f7d, 0.85);
    scene.add(hemiLight);
    hemiLightRef.current = hemiLight;

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 65;
    sunLight.shadow.camera.left = -18;
    sunLight.shadow.camera.right = 18;
    sunLight.shadow.camera.top = 18;
    sunLight.shadow.camera.bottom = -18;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);
    scene.add(sunLight.target);
    sunLightRef.current = sunLight;

    const rimLight = new THREE.DirectionalLight(0xcbd5e1, 0.65);
    rimLight.position.set(-14, 10, -16);
    scene.add(rimLight);

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.hero.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 4.5;
    controls.maxDistance = 38;
    controls.update();
    controlsRef.current = controls;

    // Architectural Section Cut Guide Frame (shown only while a section cut is active)
    const sectionGuideGroup = new THREE.Group();
    sectionGuideGroup.visible = false;
    const guidePlaneGeo = new THREE.PlaneGeometry(1, 1);
    const guidePlaneMat = new THREE.MeshBasicMaterial({
      color: 0xb45309,
      transparent: true,
      opacity: 0.055,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const guideFill = new THREE.Mesh(guidePlaneGeo, guidePlaneMat);
    guideFill.castShadow = false;
    guideFill.receiveShadow = false;

    const guideEdgesGeo = new THREE.EdgesGeometry(guidePlaneGeo);
    const guideEdgesMat = new THREE.LineBasicMaterial({
      color: 0xb45309,
      transparent: true,
      opacity: 0.72,
    });
    const guideBorder = new THREE.LineSegments(guideEdgesGeo, guideEdgesMat);
    sectionGuideGroup.add(guideFill, guideBorder);
    scene.add(sectionGuideGroup);
    sectionGuideRef.current = sectionGuideGroup;

    // Build initial model
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const built = buildLiwanModel(configRef.current, maxAniso, sectionPlaneRef.current);
    scene.add(built.root);
    modelRef.current = built;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Coalesced On-Demand & Damped Render Loop
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const requestRender = () => {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        renderDirty = false;
        const delta = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        let needsMoreFrames = false;

        // Smooth explode layer damping
        const targetExplode = configRef.current.explode;
        if (Math.abs(currentExplodeRef.current - targetExplode) > 0.001) {
          currentExplodeRef.current = THREE.MathUtils.damp(currentExplodeRef.current, targetExplode, 7.5, delta);
          needsMoreFrames = true;
        } else {
          currentExplodeRef.current = targetExplode;
        }

        if (modelRef.current) {
          modelRef.current.layers.forEach((layer) => {
            layer.group.position.copy(layer.explodeOffset).multiplyScalar(currentExplodeRef.current);
          });

          const hasVisibleFountain =
            configRef.current.hasCourtyard && !configRef.current.hiddenElements.includes('fountain');
          if (hasVisibleFountain) {
            modelRef.current.updateWater(now * 0.001);
            needsMoreFrames = true;
          }

          // Smooth section position damping & plane placement
          const secMode = configRef.current.sectionMode;
          const targetSecPos = configRef.current.sectionPosition;
          if (Math.abs(currentSectionPosRef.current - targetSecPos) > 0.001) {
            currentSectionPosRef.current = THREE.MathUtils.damp(
              currentSectionPosRef.current,
              targetSecPos,
              9.5,
              delta
            );
            needsMoreFrames = true;
          } else {
            currentSectionPosRef.current = targetSecPos;
          }

          const guide = sectionGuideRef.current;
          if (secMode === 'none') {
            if (guide) guide.visible = false;
          } else {
            const { halfW, halfD, maxY, hasCourtyard } = modelRef.current.bounds;
            const posT = currentSectionPosRef.current;
            const spanZ = hasCourtyard ? halfD * 2 + 7.8 : halfD * 2 + 2.2;
            const centerZ = hasCourtyard ? 3.2 : 0;

            if (secMode === 'longitudinal') {
              const cutX = THREE.MathUtils.lerp(halfW + 0.8, -(halfW - 0.8), posT);
              sectionPlaneRef.current.set(new THREE.Vector3(-1, 0, 0), cutX);
              if (guide) {
                guide.visible = true;
                guide.position.set(cutX, maxY / 2 + 0.2, centerZ);
                guide.rotation.set(0, Math.PI / 2, 0);
                guide.scale.set(spanZ, maxY + 0.8, 1);
              }
            } else if (secMode === 'cross') {
              const cutZ = THREE.MathUtils.lerp(halfD + 0.6, -(halfD - 0.6), posT);
              sectionPlaneRef.current.set(new THREE.Vector3(0, 0, -1), cutZ);
              if (guide) {
                guide.visible = true;
                guide.position.set(0, maxY / 2 + 0.2, cutZ);
                guide.rotation.set(0, 0, 0);
                guide.scale.set(halfW * 2 + 3.2, maxY + 0.8, 1);
              }
            } else if (secMode === 'horizontal') {
              const cutY = THREE.MathUtils.lerp(maxY + 0.2, 0.9, posT);
              sectionPlaneRef.current.set(new THREE.Vector3(0, -1, 0), cutY);
              if (guide) {
                guide.visible = true;
                guide.position.set(0, cutY, centerZ);
                guide.rotation.set(-Math.PI / 2, 0, 0);
                guide.scale.set(halfW * 2 + 3.2, spanZ, 1);
              }
            }
          }
        }

        // Smooth camera preset transition
        if (cameraTransitionRef.current.active) {
          _targetPos.copy(cameraTransitionRef.current.pos);
          _targetLook.copy(cameraTransitionRef.current.target);
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 6.5, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 6.5, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 6.5, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 6.5, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 6.5, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 6.5, delta);

          if (camera.position.distanceTo(_targetPos) < 0.05 && controls.target.distanceTo(_targetLook) < 0.05) {
            cameraTransitionRef.current.active = false;
          } else {
            needsMoreFrames = true;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMoreFrames) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };
    requestRenderRef.current = requestRender;

    controls.addEventListener('start', () => {
      cameraTransitionRef.current.active = false;
    });
    controls.addEventListener('change', requestRender);

    // Raycast click-to-inspect (distinguish drag vs click)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      if (dist > 6 || !modelRef.current) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster
        .intersectObjects(modelRef.current.selectableMeshes, false)
        .filter((hit) => {
          let curr: THREE.Object3D | null = hit.object;
          while (curr) {
            if (!curr.visible) return false;
            curr = curr.parent;
          }
          return true;
        });

      if (hits.length > 0) {
        const hitPart = hits[0].object.userData.partId as PartId | undefined;
        if (hitPart) {
          onSelectPartRef.current(hitPart);
        }
      } else {
        onSelectPartRef.current(null);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // ResizeObserver for crisp viewport sizing
    const ro = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    ro.observe(container);

    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      if (modelRef.current) {
        scene.remove(modelRef.current.root);
        modelRef.current.dispose();
      }
      groundGeo.dispose();
      groundMat.dispose();
      earthTex.dispose();
      guidePlaneGeo.dispose();
      guidePlaneMat.dispose();
      guideEdgesGeo.dispose();
      guideEdgesMat.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  // Rebuild 3D geometry when structural parameters change
  useEffect(() => {
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    if (!scene || !renderer) return;

    if (modelRef.current) {
      scene.remove(modelRef.current.root);
      modelRef.current.dispose();
    }

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const built = buildLiwanModel(config, maxAniso, sectionPlaneRef.current);
    built.layers.forEach((layer) => {
      layer.group.position.copy(layer.explodeOffset).multiplyScalar(currentExplodeRef.current);
    });
    scene.add(built.root);
    modelRef.current = built;
    requestRenderRef.current();
  }, [
    config.roomsCount,
    config.storiesCount,
    config.vaultHeight,
    config.wallThickness,
    config.stoneFinish,
    config.archStyle,
    config.roofStyle,
    config.hasCourtyard,
    config.cutaway,
  ]);

  // Smoothly update explosion, airflow, section cut & selective visibility without rebuilding geometry
  useEffect(() => {
    const renderer = rendererRef.current;
    const activeSection = config.sectionMode !== 'none';
    if (renderer) {
      renderer.localClippingEnabled = activeSection;
    }

    if (modelRef.current) {
      modelRef.current.airflowGroup.visible = config.showAirflow;
      (Object.keys(modelRef.current.visibilityGroups) as ToggleableElementId[]).forEach((key) => {
        const isHidden = config.hiddenElements.includes(key);
        modelRef.current!.visibilityGroups[key].forEach((obj) => {
          obj.visible = !isHidden;
        });
      });

      modelRef.current.clippableMaterials.forEach(({ mat, defaultSide }) => {
        const desiredSide = activeSection && !config.cutaway ? THREE.DoubleSide : defaultSide;
        if (mat.side !== desiredSide) {
          mat.side = desiredSide;
          mat.needsUpdate = true;
        }
      });
    }
    requestRenderRef.current();
  }, [
    config.explode,
    config.showAirflow,
    config.hiddenElements,
    config.sectionMode,
    config.sectionPosition,
    config.cutaway,
  ]);

  // Update sun angle, sky atmosphere & interior lantern intensity live
  useEffect(() => {
    const sun = sunLightRef.current;
    const hemi = hemiLightRef.current;
    const scene = sceneRef.current;
    if (!sun || !hemi || !scene) return;

    // sunHour 7..19 mapped to solar elevation arc
    const t = (config.sunHour - 7) / 12; // 0 (morning) .. 0.5 (noon) .. 1 (dusk)
    const azimuth = -Math.PI * 0.65 + t * Math.PI * 1.3;
    const elevation = Math.sin(t * Math.PI) * 1.05 + 0.16;
    const radius = 28;

    sun.position.set(
      Math.sin(azimuth) * Math.cos(elevation) * radius,
      Math.sin(elevation) * radius,
      Math.cos(azimuth) * Math.cos(elevation) * radius
    );

    const warmth = Math.abs(t - 0.5) * 2; // 0 at noon, 1 at morning/dusk
    const skyColor = new THREE.Color().lerpColors(new THREE.Color(0xeae6de), new THREE.Color(0xdccbb8), warmth * 0.7);
    scene.background = skyColor;
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(skyColor);
    }

    sun.color.lerpColors(new THREE.Color(0xfff8ea), new THREE.Color(0xffb870), warmth * 0.8);
    sun.intensity = 1.45 + Math.sin(t * Math.PI) * 1.1;
    hemi.intensity = 0.55 + Math.sin(t * Math.PI) * 0.45;

    if (modelRef.current) {
      const dusk = config.sunHour >= 17 || config.sunHour <= 7.5;
      modelRef.current.interiorLights.forEach((pt) => {
        pt.intensity = dusk ? 6.5 : 1.2;
      });
    }

    requestRenderRef.current();
  }, [config.sunHour]);

  const handleCameraPreset = (preset: CameraPreset) => {
    setActivePreset(preset);
    const spec = CAMERA_PRESETS[preset];
    cameraTransitionRef.current = {
      active: true,
      pos: new THREE.Vector3(...spec.pos),
      target: new THREE.Vector3(...spec.target),
    };
    requestRenderRef.current();
  };

  const selectedPart = selectedPartId ? LIWAN_PARTS[selectedPartId] : null;
  const formattedHour = `${Math.floor(config.sunHour).toString().padStart(2, '0')}:${config.sunHour % 1 >= 0.5 ? '30' : '00'}`;

  return (
    <div className="space-y-4">
      <div className="relative w-full h-[560px] lg:h-[640px] overflow-hidden rounded-xl border border-[#DFD8CC] bg-[#EAE6DE]">
        {/* Isolated WebGL Container */}
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {webglLost && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#EAE6DE] p-6 text-center z-20">
            <div className="max-w-md space-y-3">
              <h3 className="text-xl font-bold text-[#1A1917]">תצוגת ה־WebGL הושהתה</h3>
              <p className="text-sm text-[#5E5A52]">
                הדפדפן שחרר את הקשר הגרפי. ניתן לרענן את העמוד כדי להפעיל מחדש את הדגם התלת־ממדי.
              </p>
            </div>
          </div>
        )}

        {/* Minimal Top-Right Corner Guide (Non-occluding) */}
        <div className="pointer-events-none absolute top-4 right-4 z-10 flex flex-col gap-1.5">
          <div className="pointer-events-auto inline-flex items-center gap-3 rounded-lg border border-[#D8D0C2] bg-[#F8F7F4]/95 px-3.5 py-2 text-xs text-[#3C3932] shadow-sm">
            <span className="font-semibold text-[#1A1917]">מודל תלת־ממדי אינטראקטיבי</span>
            <span aria-hidden="true" className="text-[#B5ADA0]">·</span>
            <span>גרור לסיבוב · גלגל לזום · לחץ על רכיב להסבר</span>
          </div>
        </div>

        {/* Camera Presets Bar (Top-Left, compact) */}
        <div className="absolute top-4 left-4 z-10 flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1 rounded-lg border border-[#D8D0C2] bg-[#F8F7F4]/95 p-1 shadow-sm">
            {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((presetKey) => (
              <button
                key={presetKey}
                type="button"
                onClick={() => handleCameraPreset(presetKey)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activePreset === presetKey
                    ? 'bg-[#1E3A5F] text-white'
                    : 'text-[#4A463E] hover:bg-[#EAE5DB]'
                }`}
              >
                <Camera className="h-3.5 w-3.5" />
                <span>{CAMERA_PRESETS[presetKey].label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Selected Architectural Component Inspector Card */}
        {selectedPart && (
          <div className="absolute bottom-4 right-4 z-20 w-[min(360px,90vw)] rounded-xl border border-[#D4CCB8] bg-[#F8F7F4]/98 p-4 shadow-lg transition-all">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-[#8C6239]">{selectedPart.layerOrder}</p>
                <h4 className="text-lg font-bold text-[#1A1917] leading-snug">{selectedPart.title}</h4>
                <p className="text-xs text-[#6B655B]">{selectedPart.arabicTerm}</p>
              </div>
              <button
                type="button"
                onClick={() => onSelectPart(null)}
                aria-label="סגור פרטי רכיב"
                className="rounded-md p-1.5 text-[#5E5A52] hover:bg-[#EAE5DB] hover:text-[#1A1917] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-[#2D2A25]">{selectedPart.summary}</p>
            <div className="mt-3 space-y-1.5 border-t border-[#E6E0D5] pt-2.5 text-xs text-[#5E5A52]">
              <p>
                <strong className="font-semibold text-[#1A1917]">חומרים ובנייה:</strong> {selectedPart.materials}
              </p>
              <p>
                <strong className="font-semibold text-[#1A1917]">תפקיד אקלימי:</strong> {selectedPart.climaticRole}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Centered Control Dock Directly Below the 3D Model */}
      <div className="mx-auto w-full max-w-[1040px]">
        <div className="rounded-xl border border-[#D4CCB8] bg-white p-4 shadow-sm">
          {/* Dock Mode Tabs + Collapse Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E0D5] pb-2.5">
            <div className="flex items-center gap-1 rounded-lg bg-[#EAE5DB] p-0.5">
              <button
                type="button"
                onClick={() => {
                  setDockTab('sliders');
                  setDockOpen(true);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  dockTab === 'sliders'
                    ? 'bg-[#1E3A5F] text-white'
                    : 'text-[#4A463E] hover:text-[#1A1917]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>סליידרים וממדים</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDockTab('visibility');
                  setDockOpen(true);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  dockTab === 'visibility'
                    ? 'bg-[#1E3A5F] text-white'
                    : 'text-[#4A463E] hover:text-[#1A1917]'
                }`}
              >
                <EyeOff className="h-3.5 w-3.5" />
                <span>
                  הסתרת אלמנטים
                  {config.hiddenElements.length > 0 ? ` (${config.hiddenElements.length} מוסתרים)` : ''}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CCB8] bg-white px-2.5 py-1 text-xs font-medium text-[#4A463E] hover:bg-[#EFECE6] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>איפוס ברירת מחדל</span>
              </button>
              <button
                type="button"
                onClick={() => setDockOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#D4CCB8] bg-[#F8F7F4] px-2.5 py-1 text-xs font-medium text-[#4A463E] hover:bg-[#EFECE6] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {dockOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                <span>{dockOpen ? 'צמצם' : 'הרחב'}</span>
              </button>
            </div>
          </div>

          {dockOpen && (
            <div className="pt-3.5">
              {dockTab === 'sliders' ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-center">
                    {/* Slider 1: Structural Explosion */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor="slider-explode" className="font-semibold text-[#1A1917] flex items-center gap-1.5">
                          <Layers className="h-3.5 w-3.5 text-[#1E3A5F]" />
                          <span>פירוק רכיבים</span>
                        </label>
                        <span className="font-mono-num text-[#1E3A5F] font-medium">
                          {Math.round(config.explode * 100)}%
                        </span>
                      </div>
                      <input
                        id="slider-explode"
                        type="range"
                        min={0}
                        max={1}
                        step={0.01}
                        value={config.explode}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          onChange((prev) => ({ ...prev, explode: val }));
                        }}
                        className="arch-slider w-full"
                      />
                    </div>

                    {/* Control 2: Stories Count (1 / 2) */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#1A1917]">מספר קומות</span>
                        <span className="font-mono-num text-[#1E3A5F] font-medium">
                          {config.storiesCount === 2 ? '2 קומות' : 'קומה 1'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#EAE5DB] p-0.5">
                        {([1, 2] as StoriesCount[]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => onChange((prev) => ({ ...prev, storiesCount: st }))}
                            className={`rounded-md py-1 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                              config.storiesCount === st
                                ? 'bg-[#1E3A5F] text-white'
                                : 'text-[#4A463E] hover:text-[#1A1917]'
                            }`}
                          >
                            {st === 1 ? 'קומה 1' : '2 קומות'}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Control 3: Room Count per floor (2 / 4 / 6) */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#1A1917]">חדרים בקומה</span>
                        <span className="font-mono-num text-[#1E3A5F] font-medium">{config.roomsCount} חדרים</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#EAE5DB] p-0.5">
                        {([2, 4, 6] as RoomCount[]).map((count) => (
                          <button
                            key={count}
                            type="button"
                            onClick={() => onChange((prev) => ({ ...prev, roomsCount: count }))}
                            className={`rounded-md py-1 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                              config.roomsCount === count
                                ? 'bg-[#1E3A5F] text-white'
                                : 'text-[#4A463E] hover:text-[#1A1917]'
                            }`}
                          >
                            {count} חד׳
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Slider 4: Vault Ceiling Height */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor="slider-height" className="font-semibold text-[#1A1917]">
                          גובה הקמרונות
                        </label>
                        <span className="font-mono-num text-[#1E3A5F] font-medium">
                          {config.vaultHeight.toFixed(1)} מ׳
                        </span>
                      </div>
                      <input
                        id="slider-height"
                        type="range"
                        min={3.4}
                        max={5.4}
                        step={0.1}
                        value={config.vaultHeight}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          onChange((prev) => ({ ...prev, vaultHeight: val }));
                        }}
                        className="arch-slider w-full"
                      />
                    </div>

                    {/* Slider 5: Sun Hour */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor="slider-sun" className="font-semibold text-[#1A1917] flex items-center gap-1.5">
                          <Sun className="h-3.5 w-3.5 text-[#8C6239]" />
                          <span>זווית השמש</span>
                        </label>
                        <span className="font-mono-num text-[#8C6239] font-medium">{formattedHour}</span>
                      </div>
                      <input
                        id="slider-sun"
                        type="range"
                        min={7}
                        max={19}
                        step={0.5}
                        value={config.sunHour}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          onChange((prev) => ({ ...prev, sunHour: val }));
                        }}
                        className="arch-slider w-full"
                      />
                    </div>
                  </div>

                  {/* Architectural Section Cut Strip */}
                  <div className="mt-3.5 border-t border-[#E6E0D5] pt-3">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1A1917] ml-1">
                          <Scissors className="h-3.5 w-3.5 text-[#8C6239]" />
                          <span>חתך אדריכלי במודל:</span>
                        </span>
                        {(
                          [
                            { id: 'none', label: 'מבנה שלם' },
                            { id: 'longitudinal', label: 'חתך אורך' },
                            { id: 'cross', label: 'חתך רוחב' },
                            { id: 'horizontal', label: 'חתך אופקי (מבט על)' },
                          ] as Array<{ id: SectionMode; label: string }>
                        ).map((sec) => (
                          <button
                            key={sec.id}
                            type="button"
                            onClick={() =>
                              onChange((prev) => ({
                                ...prev,
                                sectionMode: sec.id,
                                sectionPosition: sec.id !== 'none' && prev.sectionMode === 'none' ? 0.5 : prev.sectionPosition,
                              }))
                            }
                            className={`rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                              config.sectionMode === sec.id
                                ? 'border-[#8C6239] bg-[#8C6239] text-white'
                                : 'border-[#D4CCB8] bg-[#F8F7F4] text-[#3C3932] hover:bg-[#EFECE6]'
                            }`}
                          >
                            {sec.label}
                          </button>
                        ))}
                      </div>

                      {config.sectionMode !== 'none' && (
                        <div className="flex items-center gap-3 min-w-[230px] md:w-[300px]">
                          <label htmlFor="slider-section-pos" className="text-xs font-semibold text-[#8C6239] whitespace-nowrap shrink-0">
                            מיקום החתך
                          </label>
                          <input
                            id="slider-section-pos"
                            type="range"
                            min={0.05}
                            max={0.95}
                            step={0.01}
                            value={config.sectionPosition}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              onChange((prev) => ({ ...prev, sectionPosition: val }));
                            }}
                            className="arch-slider w-full"
                          />
                          <span className="font-mono-num text-xs font-medium text-[#8C6239] shrink-0">
                            {Math.round(config.sectionPosition * 100)}%
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Secondary Quick Toggles Row */}
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2 border-t border-[#E6E0D5] pt-3">
                    <button
                      type="button"
                      onClick={() => onChange((prev) => ({ ...prev, cutaway: !prev.cutaway }))}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        config.cutaway
                          ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                          : 'border-[#D4CCB8] bg-white text-[#3C3932] hover:bg-[#EFECE6]'
                      }`}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>שקיפות קירות לפנים המבנה</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onChange((prev) => ({ ...prev, showAirflow: !prev.showAirflow }))}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        config.showAirflow
                          ? 'border-[#0369A1] bg-[#0369A1] text-white'
                          : 'border-[#D4CCB8] bg-white text-[#3C3932] hover:bg-[#EFECE6]'
                      }`}
                    >
                      <Wind className="h-3.5 w-3.5" />
                      <span>הדמיית אוורור וקירור פסיבי</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onChange((prev) => ({ ...prev, hasCourtyard: !prev.hasCourtyard }))}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        config.hasCourtyard
                          ? 'border-[#1E3A5F] bg-[#EFECE6] text-[#1E3A5F]'
                          : 'border-[#D4CCB8] bg-white text-[#3C3932] hover:bg-[#EFECE6]'
                      }`}
                    >
                      <span>{config.hasCourtyard ? 'כולל חצר פנימית ומזרקה' : 'ללא חצר קדמית'}</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E5A52]">
                    <span>לחצו על כל אלמנט כדי להסתיר או להחזיר אותו במודל התלת־ממדי:</span>
                    {config.hiddenElements.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onChange((prev) => ({ ...prev, hiddenElements: [] }))}
                        className="font-semibold text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        הצג את כל האלמנטים
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {TOGGLEABLE_ELEMENTS.map((el) => {
                      const isHidden = config.hiddenElements.includes(el.id);
                      const disabledByNoCourtyard =
                        !config.hasCourtyard &&
                        (el.id === 'courtyard_walls' || el.id === 'vegetation' || el.id === 'fountain');
                      return (
                        <button
                          key={el.id}
                          type="button"
                          disabled={disabledByNoCourtyard}
                          onClick={() =>
                            onChange((prev) => {
                              const exists = prev.hiddenElements.includes(el.id);
                              return {
                                ...prev,
                                hiddenElements: exists
                                  ? prev.hiddenElements.filter((item) => item !== el.id)
                                  : [...prev.hiddenElements, el.id],
                              };
                            })
                          }
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            isHidden
                              ? 'border-[#C2A88B] bg-[#F1EAE0] text-[#78350F] line-through'
                              : 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                          }`}
                        >
                          {isHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          <span>{el.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
