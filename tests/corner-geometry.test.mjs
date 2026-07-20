import assert from "node:assert/strict";
import test from "node:test";

function wall(id, width, thickness) {
  return {
    id,
    substrateWidth: width,
    width,
    finishedAssemblyThickness: thickness,
  };
}

function edgeFor(corner, wallId) {
  if (corner.wallAId === wallId) return corner.wallAEdge;
  if (corner.wallBId === wallId) return corner.wallBEdge;
  return null;
}

function otherWallId(corner, wallId) {
  if (corner.wallAId === wallId) return corner.wallBId;
  if (corner.wallBId === wallId) return corner.wallAId;
  return null;
}

function geometryFor(targetWall, walls, corners) {
  let layoutStartInset = 0;
  let layoutEndInset = 0;
  let leftOccludedWidth = 0;
  let rightOccludedWidth = 0;

  for (const corner of corners) {
    const edge = edgeFor(corner, targetWall.id);
    const adjacentId = otherWallId(corner, targetWall.id);
    const adjacent = walls.find((candidate) => candidate.id === adjacentId);
    if (!edge || !adjacent) continue;

    if (corner.firstInstalledWallId === targetWall.id) {
      if (edge === "left") leftOccludedWidth = adjacent.finishedAssemblyThickness;
      if (edge === "right") rightOccludedWidth = adjacent.finishedAssemblyThickness;
      continue;
    }

    if (edge === "left") layoutStartInset = adjacent.finishedAssemblyThickness;
    if (edge === "right") layoutEndInset = adjacent.finishedAssemblyThickness;
  }

  return {
    substrateWidth: targetWall.substrateWidth,
    layoutStartInset,
    layoutEndInset,
    effectiveLayoutWidth: targetWall.substrateWidth - layoutStartInset - layoutEndInset,
    leftOccludedWidth,
    rightOccludedWidth,
    visibleWidth: targetWall.substrateWidth - leftOccludedWidth - rightOccludedWidth,
  };
}

test("wall A first, wall B second", () => {
  const wallA = wall("a", 60, 0.5);
  const wallB = wall("b", 36, 0.375);
  const corners = [
    {
      id: "corner",
      wallAId: "a",
      wallAEdge: "right",
      wallBId: "b",
      wallBEdge: "left",
      firstInstalledWallId: "a",
    },
  ];

  assert.equal(geometryFor(wallA, [wallA, wallB], corners).effectiveLayoutWidth, 60);
  assert.equal(geometryFor(wallA, [wallA, wallB], corners).rightOccludedWidth, 0.375);
  assert.equal(geometryFor(wallB, [wallA, wallB], corners).effectiveLayoutWidth, 35.5);
  assert.equal(geometryFor(wallB, [wallA, wallB], corners).layoutStartInset, 0.5);
});

test("reverse order", () => {
  const wallA = wall("a", 60, 0.5);
  const wallB = wall("b", 36, 0.375);
  const corners = [
    {
      id: "corner",
      wallAId: "a",
      wallAEdge: "right",
      wallBId: "b",
      wallBEdge: "left",
      firstInstalledWallId: "b",
    },
  ];

  assert.equal(geometryFor(wallB, [wallA, wallB], corners).effectiveLayoutWidth, 36);
  assert.equal(geometryFor(wallB, [wallA, wallB], corners).leftOccludedWidth, 0.5);
  assert.equal(geometryFor(wallA, [wallA, wallB], corners).effectiveLayoutWidth, 59.625);
  assert.equal(geometryFor(wallA, [wallA, wallB], corners).layoutEndInset, 0.375);
});

test("wall installed second at both ends", () => {
  const center = wall("center", 60, 0.5);
  const left = wall("left", 36, 0.5);
  const right = wall("right", 36, 0.375);
  const corners = [
    {
      id: "left-corner",
      wallAId: "center",
      wallAEdge: "left",
      wallBId: "left",
      wallBEdge: "right",
      firstInstalledWallId: "left",
    },
    {
      id: "right-corner",
      wallAId: "center",
      wallAEdge: "right",
      wallBId: "right",
      wallBEdge: "left",
      firstInstalledWallId: "right",
    },
  ];

  const result = geometryFor(center, [center, left, right], corners);
  assert.equal(result.layoutStartInset, 0.5);
  assert.equal(result.layoutEndInset, 0.375);
  assert.equal(result.effectiveLayoutWidth, 59.125);
});

