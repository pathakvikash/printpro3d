// Parametric template definitions: pure data and config validation. No three.js, so the cart and the
// orders route can import it cheaply. The mesh builders live in templates.ts.

export type Cfg = Record<string, number | string | boolean>;
export type Field =
  | { key: string; label: string; type: 'range'; min: number; max: number; step: number; default: number; unit: string; help?: string }
  | { key: string; label: string; type: 'select'; options: { value: string; label: string }[]; default: string; help?: string }
  | { key: string; label: string; type: 'bool'; default: boolean; help?: string };
// owner fills these in; each entry is shown as an off-the-shelf alternative, not made by us
export type MarketLink = { label: string; url: string; checkedOn: string; priceBand?: string };

export type TemplateDef = {
  id: string;
  name: string;
  category: string;
  material: 'PLA' | 'PETG' | 'ABS' | 'TPU';
  colour: string; // suggested colour, shown as text
  blurb: string;
  fields: Field[];
  marketLinks: MarketLink[];
};

const sel = (key: string, label: string, options: [string, string][], dflt: string, help?: string): Field => ({
  key, label, type: 'select', options: options.map(([value, l]) => ({ value, label: l })), default: dflt, help,
});
const rng = (key: string, label: string, min: number, max: number, step: number, dflt: number, unit = 'mm', help?: string): Field => ({
  key, label, type: 'range', min, max, step, default: dflt, unit, help,
});
const bool = (key: string, label: string, dflt: boolean, help?: string): Field => ({ key, label, type: 'bool', default: dflt, help });

