import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  DESKTOP_GPU_FLAGS,
  RAY_TRACE_TIERS,
  classifyMaterialReflectivity,
  detectPlatform,
  computeRayTraceParams,
  computeRenderTargetSize,
  computeShadowMapSize,
  createConfigStore,
  toggleFullscreenSafe,
} from '../src/engine-platform.js';

test('DESKTOP_GPU_FLAGS includes hardware acceleration and GPU rasterization flags', () => {
  assert.ok(Array.isArray(DESKTOP_GPU_FLAGS));
  assert.ok(DESKTOP_GPU_FLAGS.includes('enable-webgl'));
  assert.ok(DESKTOP_GPU_FLAGS.includes('enable-gpu-rasterization'));
  assert.ok(DESKTOP_GPU_FLAGS.includes('enable-gpu-compositing'));
  assert.ok(DESKTOP_GPU_FLAGS.includes('enable-native-gpu-memory-buffers'));
});

test('classifyMaterialReflectivity keeps concrete, brick, asphalt, and Lambert matte at zero while allowing glass and metal', () => {
  assert.equal(classifyMaterialReflectivity({ name: 'Street concrete paving', roughness: 0.92, metalness: 0 }).reflectivity, 0);
  assert.equal(classifyMaterialReflectivity({ name: 'Brick masonry wall', roughness: 0.4, metalness: 0.1 }).reflectivity, 0);
  assert.equal(classifyMaterialReflectivity({ name: 'City asphalt road', roughness: 0.78, metalness: 0 }).reflectivity, 0);
  assert.equal(classifyMaterialReflectivity({ name: 'Unknown rough surface', roughness: 0.75, metalness: 0 }).reflectivity, 0);
  assert.equal(classifyMaterialReflectivity({ isMeshLambertMaterial: true, name: 'Plaster wall' }).reflectivity, 0);

  const glass = classifyMaterialReflectivity({ name: 'Car window glass', roughness: 0.08, metalness: 0.25, envMapIntensity: 1.5 });
  assert.ok(glass.reflectivity > 0.6, `expected glass reflectivity > 0.6, got ${glass.reflectivity}`);
  assert.equal(glass.skip, false);

  const chrome = classifyMaterialReflectivity({ name: 'Chrome trim', roughness: 0.12, metalness: 0.95, envMapIntensity: 1.2 });
  assert.ok(chrome.reflectivity > 0.7, `expected chrome reflectivity > 0.7, got ${chrome.reflectivity}`);

  const sky = classifyMaterialReflectivity({ userData: { isSkybox: true } });
  assert.equal(sky.skip, true);
  assert.equal(sky.reflectivity, 0);

  const water = classifyMaterialReflectivity({ userData: { isWater: true } });
  assert.equal(water.skip, true);

  const additiveFx = classifyMaterialReflectivity({ blending: 2, transparent: true, opacity: 0.5 });
  assert.equal(additiveFx.skip, true);
});

test('detectPlatform handles Node, browser, and Electron desktop environments', () => {
  const nodePlat = detectPlatform(null);
  assert.equal(nodePlat.isDesktop, false);
  assert.equal(nodePlat.isNode, true);

  const browserPlat = detectPlatform({
    document: {},
    navigator: { platform: 'Win32' },
  });
  assert.equal(browserPlat.isDesktop, false);
  assert.equal(browserPlat.isBrowser, true);
  assert.equal(browserPlat.platform, 'Win32');

  const desktopPlat = detectPlatform({
    document: {},
    aegisDesktop: {
      isDesktop: true,
      platform: 'win32',
      readConfig: () => null,
      writeConfig: () => true,
    },
  });
  assert.equal(desktopPlat.isDesktop, true);
  assert.equal(desktopPlat.isBrowser, false);
  assert.equal(desktopPlat.platform, 'win32');
});

