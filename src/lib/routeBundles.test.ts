// RoutePages is a 'use client' module shared by /build, /ai and /draw: a client module is shipped whole, so one static
// import of a heavy component (ShopOrder pulls three + three-bvh-csg) lands in every one of those routes' first load.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

test('RoutePages only statically imports next/dynamic and next/navigation', () => {
  const src = readFileSync(new URL('../components/RoutePages.tsx', import.meta.url), 'utf8');
  const froms = [...src.matchAll(/^import[^;]*?from\s+'([^']+)'/gm)].map((m) => m[1]);
  assert.deepEqual(froms.sort(), ['next/dynamic', 'next/navigation']);
});

test('UploadForm (/quote) and ModelWithBlueprint load ModelViewer, and three with it, only through next/dynamic', () => {
  for (const f of ['UploadForm', 'ModelWithBlueprint']) {
    const src = readFileSync(new URL(`../components/${f}.tsx`, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /^import[^;]*from\s+'\.\/ModelViewer'/m);
  }
  const src = readFileSync(new URL('../components/ModelWithBlueprint.tsx', import.meta.url), 'utf8');
  assert.match(src, /dynamic\(\(\) => import\('\.\/ModelViewer'\)/);
});

test('ModelPlayground (/playground) imports nothing that statically pulls three', () => {
  const src = readFileSync(new URL('../components/ModelPlayground.tsx', import.meta.url), 'utf8');
  const froms = [...src.matchAll(/^import[^;]*?from\s+'([^']+)'/gm)].map((m) => m[1]);
  for (const heavy of ['three', '@react-three/fiber', '@react-three/drei', './PrintMaterial', './ModelViewer', '@/lib/shopProducts', '@/lib/playground', '@/lib/buildOffThread']) {
    assert.ok(!froms.includes(heavy), heavy);
  }
});

// the static import graph of a route's entry files (type-only imports and import() calls are not followed) must never reach three,
// the CSG or the modules that build meshes
function heavyReached(entries: string[]) {
  const src = fileURLToPath(new URL('..', import.meta.url));
  const heavyPkg = /^(three($|\/)|three-bvh-csg|three-stdlib|@react-three\/)/;
  const heavyFile = /^(lib\/(templates|playground|kits|shopProducts|partModels|assemblyBlueprint)\.ts|lib\/kits\/|components\/(PrintMaterial|KitShop|TemplateShop|ExamplePreview|ModelViewer|WebGLCanvas)\.tsx$)/;
  const seen = new Set<string>();
  const bad: string[] = [];
  const walk = (file: string, client = false) => {
    const rel = relative(src, file);
    const code = readFileSync(file, 'utf8');
    client ||= /^['"]use client['"]/m.test(code);
    const key = client ? `${rel}#client` : rel; // a file seen from a server parent is walked again when a client module reaches it
    if (seen.has(key)) return;
    seen.add(key);
    if (heavyFile.test(rel)) { bad.push(rel); return; }
    // runs on the server at build time, never in a client bundle; but a 'use client' module importing it would ship it (and fs, three) to the browser
    if (/^\/\/ SERVER ONLY/m.test(code)) { if (client) bad.push(`${rel} (SERVER ONLY, imported from a client module)`); return; }
    for (const m of code.matchAll(/^(?:import|export)\s+(?!type\b)[^;]*?from\s+'([^']+)'|^import\s+'([^']+)'/gm)) {
      const spec = m[1] ?? m[2];
      if (heavyPkg.test(spec)) { bad.push(`${spec} (from ${rel})`); continue; }
      const base = spec.startsWith('@/') ? join(src, spec.slice(2)) : spec.startsWith('.') ? resolve(dirname(file), spec) : null;
      const hit = base && ['', '.ts', '.tsx', '/index.ts'].map((e) => base + e).find((c) => existsSync(c) && statSync(c).isFile());
      if (hit) walk(hit, client);
    }
  };
  for (const f of entries) walk(join(src, f));
  return { bad, seen: new Set([...seen].map((x) => x.replace(/#client$/, ''))) };
}

test('/shop static import graph never reaches three, the CSG or a mesh builder', () => {
  const { bad, seen } = heavyReached(['app/page.tsx', 'app/shop/page.tsx', ...['ShopRoute', 'ShopOrder', 'ShopCards', 'ShopParts', 'MotorShelf', 'HomeShop', 'CompleteBuilds', 'KitHero', 'HeroPart'].map((f) => `components/${f}.tsx`)]); // HeroPart (the home hero): three loads only via its next/dynamic
  assert.deepEqual(bad, []);
  assert.ok(seen.size > 8, 'the walk found the graph');
});

test('/drones and /robotics static import graphs never reach three, the CSG or a mesh builder', () => {
  const { bad, seen } = heavyReached(['app/drones/page.tsx', 'app/robotics/page.tsx', 'components/HobbyPage.tsx', 'components/HobbyDemo.tsx']);
  assert.deepEqual(bad, []);
  const demo = readFileSync(new URL('../components/HobbyDemo.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(demo, /^import[^;]*from\s+'\.\/HobbyScene'/m); // the animation (three) loads only on tap, via next/dynamic
  assert.match(demo, /dynamic\(\(\) => import\('\.\/HobbyScene'\)/);
  assert.ok(seen.size > 8, 'the walk found the graph');
  // and once tapped, no runtime download either: drei's Environment fetches an HDR from a CDN when given preset/files, so the
  // demos light with local Lightformers only
  for (const f of ['HobbyScene', 'HobbyKit', 'HobbyDrones', 'HobbyRobots', 'HobbyWriter', 'HobbyPets', 'HobbyWater', 'HobbyToys']) {
    const src = readFileSync(new URL(`../components/${f}.tsx`, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /\b(preset|files|path)=|https?:\/\/|useGLTF|useTexture|TextureLoader|\.hdr\b/, f);
  }
});

// the layout loads CartDrawer on every page, so it counts too
test('/cart (page, drawer, thumbnails) first load never reaches three, the CSG or a mesh builder', () => {
  const { bad, seen } = heavyReached(['app/cart/page.tsx', 'components/CartPage.tsx', 'components/CartDrawer.tsx', 'components/CartThumb.tsx']);
  assert.deepEqual(bad, []);
  assert.ok(seen.size > 8, 'the walk found the graph');
});

// the AI panels are lazy: no AI or three code in the first load of /, /shop or /cart, and product pages and the builder load them through next/dynamic only
test('AI customise panels load only through next/dynamic', () => {
  for (const [f, mod] of [['Playground', './AiChat'], ['TemplateShop', './AiConfigPanel'], ['KitShop', './AiConfigPanel']] as const) {
    const src = readFileSync(new URL(`../components/${f}.tsx`, import.meta.url), 'utf8');
    assert.doesNotMatch(src, new RegExp(`^import[^;]*from\\s+'${mod.replace('.', '\\.')}'`, 'm'), f);
    assert.match(src, new RegExp(`import\\('${mod.replace('.', '\\.')}'\\)`), f);
  }
  const { bad } = heavyReached(['ShopRoute', 'ShopOrder', 'ShopCards', 'ShopParts', 'MotorShelf', 'HomeShop', 'CompleteBuilds', 'KitHero'].map((f) => `components/${f}.tsx`));
  assert.deepEqual(bad, []);
});

// Prerender (next build, static generation of /shop/[id], /shop/part/[id], /blueprint/[id]) must never run the CSG: it timed out
// the Vercel build on 2 cores. Meshes are built in a worker after mount; server code and render bodies only read cheap metadata.
test('no server page or product-page component builds a mesh while rendering', () => {
  const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const builders = /\b(buildMesh|templateMesh|partMesh|partBlueprint|meshOf|specOf|kitPartMesh)\(/;
  for (const f of ['app/shop/[id]/page.tsx', 'app/shop/part/[id]/page.tsx', 'app/blueprint/[id]/page.tsx', 'app/page.tsx', 'app/shop/page.tsx', 'app/drones/page.tsx', 'app/robotics/page.tsx', 'components/HobbyPage.tsx', 'app/playground/page.tsx', 'components/ProductDetail.tsx', 'components/ShopItem.tsx', 'components/PartDetail.tsx', 'components/ExampleBlueprint.tsx']) {
    assert.doesNotMatch(read(f), builders, f);
  }
  const tpl = read('components/TemplateShop.tsx');
  assert.doesNotMatch(tpl, /useMemo\(\(\) => compute\(/); // the configurator's mesh comes from buildOffThread in an effect
  assert.doesNotMatch(tpl, /\btemplateMesh\b/);
  assert.match(tpl, /buildOffThread\(shapes, true\)/);
});

// Google sign-in is server-only and scoped to the admin pages: next-auth must never reach the public routes' static import graphs
test('next-auth stays out of the home, shop and cart bundles and the root layout', () => {
  const entries = ['components/ContactFields.tsx', 'components/CartPage.tsx', 'app/page.tsx', 'app/layout.tsx', 'app/shop/page.tsx', 'app/drones/page.tsx', 'app/robotics/page.tsx', 'components/Navbar.tsx', ...['ShopRoute', 'ShopOrder', 'HomeShop', 'CartDrawer'].map((f) => `components/${f}.tsx`)];
  const src = fileURLToPath(new URL('..', import.meta.url));
  const seen = new Set<string>();
  const walk = (file: string) => {
    const rel = relative(src, file);
    if (seen.has(rel)) return;
    seen.add(rel);
    assert.ok(!/(^|\/)(auth\.ts|AdminAccess\.tsx|lib\/adminAuth\.ts)$/.test(rel), `${rel} is reachable from a public entry`);
    const code = readFileSync(file, 'utf8');
    for (const m of code.matchAll(/^(?:import|export)\s+(?!type\b)[^;]*?from\s+'([^']+)'|^import\s+'([^']+)'/gm)) {
      const spec = m[1] ?? m[2];
      assert.ok(!/^(next-auth|@auth\/)/.test(spec), `${spec} imported from ${rel}`);
      const base = spec.startsWith('@/') ? join(src, spec.slice(2)) : spec.startsWith('.') ? resolve(dirname(file), spec) : null;
      const hit = base && ['', '.ts', '.tsx', '/index.ts'].map((e) => base + e).find((c) => existsSync(c) && statSync(c).isFile());
      if (hit) walk(hit);
    }
  };
  for (const f of entries) if (existsSync(join(src, f))) walk(join(src, f));
  assert.ok(seen.size > 20, 'the walk found the graph');
});

// /drones and /robotics: the hero kit (three) loads only through KitHero's next/dynamic, and the landing graphs never reach three statically
test('/drones and /robotics static graphs never reach three, the CSG or a mesh builder', () => {
  const { bad, seen } = heavyReached(['app/drones/page.tsx', 'app/robotics/page.tsx']);
  assert.deepEqual(bad, []);
  assert.ok(seen.size > 3, 'the walk found the graph');
  const src = readFileSync(new URL('../components/KitHero.tsx', import.meta.url), 'utf8');
  assert.match(src, /dynamic\(\(\) => import\('\.\/ProductDetail'\)/);
});