export const TEMPLATES: TemplateDef[] = [
  {
    id: 'enclosure-box', name: 'Enclosure box with lid', category: 'enclosure', material: 'PETG', colour: 'black or grey',
    blurb: 'A box and a matching lid for a PCB or small electronics. You set the inside size.',
    fields: [
      rng('l', 'Inner length', 40, 98, 1, 80), rng('w', 'Inner width', 30, 100, 1, 50), rng('h', 'Inner height', 15, 60, 1, 30),
      rng('wall', 'Wall thickness', 1.6, 3, 0.2, 2),
      sel('lid', 'Lid', [['slip', 'Slip-fit lid'], ['screw', 'Screw lid (4 x M3)']], 'slip'),
      bool('vents', 'Vent slots in the long sides', true),
    ],
    marketLinks: [],
  },
  {
    id: 'board-case', name: 'Raspberry Pi / Arduino case', category: 'enclosure', material: 'PETG', colour: 'black',
    blurb: 'A tray with standoffs for the mounting holes, an optional lid and a header slot.',
    fields: [
      sel('board', 'Board', [['pi4', 'Raspberry Pi 4 / 5'], ['zero', 'Raspberry Pi Zero'], ['uno', 'Arduino Uno']], 'pi4'),
      rng('wall', 'Wall thickness', 1.6, 3, 0.2, 2),
      bool('lid', 'Include a slip-fit lid', true),
      bool('slot', 'Header slot in one long wall', true),
      bool('vents', 'Vent slots in the lid', true),
    ],
    marketLinks: [],
  },
  {
    id: 'phone-stand-pro', name: 'Adjustable phone stand', category: 'gadget', material: 'PLA', colour: 'white or black',
    blurb: 'A stand sized to your phone (with its case) and the viewing angle you want.',
    fields: [
      rng('t', 'Phone thickness with case', 7, 15, 0.5, 9), rng('angle', 'Viewing angle from flat', 50, 75, 1, 65, 'deg'),
      rng('width', 'Stand width', 50, 100, 1, 70), bool('cable', 'Charging cable hole', true),
    ],
    marketLinks: [],
  },
  {
    id: 'cable-clip-pro', name: 'Cable clip', category: 'gadget', material: 'PETG', colour: 'black',
    blurb: 'Open clips on one pad. Press the cable in through the slot.',
    fields: [
      rng('d', 'Cable diameter', 3, 12, 0.5, 6), rng('slots', 'Number of clips', 1, 3, 1, 1, ''),
      sel('mount', 'Mount', [['adhesive', 'Adhesive pad (flat underside)'], ['screw', 'Two screw holes']], 'adhesive'),
    ],
    marketLinks: [],
  },
  {
    id: 'name-plate', name: 'Name plate / keychain blank', category: 'gadget', material: 'PLA', colour: 'any',
    blurb: 'A plain plate with a key-ring or screw hole. The name itself is not modelled.',
    fields: [
      rng('l', 'Length', 40, 120, 1, 70), rng('w', 'Width', 15, 40, 1, 25), rng('t', 'Thickness', 2, 5, 0.5, 3),
      sel('holes', 'Holes', [['ring', 'One key-ring hole'], ['screw', 'Two screw holes'], ['none', 'No holes']], 'ring'),
    ],
    marketLinks: [],
  },
  {
    id: 'spacer-set', name: 'Spacer / standoff set', category: 'robotics', material: 'PETG', colour: 'any',
    blurb: 'Plain round spacers with a clearance hole for the screw size you pick.',
    fields: [
      sel('screw', 'Screw size', [['M2', 'M2'], ['M2.5', 'M2.5'], ['M3', 'M3'], ['M4', 'M4']], 'M3'),
      rng('od', 'Outer diameter', 4, 12, 0.5, 6), rng('len', 'Length', 2, 40, 1, 10), rng('count', 'Spacers in the set', 1, 12, 1, 6, ''),
    ],
    marketLinks: [],
  },
  {
    id: 'motor-mount', name: 'Motor mount', category: 'robotics', material: 'PETG', colour: 'black',
    blurb: 'A cradle for N20 and TT gear motors, or a plate for 16 mm square or 16 x 19 mm brushless motor patterns.',
    fields: [
      sel('motor', 'Motor', [['n20', 'N20 gear motor'], ['tt', 'TT gear motor'], ['16x16', 'Brushless 16 x 16 mm (M3)'], ['16x19', 'Brushless 16 x 19 mm (M3)']], 'n20'),
      rng('base', 'Base thickness', 3, 6, 0.5, 4),
    ],
    marketLinks: [],
  },
  {
    id: 'motor-wheel', name: 'Wheel for N20 / TT motors', category: 'robotics', material: 'TPU', colour: 'black',
    blurb: 'A flat-tread wheel with a round bore and optional lightening holes.',
    fields: [
      sel('shaft', 'Motor shaft', [['n20', 'N20 (3 mm)'], ['tt', 'TT (5.4 mm)']], 'tt'),
      rng('d', 'Diameter', 30, 80, 1, 65), rng('width', 'Width', 8, 30, 1, 20),
      sel('light', 'Lightening holes', [['0', 'None'], ['5', '5 holes'], ['6', '6 holes']], '5'),
    ],
    marketLinks: [],
  },
  {
    id: 'grid-bin', name: 'Grid storage bin (42 mm module)', category: 'gadget', material: 'PLA', colour: 'any',
    blurb: 'A storage bin sized in 42 mm grid units, with a simple stepped base that drops into the bin below. Not certified Gridfinity: check fit on your baseplate.',
    fields: [
      rng('ux', 'Units along X', 1, 4, 1, 2, '', '42 mm per unit'), rng('uy', 'Units along Y', 1, 4, 1, 2, '', '42 mm per unit'),
      rng('hu', 'Height in units', 2, 6, 1, 3, '', '7 mm per unit'), rng('wall', 'Wall thickness', 1.2, 2, 0.2, 1.2),
      rng('div', 'Dividers', 0, 3, 1, 0, ''), bool('label', 'Label tab on the front wall', false),
    ],
    marketLinks: [],
  },
  {
    id: 'drone-camera-mount', name: 'Drone camera mount (TPU-friendly)', category: 'drone', material: 'TPU', colour: 'black',
    blurb: 'A base plate with four 3.2 mm (M3) holes on a square pattern and two cheeks that hold an FPV camera at a tilt. Camera sizes and hole patterns are typical (smaller stacks often use M2): check your camera and frame.',
    fields: [
      sel('cam', 'Camera width', [['14', '14 mm (micro)'], ['19', '19 mm'], ['20', '20 mm']], '19'),
      rng('tilt', 'Tilt angle', 0, 40, 1, 25, 'deg', 'Typical FPV is 15 to 35'),
      sel('pattern', 'M3 hole spacing', [['20', '20 x 20 mm'], ['25.5', '25.5 x 25.5 mm'], ['30.5', '30.5 x 30.5 mm']], '25.5'),
      rng('strap', 'Strap slot width', 8, 20, 1, 12, 'mm', 'Width of the strap or tie that goes through'),
    ],
    marketLinks: [],
  },
  {
    id: 'gps-antenna-mount', name: 'GPS puck mount', category: 'drone', material: 'PETG', colour: 'black',
    blurb: 'A stack-clamp base with a mast and a platform for a GPS puck, an optional antenna tube hole and an optional 15 degree tilt. Hole patterns and puck sizes are typical: check your stack and puck.',
    fields: [
      sel('pattern', 'M3 hole spacing', [['20', '20 x 20 mm'], ['30.5', '30.5 x 30.5 mm']], '30.5'),
      rng('puck', 'GPS puck size', 20, 30, 1, 25, 'mm', 'Typical pucks are about 20 to 30 mm across'),
      sel('tube', 'Antenna tube hole', [['0', 'None'], ['4', '4 mm'], ['6', '6 mm'], ['8', '8 mm']], '0'),
      bool('tilt', 'Tilt the platform 15 degrees', false),
    ],
    marketLinks: [],
  },
  {
    id: 'spring-leg-mount', name: 'Spring leg mount (cup and plate)', category: 'drone', material: 'PETG', colour: 'orange',
    blurb: 'A flat plate with four M3 holes and a cup that holds one end of a coil spring, for a hopping or landing-leg concept. The spring is a bought part: measure its outer diameter and print one test piece first.',
    fields: [
      rng('spring', 'Spring outer diameter', 8, 30, 0.5, 16, 'mm', 'Measure your spring; the cup bore adds 0.6 mm of clearance'),
      rng('depth', 'Cup depth', 6, 20, 1, 10, 'mm', 'How far the spring end sits inside the cup'),
    ],
    marketLinks: [],
  },
  {
    id: 'landing-gear', name: 'Landing gear skids (pair)', category: 'drone', material: 'TPU', colour: 'black',
    blurb: 'Two skid legs with a bolt pad on top and a flat foot. TPU absorbs hard landings; PETG is stiffer.',
    fields: [
      rng('height', 'Leg height', 30, 90, 5, 50), rng('foot', 'Foot skid width', 8, 20, 1, 12), rng('pad', 'Arm pad width', 10, 24, 1, 14, 'mm', 'Width of the arm or plate the pad bolts under'),
    ],
    marketLinks: [],
  },
  {
    id: 'prop-guard', name: 'Prop guard ring (one motor)', category: 'drone', material: 'TPU', colour: 'black or bright',
    blurb: 'A ring guard for one propeller, sized for a 2 to 5 inch prop, held by four spokes to a motor plate, with four tabs for bolting to an arm. Print one per motor.',
    fields: [
      sel('prop', 'Propeller size', [['2', '2 inch'], ['3', '3 inch'], ['4', '4 inch'], ['5', '5 inch']], '3'),
      rng('height', 'Ring height', 8, 25, 1, 12),
      sel('motor', 'Motor hole pattern', [['12', '12 x 12 mm (M2, typical)'], ['16', '16 x 16 mm (M3, typical)']], '16'),
    ],
    marketLinks: [],
  },
  {
    id: 'fpv-frame-3in', name: '3 inch FPV quad frame (true X)', category: 'drone', material: 'PETG', colour: 'black',
    blurb: 'A one-piece true-X frame for a 3 inch quad: four 10 mm wide arms meet in a centre plate with 4 M2 holes on a 20 x 20 mm stack pattern and 2 strap slots, and each arm ends in a 24 mm motor pad with a 6 mm shaft hole and 4 M2 holes on a 9 x 9 or 12 x 12 mm pattern. You set the motor to motor diagonal (adjacent motors are the diagonal divided by 1.414 apart) and the arm thickness. Motor and stack patterns are typical: check your motors and stack.',
    fields: [
      rng('diag', 'Motor to motor diagonal', 120, 160, 1, 140, 'mm', 'Typical 3 inch frames are about 125 to 150 mm; adjacent motors are 0.707 times this apart'),
      rng('t', 'Arm and plate thickness', 2, 6, 0.5, 3),
      sel('motor', 'Motor bolt pattern', [['9', '9 x 9 mm (M2, typical for 1404 class)'], ['12', '12 x 12 mm (M2, typical)']], '9'),
    ],
    marketLinks: [],
  },
  {
    id: 'rc-bumper', name: 'RC bumper plate', category: 'drone', material: 'TPU', colour: 'black',
    blurb: 'A flat bumper plate for an RC car or rover with two mounting holes at the spacing you set and rectangular cutouts to save weight.',
    fields: [
      rng('width', 'Bumper width', 100, 200, 5, 140), rng('spacing', 'Mounting hole spacing', 30, 80, 5, 60), rng('t', 'Thickness', 3, 8, 1, 4),
    ],
    marketLinks: [],
  },
  {
    id: 'battery-tray', name: 'Battery tray with strap slots', category: 'drone', material: 'PETG', colour: 'black',
    blurb: 'A tray for a battery pack you size by length, width and height, with side flanges and slots for a hook-and-loop or nylon strap.',
    fields: [
      rng('l', 'Battery length', 40, 120, 1, 70), rng('w', 'Battery width', 15, 60, 1, 35), rng('h', 'Tray wall height', 10, 40, 1, 22), rng('strap', 'Strap width', 8, 20, 1, 12),
    ],
    marketLinks: [],
  },
  {
    id: 'servo-bracket', name: 'Servo bracket', category: 'robotics', material: 'PETG', colour: 'black',
    blurb: 'An L bracket that holds a standard servo through a window, with ear holes and base holes. Servo sizes are typical for each class: measure yours.',
    fields: [
      sel('servo', 'Servo size', [['sg90', 'SG90 / MG90 class (23 x 12.5 mm body, typical)'], ['mg995', 'MG995 / MG996 class (40.5 x 20 mm body, typical)']], 'sg90'),
      rng('t', 'Wall thickness', 3, 6, 0.5, 4),
    ],
    marketLinks: [],
  },
  {
    id: 'robot-chassis', name: 'Robot chassis plate (2WD / 4WD)', category: 'robotics', material: 'PETG', colour: 'any',
    blurb: 'A flat chassis plate with TT motor slots, a caster hole for 2WD and two rows of M3 holes for boards. Motor and caster patterns are typical: check your parts.',
    fields: [
      sel('drive', 'Drive', [['2wd', '2WD (2 motors and a caster hole)'], ['4wd', '4WD (4 motors)']], '2wd'),
      rng('l', 'Length', 120, 200, 5, 160), rng('w', 'Width', 90, 140, 5, 110),
    ],
    marketLinks: [],
  },
  {
    id: 'robot-gripper', name: 'Servo gripper (base and jaws)', category: 'robotics', material: 'PETG', colour: 'any',
    blurb: 'A simple two-jaw gripper: a base with a servo window and two flat jaws that pivot on M3 bolts. Servo size is typical for an SG90-class servo: measure yours. Prints flat without supports.',
    fields: [
      rng('open', 'Jaw pivot spacing', 24, 60, 2, 36, 'mm', 'Distance between the two jaw pivot holes on the base'), rng('len', 'Jaw length', 36, 60, 2, 44),
    ],
    marketLinks: [],
  },
  {
    id: 'wheel-hub', name: 'Wheel hub (hex or round bore)', category: 'drone', material: 'PETG', colour: 'black',
    blurb: 'A spoked wheel hub with a hex drive hole (12 or 17 mm, typical RC sizes) or a plain round bore, and a spoke count you choose.',
    fields: [
      sel('drive', 'Centre hole', [['hex12', '12 mm hex drive (typical)'], ['hex17', '17 mm hex drive (typical)'], ['round', 'Round shaft bore']], 'hex12'),
      rng('bore', 'Round bore diameter', 3, 10, 0.5, 5, 'mm', 'Used only with Round shaft bore'),
      rng('od', 'Outer diameter', 50, 120, 5, 70), rng('spokes', 'Spokes', 3, 8, 1, 5, ''),
    ],
    marketLinks: [],
  },
  {
    id: 'multirotor-frame', name: 'Multirotor frame (3, 4 or 6 arms)', category: 'drone', material: 'PETG', colour: 'black',
    blurb: 'A one-piece flat frame with 3, 4 (true X) or 6 arms, a centre plate with 20 x 20 mm stack holes and a motor pad with shaft hole and 4 bolt holes at each arm end. Arm length follows the prop size you pick, so the props clear each other. Motor and stack patterns are typical: check yours. Flight controller, tail servo for a tricopter and all electronics are not included.',
    fields: [
      sel('arms', 'Arms', [['3', '3 (tricopter layout)'], ['4', '4 (quad, true X)'], ['6', '6 (hexacopter)']], '4'),
      sel('prop', 'Largest prop', [['31', '31 mm (whoop)'], ['50.8', '2 inch (50.8 mm)'], ['76.2', '3 inch (76.2 mm)']], '76.2', 'Sets the arm length: neighbouring props keep at least 10 mm between their tips and clear the centre plate'),
      sel('motor', 'Motor bolt square', [['12', '12 x 12 mm (M2, typical)'], ['16', '16 x 16 mm (M3, typical)']], '12'),
      rng('t', 'Thickness', 2.5, 5, 0.5, 3),
    ],
    marketLinks: [],
  },
  {
    id: 'sensor-mount', name: 'Sensor mount (ultrasonic or single eye)', category: 'robotics', material: 'PETG', colour: 'any',
    blurb: 'An L bracket that holds a distance sensor on a robot: a front plate with two 16.6 mm round windows 26 mm apart (HC-SR04 class, typical) or one 12 mm window, and a base flange with two M3 holes. Sensor sizes are typical: measure yours.',
    fields: [
      sel('sensor', 'Sensor', [['us', 'Ultrasonic, two 16.6 mm eyes (typical)'], ['one', 'Single round eye, 12 mm window (typical)']], 'us'),
      rng('sp', 'Base hole spacing', 24, 44, 2, 36, 'mm', 'Distance between the two M3 base holes'), rng('t', 'Wall thickness', 3, 5, 0.5, 3),
    ],
    marketLinks: [],
  },
  {
    id: 'robot-finger', name: 'Robot finger links (2 or 3 segments)', category: 'robotics', material: 'PETG', colour: 'any',
    blurb: 'The printed link bars of one articulated finger, laid flat as separate pieces, each with a 3.2 mm pin hole at both ends. Pins, tendon or spring and the servo are not included or designed here: this is the printed part only, so test one finger before making a hand. Order one set per finger.',
    fields: [
      sel('seg', 'Segments', [['2', '2 segments'], ['3', '3 segments']], '3'),
      rng('len', 'Finger length', 60, 100, 5, 80), rng('w', 'Link width', 10, 20, 1, 14),
    ],
    marketLinks: [],
  },
];

