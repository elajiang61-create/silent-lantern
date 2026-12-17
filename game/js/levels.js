(function (global) {
  'use strict';

  const COLS = 25;
  const ROWS = 15;
  const TILE = 40;
  const WORLD_W = COLS * TILE;
  const WORLD_H = ROWS * TILE;

  // Tile legend: '#' wall, 'P' pillar, 'F' emerald fern shadow cover,
  // 'G' transparent glass vitrine, 'D' laser/chime gate, 'C' carpet, '.' floor
  const LEVELS = [
    {
      name: '1. Glass Vestibule',
      subtitle: 'Learn patrol cones, hide in fern alcoves, and grab the first Astral Scroll.',
      chimes: 3,
      smokes: 2,
      map: [
        '#########################',
        '#..F....#.......#....F..#',
        '#.......#...C...#.......#',
        '#..P....#...C...#....P..#',
        '#...........C...........#',
        '#...FF..P...C...P..FF...#',
        '#...........C...........#',
        '####..#####...#####..####',
        '#...........C...........#',
        '#..F..G.....C.....G..F..#',
        '#...........C...........#',
        '#.....P.....C.....P.....#',
        '#..F........C........F..#',
        '#.......................#',
        '#########################'
      ],
      start: { c: 2, r: 12 },
      exit: { c: 22, r: 2 },
      relics: [{ c: 12, r: 2, name: 'Astral Scroll' }],
      lanterns: [
        { c: 7, r: 4, lit: true },
        { c: 17, r: 4, lit: true },
        { c: 12, r: 10, lit: true }
      ],
      switches: [],
      guards: [
        {
          type: 'warden', speed: 78, fov: 0.92, range: 215,
          waypoints: [{ c: 7, r: 8 }, { c: 17, r: 8 }, { c: 17, r: 12 }, { c: 7, r: 12 }],
          pause: 1.0
        },
        {
          type: 'warden', speed: 82, fov: 0.95, range: 225,
          waypoints: [{ c: 12, r: 4 }, { c: 19, r: 4 }, { c: 19, r: 2 }, { c: 19, r: 4 }, { c: 5, r: 4 }],
          pause: 1.1
        }
      ]
    },
    {
      name: '2. Whispering Gallery',
      subtitle: 'Toss Brass Chimes (Q/Click) to lure wardens and snuff lanterns (E) to carve shadow paths.',
      chimes: 4,
      smokes: 2,
      map: [
        '#########################',
        '#..F......#...#......F..#',
        '#.........#...#.........#',
        '#...P..P..#...#..P..P...#',
        '#.........#...#.........#',
        '#..FF.......C.......FF..#',
        '#####..####.C.####..#####',
        '#...........C...........#',
        '#..G..F.....C.....F..G..#',
        '#...........C...........#',
        '#####..####...####..#####',
        '#..F........#........F..#',
        '#.....P.....#.....P.....#',
        '#.......................#',
        '#########################'
      ],
      start: { c: 2, r: 12 },
      exit: { c: 22, r: 2 },
      relics: [
        { c: 3, r: 2, name: 'Moonlight Prism' },
        { c: 21, r: 12, name: 'Silver Astrolabe' }
      ],
      lanterns: [
        { c: 12, r: 7, lit: true },
        { c: 6, r: 5, lit: true },
        { c: 18, r: 5, lit: true },
        { c: 9, r: 12, lit: true }
      ],
      switches: [],
      guards: [
        {
          type: 'warden', speed: 84, fov: 0.96, range: 230,
          waypoints: [{ c: 3, r: 7 }, { c: 12, r: 7 }, { c: 21, r: 7 }, { c: 12, r: 7 }],
          pause: 0.9
        },
        {
          type: 'warden', speed: 78, fov: 0.9, range: 210,
          waypoints: [{ c: 5, r: 2 }, { c: 8, r: 2 }, { c: 8, r: 4 }, { c: 2, r: 4 }],
          pause: 1.2
        },
        {
          type: 'inspector', speed: 92, fov: 1.05, range: 240,
          waypoints: [{ c: 15, r: 12 }, { c: 22, r: 12 }, { c: 22, r: 11 }, { c: 15, r: 11 }],
          pause: 1.0
        }
      ]
    },
    {
      name: '3. Clockwork Atrium',
      subtitle: 'Trip the brass floor switch (E) to lower the chime barrier. Mind the sweeping Clockwork Sentinels.',
      chimes: 4,
      smokes: 3,
      map: [
        '#########################',
        '#..F..#...........#..F..#',
        '#.....#.....C.....#.....#',
        '#..P..#..F..C..F..#..P..#',
        '#.....#.....C.....#.....#',
        '#.....###DDD#DDD###.....#',
        '#...........C...........#',
        '#..FF..P....C....P..FF..#',
        '#...........C...........#',
        '####..###..GGG..###..####',
        '#..F........C........F..#',
        '#.....P.....C.....P.....#',
        '#...........C...........#',
        '#..F.................F..#',
        '#########################'
      ],
      start: { c: 12, r: 13 },
      exit: { c: 22, r: 2 },
      relics: [
        { c: 12, r: 2, name: 'Chronometer Core' },
        { c: 2, r: 2, name: 'Emerald Lens' }
      ],
      lanterns: [
        { c: 6, r: 6, lit: true },
        { c: 18, r: 6, lit: true },
        { c: 12, r: 8, lit: true }
      ],
      switches: [{ c: 2, r: 11, activated: false, label: 'Chime Gate Switch' }],
      guards: [
        {
          type: 'sentinel', speed: 0, fov: 0.78, range: 255,
          waypoints: [{ c: 12, r: 6 }],
          sweepMin: Math.PI * 0.15, sweepMax: Math.PI * 0.85, sweepSpeed: 0.85
        },
        {
          type: 'warden', speed: 84, fov: 0.94, range: 225,
          waypoints: [{ c: 3, r: 8 }, { c: 10, r: 8 }, { c: 10, r: 12 }, { c: 3, r: 12 }],
          pause: 0.9
        },
        {
          type: 'warden', speed: 86, fov: 0.94, range: 225,
          waypoints: [{ c: 21, r: 8 }, { c: 14, r: 8 }, { c: 14, r: 12 }, { c: 21, r: 12 }],
          pause: 0.9
        },
        {
          type: 'inspector', speed: 88, fov: 1.0, range: 225,
          waypoints: [{ c: 8, r: 2 }, { c: 16, r: 2 }, { c: 16, r: 4 }, { c: 8, r: 4 }],
          pause: 1.0
        }
      ]
    },
    {
      name: '4. The Grand Vault',
      subtitle: 'Two locked wings, patrolling inspectors, and a sweeping vault sentinel. Use every tool in your cloak.',
      chimes: 5,
      smokes: 3,
      map: [
        '#########################',
        '#..F....#.......#....F..#',
        '#.......#...C...#.......#',
        '#..P..G.#...C...#.G..P..#',
        '#.......#...C...#.......#',
        '###..####..DDD..####..###',
        '#..F........C........F..#',
        '#.....P..F..C..F..P.....#',
        '#...........C...........#',
        '####..###...C...###..####',
        '#.......#...C...#.......#',
        '#..F.P..#.......#..P.F..#',
        '#.......................#',
        '#..F........C........F..#',
        '#########################'
      ],
      start: { c: 12, r: 13 },
      exit: { c: 12, r: 1 },
      relics: [
        { c: 2, r: 2, name: 'Sunburst Cipher' },
        { c: 22, r: 2, name: 'Nocturne Crown' },
        { c: 12, r: 3, name: 'Vault Master Key' }
      ],
      lanterns: [
        { c: 6, r: 6, lit: true },
        { c: 18, r: 6, lit: true },
        { c: 12, r: 8, lit: true },
        { c: 5, r: 12, lit: true },
        { c: 19, r: 12, lit: true }
      ],
      switches: [
        { c: 2, r: 10, activated: false, label: 'Vault Gate Switch' },
        { c: 22, r: 10, activated: false, label: 'Backup Vault Switch' }
      ],
      guards: [
        {
          type: 'sentinel', speed: 0, fov: 0.72, range: 260,
          waypoints: [{ c: 12, r: 7 }],
          sweepMin: Math.PI * 0.12, sweepMax: Math.PI * 0.88, sweepSpeed: 0.95
        },
        {
          type: 'inspector', speed: 92, fov: 1.0, range: 235,
          waypoints: [{ c: 2, r: 6 }, { c: 10, r: 6 }, { c: 10, r: 8 }, { c: 2, r: 8 }],
          pause: 0.8
        },
        {
          type: 'inspector', speed: 92, fov: 1.0, range: 235,
          waypoints: [{ c: 22, r: 6 }, { c: 14, r: 6 }, { c: 14, r: 8 }, { c: 22, r: 8 }],
          pause: 0.8
        },
        {
          type: 'warden', speed: 84, fov: 0.95, range: 220,
          waypoints: [{ c: 3, r: 2 }, { c: 7, r: 2 }, { c: 7, r: 4 }, { c: 2, r: 4 }],
          pause: 1.0
        },
        {
          type: 'warden', speed: 84, fov: 0.95, range: 220,
          waypoints: [{ c: 21, r: 2 }, { c: 17, r: 2 }, { c: 17, r: 4 }, { c: 22, r: 4 }],
          pause: 1.0
        }
      ]
    }
  ];

  global.SilentLanternLevels = { COLS, ROWS, TILE, WORLD_W, WORLD_H, LEVELS };
})(window);
