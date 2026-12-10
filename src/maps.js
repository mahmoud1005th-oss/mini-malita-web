// Maps. The geometry below is his, taken from his own module 006_maps.js.
//
// That file did not parse: the map database itself is intact, but the file
// continued past it with loader code and a line of Arabic prose that broke the
// parser. The data was lifted out untouched; the loader and loop in his file
// were not, because this engine already owns those and a second loop is exactly
// what we are avoiding.
//
// Each map: platforms become solids, spawn is his, and his hazard and pickup
// lists ride along as data so the game can place them.

import { WORLD } from './config.js';

const MAPS_DB = [
    {
        bgTop: "#1e272e",
        bgBottom: "#2f3640",
        wallColor: "#576574",
        spawn: { x: 400, y: 700 },
        platforms: [
            // الحدود الخارجية
            { x: 0, y: 1150, w: 2400, h: 50 },
            { x: 0, y: 0, w: 2400, h: 40 },
            { x: 0, y: 0, w: 40, h: 1200 },
            { x: 2360, y: 0, w: 40, h: 1200 },
            // المنصات الداخلية والأنفاق
            { x: 200, y: 920, w: 450, h: 25 },
            { x: 800, y: 780, w: 500, h: 25 },
            { x: 1450, y: 920, w: 450, h: 25 },
            { x: 450, y: 550, w: 380, h: 25 },
            { x: 1100, y: 450, w: 550, h: 25 },
            { x: 1850, y: 650, w: 350, h: 25 },
            // حواجز عمودية للاحتماء
            { x: 800, y: 680, w: 25, h: 100 },
            { x: 1625, y: 350, w: 25, h: 100 }
        ],
        // مناطق خاصة (غاز سام ومنصات قفز)
        hazards: [
            { x: 1050, y: 1110, w: 300, h: 40, type: "gas" } // حفرة غاز سام في المنتصف
        ],
        pickups: [
            { x: 950, y: 740, type: "hp", active: true },
            { x: 1350, y: 410, type: "shield", active: true },
            { x: 550, y: 510, type: "hp", active: true }
        ]
    },
    {
        bgTop: "#2c2c54",
        bgBottom: "#40407a",
        wallColor: "#706fd3",
        spawn: { x: 250, y: 300 },
        platforms: [
            { x: 0, y: 1150, w: 2400, h: 50 },
            { x: 0, y: 0, w: 2400, h: 40 },
            { x: 0, y: 0, w: 40, h: 1200 },
            { x: 2360, y: 0, w: 40, h: 1200 },
            // ممرات ضيقة ومتعددة الطوابق
            { x: 40, y: 400, w: 600, h: 30 },
            { x: 800, y: 400, w: 800, h: 30 },
            { x: 1760, y: 400, w: 600, h: 30 },
            { x: 300, y: 750, w: 700, h: 30 },
            { x: 1200, y: 750, w: 700, h: 30 },
            // أعمدة عمودية
            { x: 640, y: 400, w: 30, h: 200 },
            { x: 1730, y: 400, w: 30, h: 200 }
        ],
        hazards: [
            { x: 640, y: 1110, w: 400, h: 40, type: "gas" }
        ],
        pickups: [
            { x: 1150, y: 360, type: "shield", active: true },
            { x: 600, y: 710, type: "hp", active: true },
            { x: 1500, y: 710, type: "hp", active: true }
        ]
    },
    {
        bgTop: "#0a3d62",
        bgBottom: "#3c6382",
        wallColor: "#82ccdd",
        spawn: { x: 1150, y: 1000 },
        platforms: [
            { x: 0, y: 1150, w: 2400, h: 50 },
            { x: 0, y: 0, w: 2400, h: 40 },
            { x: 0, y: 0, w: 40, h: 1200 },
            { x: 2360, y: 0, w: 40, h: 1200 },
            // برج مركزي متدرج
            { x: 850, y: 950, w: 700, h: 25 },
            { x: 950, y: 750, w: 500, h: 25 },
            { x: 1050, y: 550, w: 300, h: 25 },
            { x: 1120, y: 350, w: 160, h: 25 },
            // أبراج جانبية للقنص
            { x: 150, y: 650, w: 300, h: 25 },
            { x: 1950, y: 650, w: 300, h: 25 }
        ],
        hazards: [],
        pickups: [
            { x: 1185, y: 310, type: "shield", active: true },
            { x: 280, y: 610, type: "hp", active: true },
            { x: 2080, y: 610, type: "hp", active: true }
        ]
    }
];

// His maps carry no names of their own, so they are numbered in his order.
const NAMES = ['his map 1', 'his map 2', 'his map 3'];

export function buildMaps() {
  return MAPS_DB.map((m, i) => ({
    name: NAMES[i] || `his map ${i + 1}`,
    world: WORLD,
    solids: m.platforms.map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h })),
    spawn: m.spawn,
    bgTop: m.bgTop,
    bgBottom: m.bgBottom,
    wallColor: m.wallColor,
    hazards: (m.hazards || []).map((h) => ({ ...h })),
    mapPickups: (m.pickups || []).map((p) => ({ ...p })),
  }));
}

export function loadMap(index = 0) {
  const maps = buildMaps();
  return maps[index] || maps[0];
}

export const MAP_COUNT = MAPS_DB.length;