/** Motor centre of the 3 inch FPV frame (the same on both axes, mm from the middle) for a motor to motor diagonal. Here, not in templates.ts, so kits stay free of the CSG. */
export const frameMotorXY = (diag: number) => diag / (2 * Math.SQRT2);

export const COMING_SOON: { id: string; name: string }[] = [];

export const templateById = (id: unknown) => (typeof id === 'string' ? TEMPLATES.find((t) => t.id === id) ?? null : null);

export const defaultCfg = (t: TemplateDef): Cfg => Object.fromEntries(t.fields.map((f) => [f.key, f.default]));

const snap = (f: Extract<Field, { type: 'range' }>, v: number) => {
  const s = Math.round((v - f.min) / f.step) * f.step + f.min;
  return Math.min(f.max, Math.max(f.min, Math.round(s * 1000) / 1000));
};

/** Validate a config against the template's schema. strict (server): any bad, missing or unknown value throws.
 * lenient (browser storage): bad values fall back to the default. Returns every field, snapped to its step. */
export function normalizeCfg(t: TemplateDef, raw: unknown, strict = false): Cfg {
  const o = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  if (strict) {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('config must be an object');
    for (const k of Object.keys(o)) if (!t.fields.some((f) => f.key === k)) throw new Error(`unknown config field "${k}"`);
  }
  const out: Cfg = {};
  for (const f of t.fields) {
    const v = o[f.key];
    let ok = false;
    if (f.type === 'range') ok = typeof v === 'number' && Number.isFinite(v) && v >= f.min && v <= f.max;
    else if (f.type === 'select') ok = typeof v === 'string' && f.options.some((x) => x.value === v);
    else ok = typeof v === 'boolean';
    if (!ok && strict) throw new Error(`bad value for "${f.key}"`);
    out[f.key] = !ok ? f.default : f.type === 'range' ? snap(f, v as number) : (v as number | string | boolean);
  }
  return out;
}

/** Stable text key for a config (field order of the schema), for merging identical cart lines. */
export const cfgKey = (t: TemplateDef, cfg: Cfg) => t.fields.map((f) => `${f.key}=${cfg[f.key]}`).join('&');
