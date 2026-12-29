/* Loewen House Plan — base data. Units: FEET, global coordinates.
   x = 0 at the garage's west outer wall, y = 0 at the house front (north).
   The house proper starts at x = G (14.83). Everything drawn on the plan
   comes from this file; the artifact database holds edits on top of it.
   Rev 2, 22 Sep 2026: rebuilt against every photo Jeff sent (see OPEN_ITEMS #198). */
window.PLAN = (function () {
  const G = 14.83;            // house west wall
  const SB = 8.0;             // garage front (door in the north wall), set back 8 ft from the house front
  const HW = 39.42;           // house width
  const ED = 29.25;           // east side depth (SE corner)
  const KJ = 5.58;            // kitchen bump-out depth
  const KB = 7.7;             // bump-out width (Jeff: 22'6" from the SW corner = garage 14.83 + 7.7)
  const H = hx => G + hx;

  const outline = [
    [0, SB], [G, SB], [G, 0], [H(19.67), 0], [H(19.67), 3.67], [H(25.17), 3.67], [H(25.17), 0],
    [H(35.17), 0], [H(35.17), 3.5], [H(HW), 3.5], [H(HW), ED], [H(KB), ED], [H(KB), ED + KJ], [0, ED + KJ]
  ];

  // rooms: rect [x,y,w,h] or poly; kind = tint; floor = finish seen in the photos; inferred = shape not measured
  const rooms = [
    { id: 'garage', name: 'GARAGE', sub: '13 × 24 · taped', rect: [0.8, SB + 0.8, 13, ED + KJ - 0.83 - (SB + 0.8)], kind: 'garage', floor: 'concrete' },
    // Jeff 25 Sep 13:09: "The bedroom goes all the way to the west wall, the bed is against the west wall."
    // The closet / WC / closet strip that used to fill the west 4.67 ft (inferred, never measured) does not exist.
    { id: 'master', name: 'MASTER BEDROOM', sub: '19′8″ × 11', rect: [H(0), 0, 19.67, 11], kind: 'bed', floor: 'carpet', label: [H(14.5), 8.2] },
    // MASTER SUITE SOUTH SIDE — Jeff 25 Sep 13:08-13:19 + 4 bath photos:
    //  · the bath runs EAST-WEST along the bedroom's south side; double vanity on its NORTH wall, tub on its SOUTH
    //    wall butting the laundry, "in the middle of our closets"
    //  · WEST end: Jeff's closet (door on the end wall) and the toilet closet (door on the north side)
    //  · EAST end: the "You are loved" door = Angela's closet, which runs south to butt the dining room
    //  · the bedroom door is on the bedroom's south wall a few feet from the foyer corner
    // Sizes fitted to the 15 x 8 band between bedroom and laundry - NOT measured.
    { id: 'mbath', name: 'MASTER BATH', sub: '', kind: 'bath', floor: 'tile', label: [H(7.6), 15.0],
      // The east end as Jeff's photo of 27 Dec 2026 shows it from the bedroom door: a door in the left wall, a short piece of wall with a switch, the closet
      // door in a wall that stands at an angle, a niche with the jewelry cabinet, then the tub. There is no wall between door and bath. Read off the photo, not measured.
      poly: [[H(3.8), 11], [H(15), 11], [H(15), 14], [H(12.4), 16.6], [H(12.4), 17.4], [H(10.6), 17.4], [H(10.6), 19], [H(3.8), 19]] },
    { id: 'mwc', name: 'TOILET', sub: '', rect: [H(3.8), 11, 3.0, 3.4], kind: 'bath', small: true, floor: 'tile', inferred: true },
    { id: 'jclo', name: 'JEFF’S', sub: 'closet', rect: [H(0), 11, 3.8, 11], kind: 'clo', floor: 'carpet', inferred: true, label: [H(1.9), 16.0] },
    { id: 'aclo', name: 'ANGELA’S', sub: 'closet', kind: 'clo', floor: 'carpet', inferred: true, label: [H(13.6), 18.2],
      poly: [[H(15), 14], [H(15), 20], [H(12.1), 20], [H(12.1), 22], [H(11.42), 22], [H(11.42), 19], [H(10.6), 19], [H(10.6), 17.4], [H(12.4), 17.4], [H(12.4), 16.6]] },
    // PANTRY + LAUNDRY = ONE room (Jeff's photos 25 Sep 15:44): double doors off the dining area, shelves on three
    // walls, dryer left, washer right; its back (north) wall butts the master-bath tub. Drawn the bath's width.
    { id: 'laundry', name: 'PANTRY · LAUNDRY', sub: '', rect: [H(3.8), 19, 7.62, 3], kind: 'util', floor: 'tile', label: [H(7.6), 21.4] },
    { id: 'foyer', name: 'FOYER', sub: '8 × 6', rect: [H(19.67), 3.67, 5.5, 7.33], kind: 'hall', floor: 'hardwood' },
    { id: 'porch', name: 'PORCH', sub: "5'6\" × 3'8\"", rect: [H(19.67), 0, 5.5, 3.67], kind: 'porch', floor: 'concrete' },
    { id: 'guest', name: 'GUEST BEDROOM', sub: '11 × 10', rect: [H(25.17), 0, 10, 11], kind: 'bed', floor: 'carpet', label: [H(28.6), 9.2] },
    // 🔴 DEPTH 11.5 IS NOT MEASURED - see ROOM_GEOMETRY_AUDIT_2026-10-08.md. The laser walk puts the
    // east side at 29'3" (29.25). Guest bath ~8.5 (an ESTIMATE, never measured) + office 13 (laser)
    // + the 3.5 NE notch = 25.0, leaving 4.25 ft unexplained - and this room was stretched +3.00 and
    // the office +1.25 to absorb exactly that 4.25. The 12:44 markup shows a `clo` / closet strip
    // between this room and the office that would close it without touching the office's measured 13.
    // DO NOT "tidy" these numbers to make the outline close again - that is what hid the gap.
    // 🔴 EAST WALL CORRECTED 2026-10-09. Jeff: "he still doesn't have the map right with all the
    // information he had." He was right. The drawing hid a 4.25 ft discrepancy by inflating the
    // only two rooms on this wall, one of which was MEASURED:
    //     east side, perimeter walk (24'3" + 5'0")   29.25   MEASURED
    //       NE corner notch                           3.50   drawn, not measured
    //       guest bath depth                          8.50   DERIVED from the 26'6" chain
    //                                                        (hallway 18 + guest bath 8.5 = 26.5)
    //       office depth                             13.00   MEASURED, Bosch GLM 20
    //                                                ------
    //                                                25.00 -> 4.25 ft UNACCOUNTED FOR
    // It used to draw guest bath 11.5 (+3.00) and office 14.25 (+1.25) = exactly the 4.25, so the
    // outline closed while contradicting the laser. Now every MEASURED number is honoured and the
    // 4.25 is drawn as two explicit UNMEASURED strips instead of being smeared into real rooms -
    // the 12:44 markup shows a `clo`/closet band in both places. Uncertainty you can SEE beats
    // uncertainty hidden inside a room that looks surveyed.
    // Full working: docs/house-plan/ROOM_GEOMETRY_AUDIT_2026-10-08.md
    // The 3 ft strip goes NORTH of the bath, not south. South would break two things that are
    // known-true: the hallway "dead-ends at the guest bath" (its own subtitle), and the bath's
    // door at y 12.2-14.6 plus its duct register at [H(36.4), 10.4] both sit in the lower half.
    // Geometry must not be rearranged into something tidier than the evidence.
    { id: 'egap1', name: 'UNMEASURED', sub: '3 ft', rect: [H(35.17), 3.5, 4.25, 3.0], kind: 'clo', small: true, inferred: true },
    { id: 'gbath', name: 'GUEST BATH', sub: "8½ deep · from the 26'6\" chain", rect: [H(35.17), 6.5, 4.25, 8.5], kind: 'bath', floor: 'tile', label: [H(37.3), 10.2] },
    { id: 'kitchen', name: 'KITCHEN · DINING', sub: '16 × 13', kind: 'kitchen', floor: 'hardwood',
      // Dining side, from Jeff's photos of 24 and 27 Dec 2026: the wall with the big picture stands back behind the wall with the pantry doors, and the half wall
      // goes on straight from the living room's full wall. How far back is read off the photos, not measured.
      poly: [[H(0), 22], [H(12.1), 22], [H(12.1), 20], [H(15), 20], [H(15), ED], [H(KB), ED], [H(KB), ED + KJ], [H(0), ED + KJ]], label: [H(9.6), 27.2] },
    { id: 'hall', name: 'HALLWAY', sub: 'open to the living room · dead-ends at the guest bath', rect: [H(15), 11, 20.17, 4], kind: 'hall', floor: 'carpet', label: [H(20.4), 12.05] },
    // The laser reads 14 x 17 and this rect is 14.42 x 14.25, which LOOKS 2.75 ft short and is not.
    // The hallway's south edge is DASHED on the 12:44 markup, annotated "open to living room" - the
    // 17 ft runs from the hallway's north wall straight through to the back wall: 14.25 + 2.75 of
    // open hallway = 17. The geometry is right; the bare "14 × 17" label was what misled.
    { id: 'living', name: 'LIVING ROOM', sub: '14 × 17 · the 17 runs through the open hallway', rect: [H(15), 15, 14.42, 14.25], kind: 'living', floor: 'carpet', label: [H(20.8), 23.2] },
    // 🔴 Laser says 13 deep; drawn 14.25. The extra 1.25 is part of the unexplained 4.25 ft on the
    // east wall - see the guest-bath note above and ROOM_GEOMETRY_AUDIT_2026-10-08.md.
    // Office is now its MEASURED 10 × 13 and bottom-aligned to the back wall, which is where it
    // physically sits (its register is at the back, reg [H(36.6), 28.4], and the markup shows its
    // windows on the south elevation). The 1.25 ft that used to be stretched into it is drawn
    // above it as the second unmeasured strip - the markup shows a closet band along that edge.
    { id: 'egap2', name: 'UNMEASURED', sub: '1¼ ft', rect: [H(29.42), 15, 10, 1.25], kind: 'clo', small: true, inferred: true },
    { id: 'office', name: 'OFFICE · BED 3', sub: '10 × 13 · laser', rect: [H(29.42), 16.25, 10, 13], kind: 'bed', floor: 'carpet', label: [H(34.6), 19.0] },
    { id: 'fp', name: 'FP', sub: '', rect: [H(29.42), 16, 1.5, 5], kind: 'clo', small: true },
    { id: 'fclo', name: '', sub: '', rect: [H(29.42), 22, 1.5, 7.25], kind: 'clo', small: true, floor: 'carpet' },
  ];

  const dashedWalls = [
    { seg: [H(15), 15, H(29.42), 15], label: 'open' },
  ];
  // the kitchen / living half wall: a real wall, about 42 in high, white cap (photo 22 Sep).
  // It stops short of the deck side: the way between the two rooms is along the back wall (photo; the length is read off it, not measured).
  const halfWalls = [ { seg: [H(15), 20, H(15), 26.5], label: 'half wall' } ];
  // the end of the tub: a short wall that stands free beside the jewelry cabinet (photo 27 Dec 2026)
  const stubWalls = [ { seg: [H(10.6), 16.4, H(10.6), 17.4] } ];
  // Doors that are seen but never walked through here. The one beside the bedroom door: where it leads is not known, so it has no name.
  const shutDoors = [ { id: 'bath-side', seg: [H(15), 11.45, H(15), 13.45], face: -1 } ];

  // doors: hinge point, swing end, arc sweep, and the wall gap
  const doors = [
    { id: 'front', a: [H(20.3), 3.67], b: [H(22.5), 3.67], r: 2.2, sweep: 1, gap: [H(19.9), 3.67, H(25.0), 3.67], label: 'FRONT DOOR' },
    { id: 'gbed', a: [H(33), 11], b: [H(35.17), 11], r: 2.2, sweep: 0, gap: [H(33.1), 11, H(35.1), 11] },
    { id: 'office', a: [H(31.2), 15], b: [H(33.4), 15], r: 2.2, sweep: 1, gap: [H(31.3), 15, H(33.3), 15] },
    { id: 'gbath', a: [H(35.17), 14.6], b: [H(35.17), 12.2], r: 2.4, sweep: 1, gap: [H(35.17), 12.1, H(35.17), 14.7] },
    { id: 'master', a: [H(19.67), 8.6], b: [H(19.67), 11], r: 2.4, sweep: 1, gap: [H(19.67), 8.7, H(19.67), 10.9] },
    { id: 'mbath', a: [H(12.2), 11], b: [H(14.4), 11], r: 2.2, sweep: 0, gap: [H(12.3), 11, H(14.3), 11] },   // bedroom -> tile entry
    { id: 'mwc', a: [H(4.2), 14.4], b: [H(6.4), 14.4], r: 2.2, sweep: 1, gap: [H(4.3), 14.4, H(6.3), 14.4] },   // toilet closet
    { id: 'jclo', a: [H(3.8), 16.4], b: [H(3.8), 14.6], r: 1.8, sweep: 0, gap: [H(3.8), 14.55, H(3.8), 16.45] },   // Jeff's closet
    { id: 'aclo', a: [H(14.4), 14.6], b: [H(12.99), 16.01], r: 2.0, sweep: 1, gap: [H(14.45), 14.55, H(12.94), 16.06] },   // "You are loved" = Angela's closet
    { id: 'laundry', a: [H(5.8), 22], b: [H(7.7), 22], r: 1.9, sweep: 0, gap: [H(5.8), 22, H(9.6), 22] },   // double doors, left leaf
    { id: 'laundry2', a: [H(9.6), 22], b: [H(7.7), 22], r: 1.9, sweep: 1, gap: [H(5.8), 22, H(9.6), 22] },   // right leaf
    { id: 'garage-house', a: [H(0), 22.4], b: [H(0), 24.8], r: 2.4, sweep: 0, gap: [H(0), 22.5, H(0), 24.7] },
    { id: 'deck', a: [H(19), ED], b: [H(21.4), ED], r: 2.4, sweep: 0, gap: [H(19.1), ED, H(21.3), ED], label: 'deck door' },
    { id: 'man', a: [0.8, 18], b: [0.8, 20.4], r: 2.4, sweep: 1, gap: [0.8, 18.1, 0.8, 20.3], label: 'man door' },
  ];
  const bigDoors = [
    { id: 'garage-door', seg: [2.8, SB, 11.8, SB], kind: 'overhead', label: 'GARAGE DOOR' },
    // Jeff's photos of 27 Dec 2026: no sliding door here but a bay of three windows between the dining table and the deck door. Its size is read off the photo, not measured.
    { id: 'bay', seg: [H(8.9), ED, H(15.6), ED], kind: 'bay', out: 2.4, side: 1.9, back: .35, label: 'bay window' },
  ];

  const windows = [
    { seg: [H(12.3), 0, H(15.6), 0], label: 'arched window' },   // Jeff's photos 25 Sep: just past the foot of the bed, the tall chest to its right
    { seg: [H(28.9), 0, H(31.5), 0], label: 'arched window' },
    { seg: [H(1.4), ED + KJ, H(3.6), ED + KJ], label: 'window' },
    { seg: [H(KB), 31.0, H(KB), 33.2], label: 'window' },
    { seg: [H(23.2), ED, H(25.8), ED], label: 'window' },
    { seg: [H(26.2), ED, H(28.8), ED], label: 'window' },
    { seg: [H(33.2), ED, H(35.8), ED], label: 'window' },
  ];

  // fixtures — line art from the photos
  const fixtures = [
    // MASTER BEDROOM re-drawn from Jeff's four photos, 25 Sep 2026 13:00: king bed centred on the west
    // wall under the soffit with a nightstand + lamp each side; tall chest between the arched window and the
    // NE corner; long 6-drawer dresser under a wide wall-mounted TV on the east wall; foyer door at that
    // wall's south end.
    { kind: 'bed', rect: [H(0.2), 2.3, 7.0, 6.4], head: 'w', label: 'king bed' },
    { kind: 'rect', rect: [H(0.1), 0.2, 1.7, 1.9], label: 'nightstand' },
    { kind: 'rect', rect: [H(0.1), 8.9, 1.7, 1.9], label: 'nightstand' },
    { kind: 'rect', rect: [H(15.9), 0.2, 2.9, 1.8], label: 'tall chest' },
    { kind: 'rect', rect: [H(17.9), 3.0, 1.6, 5.3], label: 'dresser', vertical: true },
    { kind: 'tv', rect: [H(19.3), 2.8, 0.3, 5.7], label: 'TV' },
    { kind: 'fan', at: [H(12.2), 5.5] },
    { kind: 'bed', rect: [H(29.6), 3.4, 5.5, 4.6], head: 'e', label: 'bed' },
    { kind: 'tub', rect: [H(35.4), 3.7, 3.8, 2.4] },
    { kind: 'toilet', at: [H(36.3), 8.6] },
    { kind: 'sink', at: [H(38.6), 12.6] },
    { kind: 'counter', rect: [H(6.9), 11.1, 4.4, 2.0] }, { kind: 'sink', at: [H(8.0), 12.0] }, { kind: 'sink', at: [H(10.2), 12.0] },   // double vanity, north wall
    { kind: 'rect', rect: [H(10.95), 16.3, 1.3, 1.05], label: '' },   // jewelry cabinet in its niche
    { kind: 'tub', rect: [H(5.35), 16.5, 5.0, 2.4] },   // tub / shower on the SOUTH wall, butting the laundry
    { kind: 'toilet', at: [H(5.3), 12.4] },
    { kind: 'appliance', rect: [H(4.0), 19.3, 2.4, 2.4], label: 'dryer' }, { kind: 'appliance', rect: [H(8.8), 19.3, 2.4, 2.4], label: 'washer' },
    { kind: 'appliance', rect: [H(0.2), 25.3, 2.8, 3.0], label: 'fridge' },
    { kind: 'appliance', rect: [H(0.2), 29.0, 2.5, 2.6], label: 'range' },
    { kind: 'counter', rect: [H(0.2), 32.8, 7.3, 2.0] },
    { kind: 'sink', at: [H(2.5), 33.8] },
    { kind: 'rect', rect: [H(4.6), 27.8, 2.0, 5.0], label: 'bar', vertical: true },
    // LIVING ROOM, corrected 27 Dec 2026 from Jeff's photos: the sofa stands with its back along the half wall and the full wall, the glass end table fills the
    // rest up to the free end. Nothing stands past that end: it is the way into the dining room.
    { kind: 'sofa', rect: [H(15.25), 18.6, 3.1, 5.9], label: 'sofa', vertical: true },
    { kind: 'rect', rect: [H(15.35), 24.65, 1.75, 1.65], label: '' },   // glass end table with a lamp
    { kind: 'rect', rect: [H(15.35), 16.9, 1.5, 1.5], label: '' },   // lamp table at the far end
    { kind: 'rect', rect: [H(21.2), 19.6, 2.6, 3.8], label: 'coffee table', vertical: true },
    { kind: 'rect', rect: [H(22.85), 25.6, 3.5, 3.0], label: 'armchair' },
    { kind: 'rect', rect: [H(23.4), 23.4, 2.5, 1.8], label: 'ottoman' },
    { kind: 'table', rect: [H(10.1), 23.1, 3.8, 3.6], label: 'dining', round: true },
    // The fireplace under the TV, from Jeff's photo of 24 Dec 2026: raised brick hearth, white surround, black firebox.
    { kind: 'hearth', rect: [H(27.9), 15.8, 1.52, 5.4], label: 'fireplace', vertical: true },
    { kind: 'tv', rect: [H(29.1), 16.5, 0.3, 4.0], label: 'TV', over: true },
    { kind: 'fan', at: [H(22.2), 22.4] },
    // Jeff 2026-09-25: "it's in the office not the closet" - was drawn from H(30.4), 0.5 ft inside the
    // office's west closet (fclo, H(29.42)..H(30.92)). Now starts just clear of it. Label was "4 monitors".
    { kind: 'rect', rect: [H(31.4), 25.4, 5.0, 2.4], label: 'Angela’s desk · 2 computers · 3 monitors' },
    { kind: 'rect', rect: [H(36.8), 19.0, 2.4, 5.5], label: 'desk' },
    { kind: 'fan', at: [H(34.4), 21.6] },
    { kind: 'bench', rect: [0.9, 32.0, 10.0, 2.0], label: 'workbench' },
    { kind: 'bench', rect: [0.9, 26.0, 2.0, 6.0], label: 'saw', vertical: true },
    { kind: 'fan', at: [7.3, 21.5] },
    { kind: 'wh', at: [12.4, 30.6] },
    { kind: 'grille', rect: [H(26.6), 10.7, 2.0, 0.6], label: 'return 20×25' },
  ];

  // outside the walls
  const yard = [
    { kind: 'box', rect: [H(40.2), 11.2, 4.0, 4.0], label: 'A/C PACKAGE UNIT', sub: '2.5 ton · on pad', color: '#5b6b7a' },
    { kind: 'box', rect: [H(40.2), 23.4, 3.2, 2.2], label: 'B-HYVE', sub: 'timer', color: '#1a9c7a' },
    { kind: 'box', rect: [H(40.2), 26.4, 3.2, 2.2], label: 'VALVE BOX', sub: 'irrigation', color: '#1a9c7a' },
    { kind: 'deck', poly: [[H(KB), ED], [H(KB + 26), ED], [H(KB + 26), 38.5], [H(KB), 38.5]], label: 'BACK DECK', sub: '26 ft from the kitchen jog · elevated · stairs at the west end' },
    { kind: 'steps', rect: [H(7.9), 38.5, 4.0, 3.6], label: 'stairs down' },
    { kind: 'firepit', at: [H(20), 43.0], r: 1.6, label: 'fire pit' },
    { kind: 'mast', rect: [H(36.3), 33.2, 6.6, 3.4], label: 'ROOF MAST', sub: 'weather-station mast on the roof · drawn here for space' },
    { kind: 'crawl', seg: [H(25.5), ED, H(27.3), ED], label: 'crawl space door · under the deck' },
    { kind: 'drive', poly: [[0.6, -8.5], [14.2, -8.5], [14.2, SB], [0.6, SB]], label: 'DRIVEWAY' },
    { kind: 'walk', poly: [[14.2, -4.2], [H(25.17), -4.2], [H(25.17), 0], [H(19.67), 0], [H(19.67), -1.4], [14.2, -1.4]], label: 'walk' },
    { kind: 'steps', rect: [H(19.9), -1.4, 5.0, 1.4], label: '' },
    { kind: 'street', seg: [-6, -8.2, 61, -8.2], label: 'S AZTEC DR' },
    /* Neighbours, from Jeff 2026-09-23 09:44: "Megan is my neighbor to the west and Grandma is to
       the north." In this coordinate system north is -y (the street side) and west is -x, so these
       sit at the top and left edges. Kept INSIDE the fixed viewBox (x -6..61, y -9..45) - anything
       outside it is silently clipped. Orientation only: no property lines, nothing about their
       houses, and never anything about their devices. */
    { kind: 'neighbor', at: [-3.6, 21], label: 'MEGAN', sub: 'west', rot: -90 },
    { kind: 'neighbor', at: [42, -8.9], label: 'GRANDMA', sub: 'north, across the street' },
  ];

  const cats = [
    { id: 'NET', name: 'Network & Power', color: '#1d5fbf' },
    { id: 'CAM', name: 'Cameras', color: '#b3261e' },
    { id: 'LIT', name: 'Lighting', color: '#b8860b' },
    { id: 'PLG', name: 'Plugs & Lamps', color: '#e06d10' },
    { id: 'CON', name: 'Door & Window Contacts', color: '#2e8b57' },
    { id: 'LEA', name: 'Leak Sensors', color: '#0f8ea3' },
    { id: 'ZIG', name: 'Zigbee Mesh & Siren', color: '#6b3fa0' },
    { id: 'HVA', name: 'HVAC', color: '#5b6b7a' },
    { id: 'IRR', name: 'Irrigation', color: '#1a9c7a' },
    { id: 'MED', name: 'Media & Voice', color: '#c2185b' },
    { id: 'APP', name: 'Appliances', color: '#8d6e63' },
    { id: 'LAB', name: 'Lab & Studio', color: '#4e7d0e' },
    { id: 'OTH', name: 'Other', color: '#455a64' },
  ];

  // devices: n, name, cat, x, y, [note]. Jeff's 22 Sep 2026 markup, re-fitted to the corrected rooms.
  const D = (n, name, cat, x, y, note) => ({ n, name, cat, x, y, note: note || '' });
  const devices = [
    D(1, 'AT&T gateway BGW320', 'NET', H(16.3), 0.9),
    D(2, 'The Beast (301Server)', 'NET', H(16.3), 2.2, 'CodeProject.AI host · Jeff’s PC'),
    D(3, 'Beehive (Home Assistant, Beelink J45)', 'NET', H(17.5), 0.9),
    D(4, 'Network switch', 'NET', H(17.5), 2.2),
    D(5, 'APC BN600 UPS', 'NET', H(18.7), 0.9),
    D(6, 'TP-Link RE200 (wired access point)', 'NET', H(18.7), 2.2),
    D(7, 'Garage PC', 'NET', 2.6, 33.1, 'on the workbench'),
    D(8, 'Zigbee coordinator + antenna', 'NET', H(14.2), 1.3),
    D(9, 'Bluetooth dongle', 'NET', 1.8, 29.6),
    D(10, 'Front doorbell camera', 'CAM', H(20.4), 3.0),
    D(11, 'Driveway camera', 'CAM', 0.4, 7.4),
    D(12, 'Front right camera', 'CAM', H(40.2), 2.6),
    D(13, 'Back left camera', 'CAM', H(38.0), 35.0, 'on the roof mast'),
    D(14, 'Backyard camera', 'CAM', H(20), 43.0, 'at the fire pit'),
    D(15, 'Garage camera (mains Mini)', 'CAM', 6.2, 31.0),
    D(16, 'Bedroom cans · HS220 dimmer', 'LIT', H(9.5), 5.6),
    D(17, 'Kitchen / dining cans · HS220 dimmer', 'LIT', H(6.0), 27.4),
    D(18, 'Living room cans · HS220 dimmer', 'LIT', H(22.0), 20.2),
    D(19, 'Master bath cans · HS210', 'LIT', H(10.4), 11.7),
    D(20, 'Garage light · YM2108T', 'LIT', 5.7, 19.1),
    D(21, 'Jeff’s bed lamp', 'PLG', H(0.9), 1.1),
    D(22, 'Angela’s bed lamp', 'PLG', H(0.9), 9.9),
    D(23, 'Garage fan plug', 'PLG', 13.9, 28.2, 'fan and ionizer on the new vent box beside the water heater (photo 27 Dec 2026)'),
    D(24, 'Hot water pump', 'PLG', 11.0, 31.5, 'at the water heater'),
    D(25, 'Front door contact', 'CON', H(22.4), 4.5),
    D(26, 'Back deck door contact', 'CON', H(20.2), 28.4),
    D(27, 'Garage man door contact', 'CON', 1.5, 19.2),
    D(28, 'Garage door down contact', 'CON', 7.3, 9.5),
    D(29, 'Mailbox contact', 'CON', -3.0, -7.4, 'at the street'),
    D(30, 'Spare contact 1', 'CON', H(26.0), 4.2),
    D(31, 'Guest bath leak sensor', 'LEA', H(38.3), 14.2),
    D(32, 'Kitchen sink leak sensor', 'LEA', H(1.3), 33.5),
    D(33, 'Kitchen refrigerator leak sensor', 'LEA', H(2.4), 24.6),
    D(34, 'Garage repeater plug', 'ZIG', 13.2, 21.8),
    D(35, 'Floating repeater plug', 'ZIG', H(36.6), 16.0),
    D(36, '301 alarm siren', 'ZIG', H(27.6), 13.2),
    D(37, 'A/C package unit', 'HVA', H(42.2), 13.2),
    D(38, 'Return grille 20 × 25', 'HVA', H(27.6), 11.6),
    D(39, 'Thermostat · Meross MTS300 (LIVE 2026-10-26)', 'HVA', H(25.9), 11.6, 'climate.hcc_thermostat on the LUX plate landing (R brown-via-wire white/W, G=green, Y=yellow, Rc-Rh jumper kept). 192.168.1.122, UUID 2510...2244b2, port 80 open, Matter port 5540 closed (plain MTS300). Trim is retuned every 15 min by automation.hcc_thermostat_tracks_the_living_room_weather_station_calibration to match the living-room weather station - HA is NOT in the control path, so the stat keeps its own cycling and compressor protection.'),
    D(41, 'Garage opener · SONOFF MINI-D', 'HVA', 7.5, 17.6),
    D(42, 'B-hyve timer', 'IRR', H(41.8), 24.5),
    D(43, 'Zone 1 · front right', 'IRR', H(7.5), -2.6),
    D(44, 'Zone 2 · front left', 'IRR', H(33.5), -2.6),
    D(45, 'Zone 3 · back left', 'IRR', H(30.0), 40.2),
    D(46, 'Zone 4 · back right', 'IRR', 7.5, 38.2),
    D(47, 'Zone 5 · right side drive', 'IRR', 2.6, 3.4),
    D(48, 'Garden zone', 'IRR', H(43.6), 38.0),
    D(49, 'Living room TV', 'MED', H(28.0), 17.6, 'above the fireplace'),
    D(50, 'Fire TV Stick 4K Max', 'MED', H(28.0), 19.2),
    D(51, 'Apple TV', 'MED', H(18.3), 5.7),
    D(52, 'Master bedroom TV (Vizio)', 'MED', H(18.3), 4.3),
    D(53, 'Garage TV (24in Toshiba)', 'MED', 5.8, 33.6, 'above the workbench · studio screen on the Acer HDMI (reads TSB / TOSHIBA-TV, 11-14)'),
    D(54, 'Living room Echo Dot', 'MED', H(15.1), 20.5, 'on the half wall, at the end where the full wall begins (photo 27 Dec 2026)'),
    D(55, 'Master bedroom Echo Dot', 'MED', H(1.4), 1.6, 'Alexa serial G6G1 (media_player.all_devices_echo_dot). Jeff 15 Dec 2026 10:08: heard the test announcement for this Dot in the master bedroom. Its address (.82 or .161) is not yet proven.'),
    D(56, 'Vizio sound bar', 'MED', H(18.3), 7.1, 'Jeff 15 Dec 2026: in use, master bedroom. Not on the router 12-14.'),
    D(57, 'Washer', 'APP', H(9.2), 20.5),
    D(58, 'Dryer', 'APP', H(5.25), 20.5),
    D(59, 'Stove / range', 'APP', H(1.3), 30.3),
    D(60, 'Refrigerator', 'APP', H(1.6), 26.8),
    D(61, 'Dishwasher', 'APP', H(4.0), 33.8),
    D(62, 'Sharky dock', 'OTH', H(10.3), 28.5),
    D(63, 'Electrical panel', 'OTH', 1.6, 11.8),
    D(64, 'Water meter', 'OTH', H(43.0), -3.2),
    D(65, 'Gas meter', 'OTH', H(40.4), 6.6),
    D(66, 'Electric meter', 'OTH', -0.9, 10.2),
    D(67, 'Weather station', 'OTH', H(39.6), 35.0, 'on the roof mast'),
    D(68, 'Antenna', 'NET', H(41.2), 35.0, 'on the roof mast'),
    D(69, 'RE200 (second)', 'NET', H(37.3), 22.8),
    D(70, 'Ethernet jack', 'NET', H(26.0), 2.8),
    D(71, 'Ethernet jack / network switch', 'NET', H(36.2), 24.9),
    D(72, 'Garage door keypad', 'OTH', 12.6, 7.3),
    D(73, 'Garage door push button', 'OTH', 13.2, 20.4),
    D(74, 'Garage Bluetooth speaker', 'MED', 4.4, 33.1),
    D(75, 'Irrigation valve box', 'IRR', H(41.8), 27.5),
    D(76, 'Irrigation shut-off (crawl space, right of the door)', 'IRR', H(38.0), 30.7),
    D(77, 'East-end house lights GFCI (crawl space)', 'OTH', H(39.4), 30.7),
    D(78, 'Deck TV + Roku', 'MED', H(27.5), 30.9),
    // 79 was added by Jeff on the plan 25 Sep (artifact db); written in here too so the HCC app copy,
    // which has no db, shows it. 80 = the mower, Jeff 25 Sep: "You can add the mower to the garage".
    D(79, 'Grandfather clock + QFX PBX-BF120 speaker', 'MED', 43.5, 27, 'Westminster chimes every 15 min (quiet 10:01 PM-6 AM), 6 AM weather, 10 PM forecast + moon, spoken warnings. HA is the clock; the Beast plays it over Bluetooth. Speaker is PORTABLE - confirm its real spot before trusting the distance.'),
    D(80, 'Toro TimeMaster mower + sensor box', 'OTH', 7.2, 26.3, 'ESP32 box on the mower reports every 5 min while parked; silent while mowing'),
    // 81-83 added 1 Oct 2026: the three computers that got DHCP reservations on 30 Sep but had never
    // been drawn. POSITIONS ARE PROVISIONAL - each is placed in the room its own hostname names, not
    // from Jeff's markup like every other dot on this plan. Drag them in edit mode and they stick.
    D(81, 'Acer laptop (JeffsLapTop) - studio brain', 'NET', 8.6, 33.1, 'Acer Aspire E5-576 · MOVED to the garage bench 11-13/14: runs the HCC Studio Driver, OBS, Kiyo, Dell + Toshiba. Wired on the USB gigabit adapter. Spot on the bench provisional - drag it'),
    D(82, 'Lenovo laptop (GarageLaptop)', 'NET', 4.0, 29.8, 'Lenovo B570 on Ubuntu · position provisional - drag it'),
    D(83, 'KitchenPC', 'NET', H(10.85), 22.5, 'on an arm on the wall right of the pantry doors, above the switches (Jeff 24 Sep and photo 27 Dec 2026)'),
    // 84-85 added 7 Oct 2026 (Jeff): Angela's two work computers, BOTH IN THE OFFICE.
    // One is hardwired again off the new 8-port switch, the other is on Wi-Fi. Positions are
    // inside the office rect but PROVISIONAL - Jeff has not said which desk each sits at.
    D(84, 'Angela work PC (wired)', 'NET', H(32.0), 18.5, 'hardwired off the new 8-port switch, 7 Oct 2026 - position provisional, drag it'),
    D(85, 'Angela work PC (Wi-Fi)', 'NET', H(36.5), 18.5, 'on Wi-Fi - position provisional, drag it'),
    // 86 added 7 Oct 2026 (Jeff): THE BLUETOOTH DONGLE IS NOT AT THE BEAST. It sits on a USB
    // extension run out toward the clock (28 Sep), in the hallway, which this plan's own room
    // label calls 'open to the living room' - hence the direct line of sight Jeff describes.
    // Jeff 7 Oct: '15ft from the dongle with direct line of sight'. Placed at exactly 15.0 ft
    // from the clock dot (43.5, 27). MEASURE BLUETOOTH RANGE FROM THIS DOT, NOT FROM DEVICE 2 -
    // the Beast is 27.7 ft away in the master bedroom and that number is misleading.
    // 87-92 added 14 Nov 2026 (Jeff: "update the house map with all these additions ... I want them on
    // there being monitored"). THE LAB at the garage bench - docs/projects/lab_studio_build_2026-11-14.md.
    // Spots along the bench are PROVISIONAL (the bench layout is not taped yet) - drag them.
    // 87 + 88 are LIVE in Home Assistant (hcc-studio.ps1 on the Acer, every 5 min). 89-92 have no HA entity.
    D(87, 'HCC Studio Driver (on the Acer)', 'LAB', 9.4, 32.6, 'scheduled task on the Acer every 5 min: meters the bench light through the Kiyo and publishes to HA. Off when the Acer is off - that is black, not a fault.'),
    D(88, 'Razer Kiyo Pro - overhead bench cam + LIGHT METER', 'LAB', 10.2, 32.6, 'on the overhead boom; the camera IS the light meter (ffmpeg luma). 100+ YAVG = lit enough for the camera. While OBS records, OBS owns it and the meter pauses.'),
    D(89, 'Dell P2012H - microscope monitor', 'LAB', 7.4, 32.5, '20in TN on the Acer VGA, 1600x900, microscope-only (OBS projector). Recess tilts by sinking the BACK edge. No HA entity.'),
    D(90, 'Jiusion USB microscope', 'LAB', 7.4, 33.5, 'lands week of 16 Nov 2026 · USB into the Acer -> OBS -> Dell. Test-Microscope.ps1 is waiting. No HA entity yet.'),
    D(91, '32in onn TV (Miracast)', 'LAB', 3.6, 32.5, 'wireless screen from the Acer, on purpose - no HDMI cable. No HA entity.'),
    D(92, 'Bench lights - 2x4 booms + ~25 ft LED strip', 'LAB', 9.0, 33.6, 'key / fill / rim overhead, task strip over the work. Not yet switched by HA - the actuator waits on the LED reel label (OPEN_ITEMS #300). Its level shows on 88.'),
    D(93, 'Smoke + CO detector (Kidde, hallway)', 'OTH', H(21.5), 13.2, 'Kidde HomeSafe on Wi-Fi, 192.168.1.134 (BGW320 census 11 Dec 2026). Hallway per the record; exact spot provisional - drag it. Fire/CO chain: hcc_smoke_co_alarm.'),
    // 94-96 added 11 Dec 2026 from the BGW320 census + the record (docs/inventory/NETWORK_MAP.md). Spots provisional - drag them.
    D(94, 'AirTV Anywhere (antenna DVR)', 'MED', H(19.9), 2.2, 'AirTV3 at 192.168.1.184, wired through the 10-port switch on gateway LAN-1 (NETWORK_MAP 10-20). 4 tuners, 1 TB built in. Exact spot provisional - drag it.'),
    D(95, 'HP OfficeJet 4650 printer', 'OTH', H(34.5), 20.2, 'HP444BD6 at 192.168.1.208, a client of the office RE200 (NETWORK_MAP 09-03). Exact spot provisional - drag it.'),
    D(97, 'Amazon Echo, full size (Echo-2E4)', 'MED', 11.8, 33.4, 'Alexa serial 90F0...02E4 (media_player.all_devices_amazon_echo). Jeff 15 Dec 2026: in the lab / workshop. He gave the room, not the spot - exact spot provisional, drag it.'),
    D(98, 'House Alarm plug (Tuya)', 'PLG', H(26.0), 14.4, 'the #228 House Alarm plug. Jeff 15 Dec 2026: in the hallway. He gave the room, not the outlet - exact spot provisional, drag it.'),
    D(96, 'Sylvania Wi-Fi lamp plugs (x3 online)', 'PLG', H(24.0), 21.0, '192.168.1.200 / .202 / .205 (Tuya OUI 10:d5:61). The living-room Sylvania SMART+ plugs - vendor-locked, cannot join HA (settled 13 Aug). No lamp: nothing reports them.'),
    D(86, 'Bluetooth dongle (clock link)', 'NET', 43.5, 12.0, 'QGOO Class 1 BT 5.3, Actions ATS2851, on a USB extension in the hallway - 15 ft line-of-sight to the QFX by the clock. Range is measured from HERE, not from the Beast.'),
  ];

  /* ADDRESSES — added 1 Oct 2026, from docs/inventory/NETWORK_MAP.md (the BGW320 census and its
     label layer) and docs/computers/NETWORK_PLAN.md step 3 (DHCP reservations, 30 Sep 2026).

     "fixed" = a reservation on the gateway, so the address survives a reboot. That matters here:
     every drive mapping and script in this house points at an IP, and on 29 Sep the Lenovo drifted
     .173 -> .158 and the Acer .176 -> .159 overnight and broke the lot.

     A BLANK IS DELIBERATE, NOT A MISSING LOOKUP. Most devices on this plan have no address of their
     own: the contacts, leak sensors and repeater plugs are Zigbee, the clock speaker and the garage
     speaker are Bluetooth, and the switch, the UPS and the Ethernet jacks are passive. (The old line
     here said the Kasa dimmers never joined the Wi-Fi - wrong: on 11 Dec 2026 all four matched by MAC
     between the BGW320 list and HA's device registry.) Do not fill one in by inference — the census has a standing
     list of addresses that were guessed wrong and disproven (.198, .166, .171), and the rule there
     is "do not re-guess these". Only MAC-vendor or unplug-test evidence goes in this table.

     The irrigation zones carry their Home Assistant entity ids rather than an IP, because that is
     what addresses them; all six are named after where they water, not after the vendor. */
  const IP = {
    1: '192.168.1.254',                      // AT&T BGW320-500 gateway
    2: '192.168.1.194 · fixed',              // the Beast / 301SERVER
    3: '192.168.1.66 · fixed',               // Beehive (Home Assistant)
    7: '192.168.1.121 / .212 · offline',     // Garage PC, HP TouchSmart - down since the extender retirement
    16: '192.168.1.180',                     // Bedroom HS220 - BGW320 MAC = HA device registry MAC, 11 Dec 2026
    17: '192.168.1.179',                     // Kitchen HS220 - same MAC match
    18: '192.168.1.178',                     // Livingroom HS220 - same MAC match
    19: '192.168.1.181',                     // Masterbath HS210 - same MAC match
    21: '192.168.1.224',                     // Tuya socket, MAC-embedded id ESP_DFE142
    22: '192.168.1.171',                     // Angela's Bed Lamp - Tuya LAN broadcast gwId ebd759ad... = HA device 'Angela's Bed Lamp', 12 Dec 2026
    23: '192.168.1.170',                     // Tuya socket, ESP_DFC785
    24: '192.168.1.209',                     // Hot water pump socket - Tuya LAN broadcast gwId eb8308e1... = HA 'Hot Water Circulation Pump', 12 Dec 2026
    39: '192.168.1.122',                     // Meross MTS300 thermostat - MAC match, 11 Dec 2026
    41: '192.168.1.183',                     // SONOFF MINI-D garage relay - MAC 28:05:a5:9e:88:f0 (record, 11-15)
    42: '192.168.1.187 · off since 12-09 (winterized)', // B-hyve Water Hog - Orbit OUI 44:67:55, joined within 9 s of the cloud record. BGW320 12-14: MAC 44:67:55:43:3e:52 off, last 12-09 16:21 = the winterizing, not a fault
    43: 'switch.z1_front_right',
    44: 'switch.z2_front_left',
    45: 'switch.z3_back_left',
    46: 'switch.z4_back_right',
    47: 'switch.z5_right_side_drive',
    48: 'switch.garden',
    50: '192.168.1.215 · fixed',             // Fire TV Stick, the PiPup target
    51: '192.168.1.104 · wired',             // Apple TV 4K: AirPlay /info on .104 returns deviceID 36:AA:51:C3:90:90 = HA's apple_tv identifier, 11 Dec 2026
    54: '192.168.1.186',                     // Echo Dot - Amazon OUI fc:49:2d
    56: 'not on the network (was .68, VIZIOCastAudio4523)', // BGW320 12-14: no .68 and no '4523' at all; .68 does not ping. The router has VIZIOCastAudio9927 (a0:6a:44:52:d4:26, LAN-1), off since 10-26 - NOT proven to be this soundbar. Jeff 15 Dec 2026: still in use, master bedroom
    62: '192.168.1.231',                     // Sharky - Tuya LAN broadcast gwId eb5e904f... = HA 'Sharky' (BL20 Pro), 12 Dec 2026
    69: '192.168.1.196 · wired AP',          // the office RE200 on Cat6 backhaul - admin at http://192.168.1.196
    79: 'Bluetooth to the Beast (192.168.1.194) · HCC-Scripts\\chime_listener.py',
    67: 'Weather Underground station · console 192.168.1.195',
    80: '192.168.1.232',                     // mower ESP32 - confirmed by 5-min heartbeat timing
    81: '192.168.1.159 USB-Ethernet · Wi-Fi link-local only, .176 unassigned',            // 2026-11-13 MEASURED, supersedes the 10-24 note below: the Acer is DUAL-HOMED. It now answers on .159 via a USB gigabit Ethernet adapter (ASIX VID_0B95 PID_1790); .176 is still assigned to its Wi-Fi but returns 'Destination host unreachable'. SSH to .159 as jeffl returns hostname JeffsLapTop, TTL=128 (Windows). .159 does NOT belong to the Lenovo - the Lenovo holds only .158. Pointing anything at .176 is what left the Deskflow client in SYN-SENT. [10-24, now stale: Ethernet is NOT connected here (0 bps / 169.254); .159 belongs to the LENOVO's Wi-Fi.]
    82: '192.168.1.158 wired (only address)', // 2026-11-13 MEASURED: `ip -4 -o addr` on the Lenovo lists exactly ONE address, 192.168.1.158 on enp3s0. It does NOT hold .159 any more - that is the Acer now. [10-24: .158 MOVED onto the wired NIC (1000Mb/s full duplex); Wi-Fi was demoted to .159 as a fallback.] Needs arp_ignore=1 / arp_announce=2 or the Wi-Fi NIC answers ARP for .158 and the gigabit run is silently bypassed. [BGW320 12-14: lists its MAC f0:de:f1:f2:77:52 as off / allocation 'pending' since 10-24, yet .158 pings and arp maps it to that MAC - the router's list is wrong about it; cause not checked.]
    83: '192.168.1.192 · fixed',                     // KitchenPC (HP TouchSmart). The comment that used to sit here described a different device entirely - copy-paste error. Link reads 100Mb/s: the far end never advertises gigabit on three separate ports INCLUDING straight into the gateway, so the kitchen cable run or this PC's own jack is the fault.
    91: '192.168.1.241',                     // 32onnRokuTV - router name, matches the record
    94: '192.168.1.184 · wired',             // AirTV3, MAC 88:b6:ee:c7:06:e4 (label e5 = its radio)
    95: '192.168.1.208',                     // HP OfficeJet 4650, MAC 30:e1:71:44:4b:d6
    96: '192.168.1.200 / .202 / .205',       // Sylvania SMART+ plugs, Tuya port 6668 (NETWORK_MAP 08-13)
    97: '192.168.1.166',                     // full-size Echo, MAC 00:fc:8b:23:64:87, hostname was dp-730602E4 (= its Alexa serial)
    98: '192.168.1.133',                     // House Alarm Tuya plug (#228), MAC d8:fc:92:4d:a4:fc, router name lwip0
    93: '192.168.1.134',                     // Kidde HomeSafe - MAC match, 11 Dec 2026
  };
  devices.forEach(d => { if (IP[d.n]) d.ip = IP[d.n]; });

  /* ON THE ROUTER, NOT YET ON THE MAP — BGW320 devices.ha, 14 Dec 2026 12:0x, re-read 12:25
     (docs/network/router_census_2026-12-14.md, section A). Live on the network but with no dot,
     because NOBODY HAS SAID WHERE THEY ARE. They deliberately carry NO x/y: a position here would be
     a guess, and this plan is drawn from Jeff's markup and measurements only. When Jeff places one,
     it becomes a numbered device above. Identities are cited from docs/inventory/NETWORK_MAP.md
     (12-12 table) - 'probable' / 'likely' means exactly that and is not to be promoted by inference.
     Cameras are frozen: the two Blink rows are listed from the router page only, never probed. */
  const unplaced = [
    { ip: '192.168.1.82', mac: '34:af:b3:e1:e0:c0', router: 'Linux', link: 'Wi-Fi 2.4', cat: 'MED', name: 'Echo Dot (G6G1 or GRA22)', note: 'one of these two is the master bedroom Dot (#55, G6G1, Jeff 15 Dec); which address is which is unproven. HA holds the Dots’ serials (G6G1AA…, GRA22H…) but no MACs, so only an unplug test can tell them apart. MAC maker (Wireshark OUI registry, 15 Dec): Amazon' },
    { ip: '192.168.1.161', mac: '8c:19:52:9d:ca:1c', router: 'Linux', link: 'Wi-Fi 2.4', cat: 'MED', name: 'Echo Dot (the other of G6G1 / GRA22)', note: 'GRA22: the 15 Dec test announcement was not heard (likely low volume); room not known. MAC maker (Wireshark OUI registry, 15 Dec): Amazon' },
    { ip: '192.168.1.201', mac: '00:6b:9e:ce:51:ae', router: 'Sony BDP', link: 'Wi-Fi 2.4', cat: 'MED', name: 'older Vizio TV', note: 'PROBABLY the master bedroom E600i-B3 (#52) - probable only, so not put on #52. Answers ping with TTL 64. MAC maker (Wireshark OUI registry, 15 Dec): Vizio' },
    { ip: '192.168.1.119', mac: 'ac:b4:80:9b:0e:b8', router: 'VC-E-L-2T3HD74', link: 'Ethernet LAN-3', cat: 'OTH', name: 'Dell Windows PC (corporate-style name)', note: 'NOT a Vizio TV (corrected 15 Dec): MAC maker Dell (Wireshark OUI registry), answers ping with TTL 128 = Windows, gigabit wired on LAN-3, and "2T3HD74" has the 7-character form of a Dell service tag. Whose PC it is was not checked (LAN-3 is where Angela’s work machine WS-SD00PJBA also plugs in) - ask Jeff' },
    { ip: '192.168.1.204', mac: '48:5f:2d:55:9f:9d', router: 'Linux', link: 'Wi-Fi 2.4', cat: 'CAM', name: 'likely the Blink Sync Module', note: 'not probed - cameras frozen. MAC maker: Amazon (Blink’s parent), which fits a Blink unit but does not prove which' },
    { ip: '192.168.1.214', mac: '40:89:c6:19:55:b7', router: 'Blink-Device', link: 'Wi-Fi 2.4', cat: 'CAM', name: 'a Blink camera (one of the 6)', note: 'which camera is not mapped; not probed - cameras frozen. MAC maker (Wireshark OUI registry, 15 Dec): Amazon' },
    { ip: '192.168.1.123', mac: 'ee:67:dd:2d:0a:90', router: 'iPhone', link: 'Wi-Fi 5', cat: 'OTH', name: 'iPhone', note: 'a phone, private (randomised) MAC - moves with its owner, never placed' },
    { ip: '192.168.1.157', mac: 'ca:cc:02:e7:fb:e8', router: 'iPhone', link: 'Wi-Fi 5', cat: 'OTH', name: 'iPhone', note: 'a phone, private (randomised) MAC - moves with its owner, never placed' },
    { ip: '192.168.1.109', mac: '10:d0:7a:8f:1f:f7', router: 'android-2dc969f4132d9ca', link: 'Wi-Fi 2.4 GUEST network', cat: 'OTH', name: 'UNIDENTIFIED Android device', unidentified: true, note: 'on the guest SSID, isolated from the LAN. NETWORK_MAP only says "an Android device (?)". Do not guess - ask Jeff what it is. MAC maker: AMPAK (a Wi-Fi chip maker used in many Android boxes and tablets) - that names the radio, not the device' },
  ];

  // recessed cans, grouped to their dimmer — counts from the lighting plan: bedroom 9, kitchen/dining 9, living 8, garage 8
  const cans = {
    // bedroom cans from Jeff's photos 25 Sep: 3 in the soffit over the headboard, 2 in the TV-wall soffit,
    // 2 on the window side and 2 on the doorway side of the vaulted ceiling
    16: [[1.0, 2.6], [1.0, 5.5], [1.0, 8.4], [18.9, 4.2], [18.9, 9.2], [10.6, 2.8], [14.6, 2.8], [10.6, 8.2], [14.6, 8.2]].map(([a, b]) => [H(a), b]),
    17: [[2.6, 24.4], [6.6, 24.4], [10.6, 24.4], [14.4, 24.4], [2.6, 27.6], [10.6, 27.6], [14.4, 27.6], [2.6, 31.2], [5.8, 31.2]].map(([a, b]) => [H(a), b]),
    18: [[17.6, 17.4], [22.2, 17.4], [26.8, 17.4], [17.6, 22.2], [26.8, 22.2], [17.6, 27.0], [22.2, 27.0], [26.8, 27.0]].map(([a, b]) => [H(a), b]),
    19: [[6.4, 15.0], [9.6, 15.0], [5.3, 12.2]].map(([a, b]) => [H(a), b]),
    20: [[3.6, 12.5], [10.6, 12.5], [3.6, 18.0], [10.6, 18.0], [3.6, 23.5], [10.6, 23.5], [3.6, 29.0], [10.6, 29.0]],
    office: [[32.2, 17.6], [36.6, 17.6], [32.2, 22.1], [36.6, 22.1], [32.2, 26.6], [36.6, 26.6]].map(([a, b]) => [H(a), b]),   // Jeff 22 Sep: six cans, no smart switch on them
  };

  /* Ductwork — the Rev D scope (21 Sep 2026) on the plan. Trunk + return run in the crawl space
     under the hallway line; the return rises into the hall's north wall to the 20 × 25 grille.
     Register positions are drawn to the room, NOT measured: drag them in edit mode. */
  const duct = {
    unit: { x: H(40.2), y: 11.2, w: 4.0, h: 4.0 },
    supplyY: 13.6,
    returnY: 15.6,
    trunk: [
      { from: H(HW), to: H(32.5), size: 16, status: 'existing' },
      { from: H(32.5), to: H(12.5), size: 14, status: 'existing' },
      { from: H(12.5), to: H(3.0), size: 12, status: 'existing', capped: true },
    ],
    ret: { size: 18, status: 'new', turnX: H(27.6), grilleY: 11.0 },   // 18" = Jeff's call 09-23 (room to tap a master-bedroom return later)
    branches: [
      { id: 'gbath', room: 'Guest bath', size: 6, status: 'existing', reg: [H(36.4), 10.4] },
      { id: 'office', room: 'Office', size: 6, status: 'existing', reg: [H(36.6), 28.4] },
      { id: 'gbed', room: 'Guest bedroom', size: 7, status: 'existing', reg: [H(27.2), 1.0] },
      { id: 'living', room: 'Living room', size: 7, status: 'new', was: 6, reg: [H(24.5), 28.3] },
      { id: 'master', room: 'Master bedroom', size: 7, status: 'new', was: 6, reg: [H(12.1), 0.8] },   // photo: floor register under the left side of the arched window
      { id: 'dining', room: 'Dining room', size: 7, status: 'new', was: 6, reg: [H(9.4), 28.6] },
      { id: 'mbath', room: 'Master bath', size: 6, status: 'existing', reg: [H(9.0), 15.6] },   // moved into the bath with the 25 Sep re-draw (was in what is now the closet) - drawn, not measured
      // Jeff 2026-09-25 09:10: "the garage vent is going the wrong way it will come out were the hot
      // water heater is". Was drawn north to the garage FRONT (reg 13.5, 11.3). Now: saddle tap on
      // the side of the 12" trunk, run SOUTH in the crawl space, west through the brick at the back of
      // the garage, register on the wall beside the water heater (WH at 12.4, 30.6).
      { id: 'garage', room: 'Garage', size: 7, status: 'new', reg: [13.6, 28.2], side: true, tapX: H(4.6), viaY: 28.2, note: 'saddle tap on the SIDE of the 12" trunk · south in the crawl space · through the brick by the water heater · up the garage wall · damper at the register' },
    ],
    wire: { from: [H(40.2), 12.6], to: [H(25.9), 11.6] },
    scope: [
      ['Unit connections', 'New square-to-round transitions on both supply and return at the package unit. Remove the existing twisted connections.'],
      ['Return', 'New 18" insulated flex straight back from the unit, a sheet-metal 90 across the supply trunk, a second sheet-metal 90 into the return filter grille. 18" runs about 563 ft/min at 995 CFM (16" would be ~713, the Manual D flex maximum) — Jeff chose 18" on 23 Sep to leave room for a master-bedroom return later.'],
      ['Return filter grille', 'The existing 20 × 25 grille stays — 3.5 sq ft of face, about 287 ft/min at design airflow.'],
      ['Upgrade 6" → 7"', 'Dining room, master bedroom, living room — each with a new saddle tap, balancing damper and boot. 7" not 8": the installer (John) set it on site, Jeff 23 Sep.'],
      ['New 7" garage run', 'Saddle tap on the side of the 12" supply trunk (not off the trunk end); run SOUTH in the crawl space to the back of the garage; core through the brick beside the water heater and seal; turn up and run up the garage wall to a boot and brown register; balancing damper at the register, inside the garage.'],
      ['Existing to remain', 'Supply trunk 16" → 14" → 12" with reducers; master bath 6", guest bedroom 7", office 6", guest bath 6". Inspect, re-seal, re-strap. Replace a run only if physically damaged — not for damp insulation.'],
      ['All flex', 'Fully extended, no kinks, sags or compression; supported per manufacturer; every joint sealed with mastic or UL 181 tape. State the insulation R-value on the quote.'],
      ['Thermostat', 'New 18 AWG thermostat wire with C-wire from the unit to the thermostat; install the owner’s thermostat.'],
      ['Start-up, on the invoice', 'Supply and return static pressure, dampers balanced, blower airflow set and recorded, refrigerant leak-detection tested where equipped.'],
      ['Clean-up', 'Old equipment and debris removed.'],
    ],
  };

  // exterior facts for quantities (gutters, brick, roof)
  const exterior = {
    gableSpans: 25,   // ft of front wall under the two gables (master ≈ 15, guest ≈ 10) — no gutter there
    notes: 'Brick veneer on every wall. The front has two gables (no gutter on a gable end); the back and both sides are eaved. Roof pitch and overhang are not measured — set them below.',
  };

  const meta = {
    title: 'Loewen House Plan',
    address: '301 S Aztec Dr · White House, TN 37188',
    rev: 'Rev 2',
    date: '22 Sep 2026',
    scaleNote: 'Shell from the Bosch GLM 20 laser walk of 22 Sep 2026 · rooms from the laser + every photo · 1 ft grid',
  };

  return { G, SB, HW, ED, KJ, KB, H, outline, rooms, dashedWalls, halfWalls, stubWalls, shutDoors, doors, bigDoors, windows, fixtures, yard, cats, devices, unplaced, cans, duct, exterior, meta };
})();