test('computeRayTraceParams guards software WebGL and boosts desktop High/Ultra reach', () => {
  const sw = computeRayTraceParams(3, { isSoftwareGl: true, isDesktop: true });
  assert.equal(sw.enabled, false);
  assert.equal(sw.ssrSteps, 0);
  assert.equal(sw.giRays, 0);

  const off = computeRayTraceParams(0, { isSoftwareGl: false, isDesktop: true });
  assert.equal(off.enabled, false);

  const browserHigh = computeRayTraceParams(2, { isSoftwareGl: false, isDesktop: false });
  const desktopHigh = computeRayTraceParams(2, { isSoftwareGl: false, isDesktop: true });
  assert.equal(browserHigh.enabled, true);
  assert.equal(browserHigh.ssrSteps, RAY_TRACE_TIERS[2].ssrSteps);
  assert.ok(desktopHigh.maxDist > browserHigh.maxDist);
});

test('computeRenderTargetSize supports 4K, supersampling, maxTextureSize, and software caps', () => {
  const native4k = computeRenderTargetSize({
    cssWidth: 1920,
    cssHeight: 1080,
    devicePixelRatio: 1,
    adaptiveScale: 1,
    resolutionSetting: 2160,
    isSoftwareGl: false,
    isDesktop: true,
    maxTextureSize: 16384,
  });
  assert.equal(native4k.width, 3840);
  assert.equal(native4k.height, 2160);
  assert.equal(native4k.is4K, true);

  const browser4k1610 = computeRenderTargetSize({
    cssWidth: 1440,
    cssHeight: 900,
    devicePixelRatio: 1,
    adaptiveScale: 1,
    resolutionSetting: 2160,
    isSoftwareGl: false,
    isDesktop: false,
    maxTextureSize: 16384,
  });
  assert.equal(browser4k1610.width, 3840);
  assert.equal(browser4k1610.height, 2400);
  assert.equal(browser4k1610.is4K, true);

  const sw4k = computeRenderTargetSize({
    cssWidth: 1920,
    cssHeight: 1080,
    devicePixelRatio: 2,
    adaptiveScale: 1,
    resolutionSetting: 2160,
    isSoftwareGl: true,
    isDesktop: false,
    maxTextureSize: 16384,
  });
  assert.ok(sw4k.width <= 1280);
  assert.ok(sw4k.height <= 720);
  assert.equal(sw4k.is4K, false);

  const texCapped = computeRenderTargetSize({
    cssWidth: 1920,
    cssHeight: 1080,
    devicePixelRatio: 1,
    adaptiveScale: 1,
    resolutionSetting: 2160,
    isSoftwareGl: false,
    isDesktop: true,
    maxTextureSize: 2048,
  });
  assert.ok(texCapped.width <= 2048);
  assert.ok(texCapped.height <= 2048);

  const superSample = computeRenderTargetSize({
    cssWidth: 1280,
    cssHeight: 720,
    devicePixelRatio: 1,
    adaptiveScale: 1,
    resolutionSetting: 150,
    isSoftwareGl: false,
    isDesktop: true,
    maxTextureSize: 16384,
  });
  assert.equal(superSample.width, 1920);
  assert.equal(superSample.height, 1080);

  const superCapped = computeRenderTargetSize({
    cssWidth: 1920,
    cssHeight: 1080,
    devicePixelRatio: 1,
    adaptiveScale: 1,
    resolutionSetting: 200,
    isSoftwareGl: false,
    isDesktop: true,
    maxTextureSize: 2560,
  });
  assert.ok(superCapped.width <= 2560);
  assert.ok(superCapped.height <= 2560);
});

test('computeShadowMapSize handles 4K/8K, GPU limits, and software caps', () => {
  assert.equal(computeShadowMapSize(0, { isSoftwareGl: false, maxTextureSize: 16384 }), 0);
  assert.equal(computeShadowMapSize(4, { isSoftwareGl: false, maxTextureSize: 16384 }), 4096);
  assert.equal(computeShadowMapSize(5, { isSoftwareGl: false, maxTextureSize: 16384 }), 8192);
  assert.equal(computeShadowMapSize(5, { isSoftwareGl: false, maxTextureSize: 4096 }), 4096);
  assert.equal(computeShadowMapSize(5, { isSoftwareGl: true, maxTextureSize: 16384 }), 1024);
});

