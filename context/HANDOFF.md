# Handoff: hand, writing arm, pets, boats, toys (branch feat/hand-arm-pets)

Read after README.md. This is the state at the end of the session of 2026-12-08.

## What shipped on this branch

Ten new templates, all through the existing server-repriced path (id + cfg rebuilt on the server, ranges clamped, closed manifold meshes, bed 220 x 220 x 250 or manual quote; the browser price is ignored). They get from price, key numbers and posters from the product pipeline with no extra edit (`productData.ts` reads `TEMPLATES`; `precompute-meshes.ts` and `posters.ts` run in prebuild).

| id | shop category | fields |
| --- | --- | --- |
| `robot-hand` | robotics (Advanced on /robotics) | size 120-190, seg 2/3, thumb left/right |
| `writing-arm` | robotics (Advanced) | reach 120-200, pen 10/11/12, lift bool |
| `hamster-house` | pets | l, w, h, door, vents |
| `treat-ball` | pets | d 70-105, hole 8-16, vents 4/6/8 |
| `hamster-wheel` | pets | d 100-140, width 30-45, base holes/plain |
| `rc-boat-hull` | boats | style deepv/cat, len 150-340, beam, battery s/m/l, split one/two |
| `paddle-boat` | boats | len 90-160, paddles 4/6/8 |
| `desk-catapult` | toys-hobby | arm 80-150, w 50-90 |
| `gear-spinner` | toys-hobby | d 92-106, teeth 12/16/20, thick, weights, second |
| `marble-run` | toys-hobby | style straight/zigzag, len, slope, marble 12/16 |

Also: shop categories Pets and Boats (`catalog.ts`); a "Watch it move" demo section on /shop (`ShopDemos.tsx`, ids in `SHOP_DEMOS`); the writing arm demo on /robotics; a link from the Hobby (RC) level on /robotics to `/shop?cat=boats`. Demos (animation only, tap to load, one live WebGL context): `writer`, `wheel`, `treatball`, `boat`, `catapult`, `spinner`, `marble` in `HobbyWriter/HobbyPets/HobbyWater/HobbyToys.tsx`. `MAX_GROUPED` raised to 60 (robot-hand needs 54, gear-spinner 51; `templates.test.ts` checks every config). The npm test timeout is 240 s because the template sweeps got slower.

Home hero: the quad demo is drawn with `bare` (no floor disc, no contact shadow).

## Hidden on purpose

One flag: `HIDDEN_KITS` in `src/lib/catalog.ts`. `shopCat()` returns null for these ids, so `shopVisible()` drops them from /shop, /drones, /robotics, product pages (`generateStaticParams`), the sitemap and card lists (`VISIBLE_KIT_METAS` in `kitMeta.ts`). Nothing is deleted: old carts and orders still resolve them, `kits.test.ts` still checks them. Delete an id from the set to bring a kit back. Reason: the owner wants the public site to show only our own designs; these nine are other people's designs (credited upstream): `rc-car`, `open-rc-car`, `car-robot`, `desk-pet` (Sesame), `stack-chan`, `so101-arm`, `robot-dog`, `humanoid-biped`, `pocket-drone`. `/credits` lists a kit only while it is visible, so it is empty now. Bought electronics stay as components with datasheet links. The Orrery app (`orrery.ts`) does not list products, so nothing to change there; `/.well-known/orrery-app.json`, `/sso` and `/mcp` were not touched.

The demos for `pet`, `biped`, `quadruped`, `arm` stay (generic procedural animations) with notes saying our own version is planned.

## Own designs still to build (then un-hide or replace)

1. Quadruped (replaces robot-dog; the old one looked good, aim for that quality).
2. Small biped humanoid.
3. Six-axis arm (replaces SO-101).
4. Desk pet (replaces Sesame / Stack-chan).
5. Pocket drone (replaces the third-party pocket FPV kit).
Also own RC car / car-robot if the owner wants wheeled kits back. Build each in the kit system (`src/lib/kits/*`), with an assembly blueprint, a demo and tests; do not re-add a credited design.

## Autoplay and layout (done)

`HobbyDemo.tsx`: a tile starts when it scrolls into view (after requestIdleCallback), is unmounted when it leaves, at most 4 stay live (the oldest off-screen one goes first), pauses on a hidden tab, still pose with reduced motion, Pause button on every tile. Scrolling /robotics fully up and down twice peaked at 3 canvases with no console errors or context-lost events. /drones and /robotics now read: demos, kits, parts, electronics, CTAs. /shop has the demo section (`ShopDemos`) and a Demos chip.

## Not verified

- Only desk pet, rover, writing arm, hand, treat ball, boat and catapult were looked at (phone width, dark mode). Wheel, gear spinner and marble run, and the 1440 px layout, were not screenshotted; the boat water edge is soft and blobby.
- One full `npm test` run was started; its summary was still pending when this was written (the two kit tests that needed HIDDEN_KITS were fixed and pass).

## Known weak spots

- `hamster-house` is an oval, not rounded box corners (CSG failed on box plus cylinder corners). `treat-ball` press fit is a friction bead, untested on a printer. `hamster-wheel` is capped at 140 mm: dwarf hamsters only, the card says so; larger needs a manual quote or a split drum. No bearing retention (glue).
- `robot-hand`: all four fingers share one length; tendon channel is an open groove, not a through slot.
- `rc-boat-hull`: one piece is limited to 190 mm (a 195 mm hull hung the CSG); the stepped-V, motor cradle and rudder bracket are approximate. `gear-spinner` d range 92-106 only. `marble-run` zigzag connectors are on the same end.
- Boat wake is a coarse 56-cell grid; the catapult cup flips fast during the throw.
- Copy rules held: no food-safe, pet-safe or waterproof claims; PETG suggested, check for gnawing, seal boats and check buoyancy.

## Owner data still needed

Real prices and rates (placeholders today), a test print of each new template (hole sizes are typical, not from datasheets), photos, `marketLinks`, business details (see OWNER-CHECKLIST), AI/Meshy/Resend keys.

## How to run the checks

```bash
./node_modules/.bin/tsc --noEmit -p .
./node_modules/.bin/eslint src scripts        # 0 errors (about 100 existing warnings)
node --test src/lib/templates.test.ts          # then templates.extremes / templates.random / templates.pets / templates.water, one file at a time (CSG is slow)
npm test                                       # one run, nothing else heavy running
npm run build                                  # no other next build or next start on the folder; webpack if Turbopack fails: npx next build --webpack
PORT=3250 npm start                            # then look at /shop, /robotics, /drones, one new card each and every new demo
```

Run one heavy job at a time; the Mac gets loaded fast.

## Rule

Merge and deploy tested work, then verify it live (the owner has delegated merge, push and deploy of tested work; accounts, secrets and spend still need him).