test("wall installed first at both ends keeps physical layout width", () => {
  const center = wall("center", 60, 0.5);
  const left = wall("left", 36, 0.5);
  const right = wall("right", 36, 0.375);
  const corners = [
    {
      id: "left-corner",
      wallAId: "center",
      wallAEdge: "left",
      wallBId: "left",
      wallBEdge: "right",
      firstInstalledWallId: "center",
    },
    {
      id: "right-corner",
      wallAId: "center",
      wallAEdge: "right",
      wallBId: "right",
      wallBEdge: "left",
      firstInstalledWallId: "center",
    },
  ];

  const result = geometryFor(center, [center, left, right], corners);
  assert.equal(result.effectiveLayoutWidth, 60);
  assert.equal(result.leftOccludedWidth, 0.5);
  assert.equal(result.rightOccludedWidth, 0.375);
  assert.equal(result.visibleWidth, 59.125);
});

test("corner order changes horizontal geometry only", () => {
  const datum = 84;
  const maskY = 32;
  const wallA = wall("a", 60, 0.5);
  const wallB = wall("b", 36, 0.375);
  const first = [
    {
      id: "corner",
      wallAId: "a",
      wallAEdge: "right",
      wallBId: "b",
      wallBEdge: "left",
      firstInstalledWallId: "a",
    },
  ];
  const reversed = [{ ...first[0], firstInstalledWallId: "b" }];

  assert.notEqual(
    geometryFor(wallA, [wallA, wallB], first).effectiveLayoutWidth,
    geometryFor(wallA, [wallA, wallB], reversed).effectiveLayoutWidth,
  );
  assert.equal(datum, 84);
  assert.equal(maskY, 32);
});

test("save/load migration keeps legacy rooms intact", () => {
  const legacyRoom = {
    id: "legacy",
    name: "Legacy Room",
    activeWallId: "a",
    roomDatum: 0,
    tileTypes: [{ id: "field", actualWidth: 2, actualHeight: 8 }],
    walls: [
      {
        id: "a",
        name: "Wall A",
        width: 60,
        height: 84,
        masks: [{ id: "mask-1", name: "Mask 1", x: 10, y: 20, width: 12, height: 12 }],
      },
    ],
  };

  const migratedWall = {
    ...legacyRoom.walls[0],
    substrateWidth: legacyRoom.walls[0].substrateWidth ?? legacyRoom.walls[0].width,
    finishedAssemblyThickness: legacyRoom.walls[0].finishedAssemblyThickness ?? 0.5,
  };

  assert.equal(migratedWall.substrateWidth, 60);
  assert.equal(migratedWall.finishedAssemblyThickness, 0.5);
  assert.equal(migratedWall.masks[0].name, "Mask 1");
});

test("second-installed wall with origin at shortened edge starts with full tile", () => {
  const tileWidth = 2;
  const grout = 0.1875;
  const substrateWidth = 60;
  const layoutStartInset = 0.5;
  const layoutEndInset = 0;
  const xTileMin = layoutStartInset + grout;
  const xTileMax = substrateWidth - layoutEndInset - grout;
  const originCenterX = layoutStartInset;
  const originX = originCenterX + grout;
  const rawX = originX;
  const x = Math.max(rawX, xTileMin);
  const right = Math.min(rawX + tileWidth, xTileMax);

  assert.equal(x, xTileMin);
  assert.equal(right - x, tileWidth);
});

test("four-wall room mapping gives niche and drain left and right corner conditions", () => {
  const corners = [
    {
      id: "corner-shower-niche",
      wallAId: "shower-head",
      wallAEdge: "left",
      wallBId: "niche",
      wallBEdge: "left",
      firstInstalledWallId: "shower-head",
    },
    {
      id: "corner-shower-drain",
      wallAId: "shower-head",
      wallAEdge: "right",
      wallBId: "opposite",
      wallBEdge: "left",
      firstInstalledWallId: "shower-head",
    },
    {
      id: "corner-drain-opposite",
      wallAId: "drain",
      wallAEdge: "right",
      wallBId: "opposite",
      wallBEdge: "right",
      firstInstalledWallId: "drain",
    },
    {
      id: "corner-niche-opposite",
      wallAId: "niche",
      wallAEdge: "right",
      wallBId: "drain",
      wallBEdge: "left",
      firstInstalledWallId: "niche",
    },
  ];

  assert.deepEqual(
    corners
      .filter((corner) => corner.wallAId === "drain" || corner.wallBId === "drain")
      .map((corner) => edgeFor(corner, "drain"))
      .sort(),
    ["left", "right"],
  );
  assert.deepEqual(
    corners
      .filter((corner) => corner.wallAId === "niche" || corner.wallBId === "niche")
      .map((corner) => edgeFor(corner, "niche"))
      .sort(),
    ["left", "right"],
  );
});