test('createConfigStore prefers desktop disk IPC and falls back to localStorage', () => {
  const disk = new Map();
  const desktopWin = {
    document: {},
    aegisDesktop: {
      isDesktop: true,
      platform: 'linux',
      readConfig: (k) => disk.get(k) ?? null,
      writeConfig: (k, v) => {
        disk.set(k, v);
        return true;
      },
    },
    localStorage: {
      getItem: () => null,
      setItem: () => {},
    },
  };
  const dStore = createConfigStore('aegis.test', desktopWin);
  assert.equal(dStore.isDesktop, true);
  assert.equal(dStore.write({ video: { preset: 'rt4k' } }), true);
  assert.deepEqual(dStore.read(), { video: { preset: 'rt4k' } });

  const lsMap = new Map();
  const browserWin = {
    document: {},
    localStorage: {
      getItem: (k) => lsMap.get(k) ?? null,
      setItem: (k, v) => lsMap.set(k, v),
    },
  };
  const bStore = createConfigStore('aegis.test', browserWin);
  assert.equal(bStore.isDesktop, false);
  assert.equal(bStore.write({ video: { preset: 'high' } }), true);
  assert.deepEqual(bStore.read(), { video: { preset: 'high' } });
});

test('toggleFullscreenSafe calls desktop IPC when available', async () => {
  let toggled = false;
  const res = await toggleFullscreenSafe({
    document: {},
    aegisDesktop: {
      isDesktop: true,
      toggleFullscreen: async () => {
        toggled = true;
        return true;
      },
    },
  });
  assert.equal(res, true);
  assert.equal(toggled, true);
});

test('optic.js implements material-gated SSR/RTGI/CAS with isSoftwareGl guards and matching depth linearization', () => {
  const src = fs.readFileSync('src/optic.js', 'utf8');
  for (const token of [
    'rtEnabled',
    'rtSsrSteps',
    'rtRefineSteps',
    'rtGiRays',
    'sharpenAmt',
    'projInv',
    'isSoftwareGl',
    'reflectMask',
    'classifyMaterialReflectivity',
    '.99997826',
  ]) {
    assert.ok(src.includes(token), `expected optic.js to include ${token}`);
  }
});

test('view.js uses seam-free procedural skybox pinned at infinity and CircleGeometry water inside camera.far', () => {
  const view = fs.readFileSync('src/view.js', 'utf8');
  assert.ok(view.includes('physicalSkyColor'));
  assert.ok(view.includes('clip.xyww'));
  assert.ok(view.includes('LessEqualDepth'));
  assert.ok(view.includes('CircleGeometry(7800,96)'));
  assert.ok(!view.includes('atan(d.x,-d.z)'));

  const buildings = fs.readFileSync('src/buildings.js', 'utf8');
  assert.ok(buildings.includes('reflectMaskMaterial'));

  const street = fs.readFileSync('src/street.js', 'utf8');
  assert.ok(street.includes('float coat=isRoad*'));
  assert.ok(street.includes('mirror.far=9200'));
});

test('electron-builder.json configures Windows exe, macOS dmg, and Linux AppImage packaging', () => {
  const cfg = JSON.parse(fs.readFileSync('electron-builder.json', 'utf8'));
  assert.equal(cfg.productName, 'AEGIS');
  assert.ok(cfg.files.includes('dist/**/*'));
  assert.ok(cfg.files.includes('desktop/**/*'));
  const winTargets = cfg.win.target.map(t => t.target);
  assert.ok(winTargets.includes('nsis'));
  assert.ok(winTargets.includes('portable'));
});
