"use client";

import { ReactNode, useMemo, useState } from "react";
import { create } from "zustand";

type OriginMode = "left" | "right" | "center" | "point" | "mask";
type VerticalOriginMode = "bottom" | "top" | "center" | "point" | "mask";
type Orientation = "horizontal" | "vertical";
type WallId = "shower-head" | "drain" | "niche" | "opposite";

type TileType = {
  id: string;
  name: string;
  actualWidth: number;
  actualHeight: number;
  nominalWidth: number;
  nominalHeight: number;
  groutX: number;
  groutY: number;
  color: string;
};

type TileRegion = {
  id: string;
  name: string;
  tileTypeId: string;
  orientation: Orientation;
  color: string;
  priority: number;
  x: number;
  y: number;
  width: number;
  height: number;
  independentOrigin: boolean;
  offsetX: number;
  offsetY: number;
};

type Mask = {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

type Wall = {
  id: WallId;
  name: string;
  width: number;
  height: number;
  xOffset: number;
  yOffset: number;
  originMode: OriginMode;
  originPoint: number;
  originMaskId?: string;
  yOriginMode: VerticalOriginMode;
  yOriginPoint: number;
  yOriginMaskId?: string;
  regions: TileRegion[];
  masks: Mask[];
};

type PlannerState = {
  roomName: string;
  currentRoomId?: string;
  activeWallId: WallId;
  roomDatum: number;
  tileTypes: TileType[];
  walls: Wall[];
  savedRooms: SavedRoom[];
  updateRoomName: (name: string) => void;
  newRoom: () => void;
  saveRoom: () => void;
  deleteRoom: (roomId: string) => void;
  loadRoom: (roomId: string) => void;
  setActiveWall: (id: WallId) => void;
  updateRoomDatum: (value: number) => void;
  updateTile: (tileId: string, patch: Partial<TileType>) => void;
  updateWall: (wallId: WallId, patch: Partial<Wall>) => void;
  addMask: (wallId: WallId, x: number, y: number) => void;
  updateMask: (wallId: WallId, maskId: string, patch: Partial<Mask>) => void;
  deleteMask: (wallId: WallId, maskId: string) => void;
};

type TilePiece = {
  key: string;
  x: number;
  y: number;
  width: number;
  height: number;
  cutouts: TileCutout[];
  color: string;
  regionName: string;
  isFull: boolean;
  isSmall: boolean;
};

type TileCutout = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type SavedRoom = {
  id: string;
  name: string;
  activeWallId: WallId;
  roomDatum: number;
  tileTypes: TileType[];
  walls: Wall[];
};

const initialTiles: TileType[] = [
  {
    id: "field",
    name: "2 x 8 tile",
    actualWidth: 2,
    actualHeight: 8,
    nominalWidth: 2,
    nominalHeight: 8,
    groutX: 0.1875,
    groutY: 0.1875,
    color: "#d7e2dd",
  },
  {
    id: "mosaic",
    name: "2 x 2 mosaic sheet",
    actualWidth: 11.875,
    actualHeight: 11.875,
    nominalWidth: 12,
    nominalHeight: 12,
    groutX: 0.125,
    groutY: 0.125,
    color: "#8fb2bc",
  },
  {
    id: "border",
    name: "3 x 12 border",
    actualWidth: 11.75,
    actualHeight: 2.875,
    nominalWidth: 12,
    nominalHeight: 3,
    groutX: 0.125,
    groutY: 0.125,
    color: "#d5b66f",
  },
];

function cloneTileTypes(tileTypes: TileType[]) {
  return tileTypes.map((tile) => ({ ...tile }));
}

function cloneWalls(walls: Wall[]) {
  return walls.map((wall) => ({
    ...wall,
    regions: wall.regions.map((region) => ({ ...region })),
    masks: wall.masks.map((mask) => ({ ...mask })),
  }));
}

function createDefaultWalls(): Wall[] {
  return [
    {
      id: "shower-head",
      name: "Shower Head Wall",
      width: 96,
      height: 84,
      xOffset: 0,
      yOffset: 0,
      originMode: "center",
      originPoint: 48,
      originMaskId: undefined,
      yOriginMode: "bottom",
      yOriginPoint: 84,
      yOriginMaskId: undefined,
      regions: [
        {
          id: "main",
          name: "Main field",
          tileTypeId: "field",
          orientation: "vertical",
          color: "#d7e2dd",
          priority: 1,
          x: 0,
          y: 0,
          width: 96,
          height: 84,
          independentOrigin: false,
          offsetX: 0,
          offsetY: 0,
        },
      ],
      masks: [],
    },
    {
      id: "drain",
      name: "Drain Wall",
      width: 96,
      height: 84,
      xOffset: 0,
      yOffset: 0,
      originMode: "center",
      originPoint: 48,
      originMaskId: undefined,
      yOriginMode: "bottom",
      yOriginPoint: 84,
      yOriginMaskId: undefined,
      regions: [
        {
          id: "main",
          name: "Main field",
          tileTypeId: "field",
          orientation: "vertical",
          color: "#d7e2dd",
          priority: 1,
          x: 0,
          y: 0,
          width: 96,
          height: 84,
          independentOrigin: false,
          offsetX: 0,
          offsetY: 0,
        },
      ],
      masks: [],
    },
    {
      id: "niche",
      name: "Niche Wall",
      width: 96,
      height: 84,
      xOffset: 0,
      yOffset: 0,
      originMode: "center",
      originPoint: 48,
      originMaskId: undefined,
      yOriginMode: "bottom",
      yOriginPoint: 84,
      yOriginMaskId: undefined,
      regions: [
        {
          id: "main",
          name: "Main field",
          tileTypeId: "field",
          orientation: "vertical",
          color: "#d7e2dd",
          priority: 1,
          x: 0,
          y: 0,
          width: 96,
          height: 84,
          independentOrigin: false,
          offsetX: 0,
          offsetY: 0,
        },
      ],
      masks: [],
    },
    {
      id: "opposite",
      name: "Opposite Wall",
      width: 96,
      height: 84,
      xOffset: 0,
      yOffset: 0,
      originMode: "center",
      originPoint: 48,
      originMaskId: undefined,
      yOriginMode: "bottom",
      yOriginPoint: 84,
      yOriginMaskId: undefined,
      regions: [
        {
          id: "main",
          name: "Main field",
          tileTypeId: "field",
          orientation: "vertical",
          color: "#d7e2dd",
          priority: 1,
          x: 0,
          y: 0,
          width: 96,
          height: 84,
          independentOrigin: false,
          offsetX: 0,
          offsetY: 0,
        },
      ],
      masks: [],
    },
  ];
}

function snapshotSavedRoom(state: PlannerState): SavedRoom {
  return {
    id: state.currentRoomId ?? `room-${Date.now()}`,
    name: state.roomName.trim() || "Untitled Room",
    activeWallId: state.activeWallId,
    roomDatum: state.roomDatum,
    tileTypes: cloneTileTypes(state.tileTypes),
    walls: cloneWalls(state.walls),
  };
}

function autosaveCurrentRoom(state: PlannerState, patch: Partial<PlannerState>) {
  if (!state.currentRoomId) return patch;

  const nextState = { ...state, ...patch };
  const savedRoom = snapshotSavedRoom(nextState);

  return {
    ...patch,
    savedRooms: nextState.savedRooms.map((room) =>
      room.id === state.currentRoomId ? savedRoom : room,
    ),
  };
}

const usePlanner = create<PlannerState>((set) => ({
  roomName: "Untitled Room",
  currentRoomId: undefined,
  activeWallId: "shower-head",
  roomDatum: 0,
  tileTypes: initialTiles,
  walls: createDefaultWalls(),
  savedRooms: [],
  updateRoomName: (name) =>
    set((state) =>
      autosaveCurrentRoom(state, {
        roomName: name,
      }),
    ),
  newRoom: () =>
    set((state) => ({
      roomName: `Room ${state.savedRooms.length + 1}`,
      currentRoomId: undefined,
      activeWallId: "shower-head",
      roomDatum: 0,
      tileTypes: cloneTileTypes(initialTiles),
      walls: createDefaultWalls(),
    })),
  saveRoom: () =>
    set((state) => {
      const id = state.currentRoomId ?? `room-${Date.now()}`;
      const name = state.roomName.trim() || `Room ${state.savedRooms.length + 1}`;
      const room: SavedRoom = {
        id,
        name,
        activeWallId: state.activeWallId,
        roomDatum: state.roomDatum,
        tileTypes: cloneTileTypes(state.tileTypes),
        walls: cloneWalls(state.walls),
      };
      const exists = state.savedRooms.some((savedRoom) => savedRoom.id === id);

      return {
        currentRoomId: id,
        roomName: name,
        savedRooms: exists
          ? state.savedRooms.map((savedRoom) => (savedRoom.id === id ? room : savedRoom))
          : [...state.savedRooms, room],
      };
    }),
  deleteRoom: (roomId) =>
    set((state) => ({
      currentRoomId: state.currentRoomId === roomId ? undefined : state.currentRoomId,
      savedRooms: state.savedRooms.filter((room) => room.id !== roomId),
    })),
  loadRoom: (roomId) =>
    set((state) => {
      const room = state.savedRooms.find((savedRoom) => savedRoom.id === roomId);
      if (!room) return state;

      return {
        currentRoomId: room.id,
        roomName: room.name,
        activeWallId: room.activeWallId,
        roomDatum: room.roomDatum,
        tileTypes: cloneTileTypes(room.tileTypes),
        walls: cloneWalls(room.walls),
      };
    }),
  setActiveWall: (id) =>
    set((state) =>
      autosaveCurrentRoom(state, {
        activeWallId: id,
      }),
    ),
  updateRoomDatum: (value) =>
    set((state) =>
      autosaveCurrentRoom(state, {
        roomDatum: value,
      }),
    ),
  updateTile: (tileId, patch) =>
    set((state) =>
      autosaveCurrentRoom(state, {
        tileTypes: state.tileTypes.map((tile) => (tile.id === tileId ? { ...tile, ...patch } : tile)),
      }),
    ),
  updateWall: (wallId, patch) =>
    set((state) =>
      autosaveCurrentRoom(state, {
        walls: state.walls.map((wall) =>
          wall.id === wallId
            ? {
                ...wall,
                ...patch,
                regions: wall.regions.map((region) =>
                  region.id === "main"
                    ? {
                        ...region,
                        width: patch.width ?? wall.width,
                        height: patch.height ?? wall.height,
                      }
                    : region,
                ),
              }
            : wall,
        ),
      }),
    ),
  addMask: (wallId, x, y) =>
    set((state) =>
      autosaveCurrentRoom(state, {
        walls: state.walls.map((wall) =>
          wall.id === wallId
            ? {
                ...wall,
                masks: [
                  ...wall.masks,
                  {
                    id: `mask-${Date.now()}`,
                    name: `Mask ${wall.masks.length + 1}`,
                    x: clamp(x - 6, 0, wall.width - 12),
                    y: clamp(y - 6, 0, wall.height - 12),
                    width: 12,
                    height: 12,
                  },
                ],
              }
            : wall,
        ),
      }),
    ),
  updateMask: (wallId, maskId, patch) =>
    set((state) =>
      autosaveCurrentRoom(state, {
        walls: state.walls.map((wall) =>
          wall.id === wallId
            ? {
                ...wall,
                masks: wall.masks.map((mask) =>
                  mask.id === maskId
                    ? {
                        ...mask,
                        ...patch,
                        x: patch.x === undefined ? mask.x : clamp(patch.x, 0, wall.width - mask.width),
                        y: patch.y === undefined ? mask.y : clamp(patch.y, 0, wall.height - mask.height),
                      }
                    : mask,
                ),
              }
            : wall,
        ),
      }),
    ),
  deleteMask: (wallId, maskId) =>
    set((state) =>
      autosaveCurrentRoom(state, {
        walls: state.walls.map((wall) =>
          wall.id === wallId
            ? {
                ...wall,
                originMode:
                  wall.originMode === "mask" && wall.originMaskId === maskId ? "point" : wall.originMode,
                originMaskId:
                  wall.originMode === "mask" && wall.originMaskId === maskId ? undefined : wall.originMaskId,
                yOriginMode:
                  wall.yOriginMode === "mask" && wall.yOriginMaskId === maskId ? "point" : wall.yOriginMode,
                yOriginMaskId:
                  wall.yOriginMode === "mask" && wall.yOriginMaskId === maskId
                    ? undefined
                    : wall.yOriginMaskId,
                masks: wall.masks.filter((mask) => mask.id !== maskId),
              }
            : wall,
        ),
      }),
    ),
}));

function clamp(value: number, min: number, max: number) {
  if (max < min) return min;
  return Math.min(Math.max(value, min), max);
}

function getMaskFloorY(wall: Wall, mask: Mask) {
  return roundInches(wall.height - mask.y - mask.height);
}

function getMaskTopFromFloorY(wall: Wall, maskHeight: number, floorY: number) {
  return clamp(wall.height - floorY - maskHeight, 0, wall.height - maskHeight);
}

function roundInches(value: number) {
  return Math.round(value * 16) / 16;
}

function formatInches(value: number) {
  const rounded = roundInches(value);
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(2)}"`;
}

function getOriginX(wall: Wall) {
  if (wall.originMode === "right") return wall.width;
  if (wall.originMode === "center") return wall.width / 2;
  if (wall.originMode === "mask") {
    const mask = wall.masks.find((item) => item.id === wall.originMaskId);
    return mask ? mask.x + mask.width / 2 : wall.originPoint;
  }
  if (wall.originMode === "point") return wall.originPoint;
  return 0;
}

function getOriginY(wall: Wall, state: PlannerState) {
  if (wall.yOriginMode === "bottom") return wall.height;
  if (wall.yOriginMode === "top") return 0;
  if (wall.yOriginMode === "center") return wall.height / 2;
  if (wall.yOriginMode === "mask") {
    const mask = wall.masks.find((item) => item.id === wall.yOriginMaskId);
    return mask ? mask.y + mask.height / 2 : wall.yOriginPoint;
  }
  return state.roomDatum;
}

function intersectsRect(piece: TilePiece, mask: Mask) {
  return (
    piece.x < mask.x + mask.width &&
    piece.x + piece.width > mask.x &&
    piece.y < mask.y + mask.height &&
    piece.y + piece.height > mask.y
  );
}

function getMaskCutout(piece: TilePiece, mask: Mask) {
  if (!intersectsRect(piece, mask)) return null;
  const pieceRight = piece.x + piece.width;
  const pieceBottom = piece.y + piece.height;
  const maskRight = mask.x + mask.width;
  const maskBottom = mask.y + mask.height;
  const cutLeft = Math.max(piece.x, mask.x);
  const cutRight = Math.min(pieceRight, maskRight);
  const cutTop = Math.max(piece.y, mask.y);
  const cutBottom = Math.min(pieceBottom, maskBottom);

  if (
    cutLeft <= piece.x + 0.01 &&
    cutTop <= piece.y + 0.01 &&
    cutRight >= pieceRight - 0.01 &&
    cutBottom >= pieceBottom - 0.01
  ) {
    return "covered";
  }

  return {
    x: cutLeft,
    y: cutTop,
    width: cutRight - cutLeft,
    height: cutBottom - cutTop,
  };
}

function applyMaskCutouts(piece: TilePiece, masks: Mask[]) {
  const cutouts: TileCutout[] = [];

  for (const mask of masks) {
    const cutout = getMaskCutout(piece, mask);
    if (cutout === "covered") return null;
    if (cutout) cutouts.push(cutout);
  }

  if (cutouts.length === 0) return piece;

  return {
    ...piece,
    cutouts,
    isFull: false,
  };
}

function tilePath(piece: TilePiece) {
  const right = piece.x + piece.width;
  const bottom = piece.y + piece.height;
  const outer = `M ${piece.x} ${piece.y} H ${right} V ${bottom} H ${piece.x} Z`;
  const holes = piece.cutouts
    .map((cutout) => {
      const cutoutRight = cutout.x + cutout.width;
      const cutoutBottom = cutout.y + cutout.height;
      return `M ${cutout.x} ${cutout.y} H ${cutoutRight} V ${cutoutBottom} H ${cutout.x} Z`;
    })
    .join(" ");

  return `${outer} ${holes}`;
}

function calculateTiles(wall: Wall, state: PlannerState) {
  const pieces: TilePiece[] = [];
  const sortedRegions = [...wall.regions].sort((a, b) => a.priority - b.priority);

  sortedRegions.forEach((region) => {
    const tile = state.tileTypes.find((item) => item.id === region.tileTypeId) ?? state.tileTypes[0];
    const tileWidth = tile.actualWidth;
    const tileHeight = tile.actualHeight;
    const moduleWidth = tileWidth + tile.groutX;
    const moduleHeight = tileHeight + tile.groutY;
    const regionX = 0;
    const regionY = 0;
    const regionWidth = wall.width;
    const regionHeight = wall.height;
    const xTileMin = regionX + tile.groutX;
    const xTileMax = regionX + regionWidth - tile.groutX;
    const yTileMin = regionY + tile.groutY;
    const yTileMax = regionY + regionHeight - tile.groutY;
    if (xTileMax <= xTileMin) return;
    if (yTileMax <= yTileMin) return;

    const originCenterX = region.independentOrigin ? region.x : getOriginX(wall);
    const originCenterY = region.independentOrigin ? region.y : getOriginY(wall, state);
    const centeredOriginAdjustmentX =
      (wall.originMode === "mask" || wall.originMode === "center") && !region.independentOrigin
        ? tileWidth / 2
        : 0;
    const rightOriginAdjustmentX =
      wall.originMode === "right" && !region.independentOrigin ? tileWidth + tile.groutX : 0;
    const leftOriginAdjustmentX =
      wall.originMode === "left" && !region.independentOrigin ? tile.groutX : 0;
    const centeredOriginAdjustmentY =
      (wall.yOriginMode === "mask" || wall.yOriginMode === "center") && !region.independentOrigin
        ? tileHeight / 2
        : 0;
    const bottomOriginAdjustmentY =
      wall.yOriginMode === "bottom" && !region.independentOrigin ? tileHeight + tile.groutY : 0;
    const topOriginAdjustmentY =
      wall.yOriginMode === "top" && !region.independentOrigin ? tile.groutY : 0;
    const originX =
      originCenterX -
      centeredOriginAdjustmentX -
      rightOriginAdjustmentX +
      leftOriginAdjustmentX +
      wall.xOffset +
      region.offsetX;
    const originY =
      originCenterY -
      centeredOriginAdjustmentY -
      bottomOriginAdjustmentY +
      topOriginAdjustmentY +
      wall.yOffset +
      region.offsetY;
    const startColumn = Math.floor((xTileMin - originX) / moduleWidth) - 1;
    const endColumn = Math.ceil((xTileMax - originX) / moduleWidth) + 1;
    const startRow = Math.floor((yTileMin - originY) / moduleHeight) - 1;
    const endRow = Math.ceil((yTileMax - originY) / moduleHeight) + 1;

    for (let column = startColumn; column <= endColumn; column += 1) {
      for (let row = startRow; row <= endRow; row += 1) {
        const rawX = originX + column * moduleWidth;
        const rawY = originY + row * moduleHeight;
        const x = Math.max(rawX, xTileMin);
        const y = Math.max(rawY, yTileMin);
        const right = Math.min(rawX + tileWidth, xTileMax);
        const bottom = Math.min(rawY + tileHeight, yTileMax);
        const width = right - x;
        const height = bottom - y;

        if (width <= 0.15 || height <= 0.15) continue;

        const piece: TilePiece = {
          key: `${region.id}-${column}-${row}`,
          x,
          y,
          width,
          height,
          cutouts: [],
          color: region.color,
          regionName: region.name,
          isFull: Math.abs(width - tileWidth) < 0.01 && Math.abs(height - tileHeight) < 0.01,
          isSmall: width < tileWidth / 2 || height < tileHeight / 2,
        };

        const visiblePiece = applyMaskCutouts(piece, wall.masks);
        if (visiblePiece) pieces.push(visiblePiece);
      }
    }
  });

  return pieces;
}

export default function Home() {
  const planner = usePlanner();
  const activeWall = planner.walls.find((wall) => wall.id === planner.activeWallId) ?? planner.walls[0];
  const activeTile = planner.tileTypes[0];
  const [selectedMaskId, setSelectedMaskId] = useState<string | null>(null);
  const activeMask =
    activeWall.masks.find((mask) => mask.id === selectedMaskId) ?? activeWall.masks[0] ?? null;
  const pieces = useMemo(() => calculateTiles(activeWall, planner), [activeWall, planner]);
  const cuts = pieces.filter((piece) => !piece.isFull);
  const smallCuts = cuts.filter((piece) => piece.isSmall);
  const originX = getOriginX(activeWall);
  const originY = getOriginY(activeWall, planner);
  const displayedOriginX = originX + activeWall.xOffset;
  const displayedOriginY = originY + activeWall.yOffset;
  const [selectedTileKey, setSelectedTileKey] = useState<string | null>(null);
  const selectedTile = pieces.find((piece) => piece.key === selectedTileKey);
  const scale = Math.min(8, 780 / activeWall.width, 570 / activeWall.height);
  const canvasWidth = activeWall.width * scale;
  const canvasHeight = activeWall.height * scale;

  function clearSelectedTile() {
    setSelectedTileKey(null);
  }

  function setSharedDatumFromYOrigin(mode: VerticalOriginMode, yOriginMaskId?: string) {
    let nextDatum = planner.roomDatum;

    if (mode === "bottom") nextDatum = activeWall.height;
    if (mode === "top") nextDatum = 0;
    if (mode === "center") nextDatum = activeWall.height / 2;
    if (mode === "point") nextDatum = activeWall.yOriginPoint;
    if (mode === "mask") {
      const mask = activeWall.masks.find((item) => item.id === yOriginMaskId);
      if (mask) nextDatum = mask.y + mask.height / 2;
    }

    planner.updateWall(activeWall.id, {
      yOriginMode: mode,
      yOriginMaskId,
      yOriginPoint: nextDatum,
    });
    planner.updateRoomDatum(roundInches(nextDatum));
  }

  return (
    <main className="planner-shell">
      <section className="left-panel">
        <div className="brand-row">
          <div>
            <p className="eyebrow">Tile Layout Planner</p>
            <h1>Wall layout lab</h1>
          </div>
          <span className="status-pill">V1</span>
        </div>

        <ControlGroup title="Walls">
          <div className="wall-tabs">
            {planner.walls.map((wall) => (
              <button
                className={wall.id === activeWall.id ? "active" : ""}
                key={wall.id}
                onClick={() => planner.setActiveWall(wall.id)}
              >
                {wall.name}
              </button>
            ))}
          </div>
          <div className="two-col">
            <NumberField label="Width" value={activeWall.width} min={24} onChange={(width) => planner.updateWall(activeWall.id, { width })} />
            <NumberField label="Height" value={activeWall.height} min={24} onChange={(height) => planner.updateWall(activeWall.id, { height })} />
          </div>
        </ControlGroup>

        <ControlGroup title="Tile type">
          <div className="two-col">
            <NumberField label="Actual W" value={activeTile.actualWidth} step={0.125} onChange={(actualWidth) => planner.updateTile(activeTile.id, { actualWidth })} />
            <NumberField label="Actual H" value={activeTile.actualHeight} step={0.125} onChange={(actualHeight) => planner.updateTile(activeTile.id, { actualHeight })} />
            <NumberField label="Grout V" value={activeTile.groutX} step={0.0625} onChange={(groutX) => planner.updateTile(activeTile.id, { groutX })} />
            <NumberField label="Grout H" value={activeTile.groutY} step={0.0625} onChange={(groutY) => planner.updateTile(activeTile.id, { groutY })} />
          </div>
        </ControlGroup>

        <ControlGroup title="Layout origin">
          <label className="number-field">
            <span>X origin</span>
            <select
              className="text-input"
              value={activeWall.originMode === "mask" ? `mask:${activeWall.originMaskId ?? ""}` : activeWall.originMode}
              onChange={(event) => {
                const value = event.target.value;
                if (value.startsWith("mask:")) {
                  const originMaskId = value.replace("mask:", "");
                  const mask = activeWall.masks.find((item) => item.id === originMaskId);
                  planner.updateWall(activeWall.id, {
                    originMode: "mask",
                    originMaskId,
                    originPoint: mask ? mask.x + mask.width / 2 : activeWall.originPoint,
                  });
                  return;
                }

                planner.updateWall(activeWall.id, {
                  originMode: value as OriginMode,
                  originMaskId: undefined,
                  originPoint: value === "center" ? activeWall.width / 2 : activeWall.originPoint,
                });
              }}
            >
              <option value="left">Left edge</option>
              <option value="right">Right edge</option>
              <option value="center">Wall center</option>
              <option value="point">Manual X point</option>
              {activeWall.masks.map((mask) => (
                <option key={mask.id} value={`mask:${mask.id}`}>
                  Center of {mask.name || "unnamed mask"}
                </option>
              ))}
            </select>
          </label>
          <label className="number-field">
            <span>Y origin</span>
            <select
              className="text-input"
              value={activeWall.yOriginMode === "mask" ? `mask:${activeWall.yOriginMaskId ?? ""}` : activeWall.yOriginMode}
              onChange={(event) => {
                const value = event.target.value;
                if (value.startsWith("mask:")) {
                  const yOriginMaskId = value.replace("mask:", "");
                  setSharedDatumFromYOrigin("mask", yOriginMaskId);
                  return;
                }

                setSharedDatumFromYOrigin(value as VerticalOriginMode);
              }}
            >
              <option value="bottom">Bottom edge</option>
              <option value="top">Top edge</option>
              <option value="center">Wall center</option>
              <option value="point">Manual Y point</option>
              {activeWall.masks.map((mask) => (
                <option key={mask.id} value={`mask:${mask.id}`}>
                  Center of {mask.name || "unnamed mask"}
                </option>
              ))}
            </select>
          </label>
          <div className="two-col">
            <NumberField
              label="Origin X"
              value={originX}
              disabled={activeWall.originMode !== "point"}
              onChange={(originPoint) => planner.updateWall(activeWall.id, { originPoint })}
            />
            <NumberField
              label="Y = 0"
              value={originY}
              disabled={activeWall.yOriginMode !== "point"}
              onChange={(yOriginPoint) => {
                planner.updateWall(activeWall.id, { yOriginPoint });
                planner.updateRoomDatum(yOriginPoint);
              }}
            />
            <NumberField label="X offset" value={activeWall.xOffset} step={0.125} onChange={(xOffset) => planner.updateWall(activeWall.id, { xOffset })} />
            <NumberField label="Y offset" value={activeWall.yOffset} step={0.125} onChange={(yOffset) => planner.updateWall(activeWall.id, { yOffset })} />
          </div>
        </ControlGroup>
      </section>

      <section className="canvas-panel">
        <div className="canvas-toolbar">
          <div>
            <h2>{activeWall.name}</h2>
            <p>{formatInches(activeWall.width)} wide x {formatInches(activeWall.height)} high</p>
          </div>
          <div className="selected-tile-readout">
            <span>Selected tile</span>
            <strong>
              {selectedTile
                ? `${formatInches(selectedTile.width)} x ${formatInches(selectedTile.height)}`
                : "None"}
            </strong>
          </div>
          <div className="tool-buttons">
            <button className="active" onClick={() => clearSelectedTile()}>Select tile</button>
          </div>
        </div>

        <div className="wall-stage">
          <svg
            role="img"
            aria-label="Interactive wall tile layout"
            width={canvasWidth}
            height={canvasHeight}
            viewBox={`0 0 ${activeWall.width} ${activeWall.height}`}
            onPointerDown={clearSelectedTile}
          >
            <defs>
              <pattern id="paper" width="6" height="6" patternUnits="userSpaceOnUse">
                <path d="M 6 0 L 0 0 0 6" fill="none" stroke="#d8dedc" strokeWidth="0.08" />
              </pattern>
            </defs>
            <rect width={activeWall.width} height={activeWall.height} fill="url(#paper)" stroke="#26342f" strokeWidth="0.7" />
            {pieces.map((piece) => (
              <g key={piece.key}>
                <path
                  d={tilePath(piece)}
                  fillRule="evenodd"
                  clipRule="evenodd"
                  fill={piece.isSmall ? "#f08c7f" : piece.isFull ? piece.color : "#e8c766"}
                  stroke={selectedTileKey === piece.key ? "#2563eb" : "#24312d"}
                  strokeWidth={selectedTileKey === piece.key ? "0.42" : "0.18"}
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    setSelectedTileKey(piece.key);
                  }}
                />
              </g>
            ))}
            {activeWall.masks.map((mask) => (
              <g key={mask.id}>
                <rect x={mask.x} y={mask.y} width={mask.width} height={mask.height} rx="0.5" fill="#111111" opacity="0.88" />
                <text x={mask.x + mask.width / 2} y={mask.y + mask.height / 2} textAnchor="middle" dominantBaseline="middle" className="mask-label">
                  {mask.name}
                </text>
              </g>
            ))}
            <line x1="0" x2={activeWall.width} y1={planner.roomDatum} y2={planner.roomDatum} className="datum-line" />
            <line x1={displayedOriginX} x2={displayedOriginX} y1="0" y2={activeWall.height} className="origin-line" />
            <line x1="0" x2={activeWall.width} y1={displayedOriginY} y2={displayedOriginY} className="origin-line" />
            <circle cx={displayedOriginX} cy={displayedOriginY} r="1.5" fill="#2563eb" />
          </svg>
        </div>

        <div className="legend-row">
          <span><i className="full" /> Full tile</span>
          <span><i className="cut" /> Cut tile</span>
          <span><i className="small" /> Small cut</span>
          <span><i className="mask" /> Masked area</span>
        </div>
      </section>

      <section className="right-panel">
        <ControlGroup title="Masks">
          <button
            className="wide-action"
            onClick={() => {
              planner.addMask(activeWall.id, activeWall.width / 2, activeWall.height / 2);
              setSelectedTileKey(null);
            }}
          >
            Add Mask
          </button>
          {activeWall.masks.length > 0 ? (
            <>
              <div className="mask-list">
                {activeWall.masks.map((mask) => (
                  <button
                    className={mask.id === activeMask?.id ? "active" : ""}
                    key={mask.id}
                    onClick={() => setSelectedMaskId(mask.id)}
                  >
                    {mask.name}
                  </button>
                ))}
              </div>
              {activeMask ? (
                <>
                  <label className="number-field">
                    <span>Mask name</span>
                    <input
                      value={activeMask.name}
                      onChange={(event) =>
                        planner.updateMask(activeWall.id, activeMask.id, { name: event.target.value })
                      }
                    />
                  </label>
                  <div className="two-col">
                    <NumberField label="Mask X" value={activeMask.x} onChange={(x) => planner.updateMask(activeWall.id, activeMask.id, { x })} />
                    <NumberField
                      label="Mask Y from floor"
                      value={getMaskFloorY(activeWall, activeMask)}
                      onChange={(floorY) =>
                        planner.updateMask(activeWall.id, activeMask.id, {
                          y: getMaskTopFromFloorY(activeWall, activeMask.height, floorY),
                        })
                      }
                    />
                    <NumberField label="Mask W" value={activeMask.width} onChange={(width) => planner.updateMask(activeWall.id, activeMask.id, { width })} />
                    <NumberField
                      label="Mask H"
                      value={activeMask.height}
                      onChange={(height) => {
                        const nextHeight = Math.min(height, activeWall.height);
                        planner.updateMask(activeWall.id, activeMask.id, {
                          height: nextHeight,
                          y: getMaskTopFromFloorY(activeWall, nextHeight, getMaskFloorY(activeWall, activeMask)),
                        });
                      }}
                    />
                  </div>
                  <button
                    className="danger-action"
                    onClick={() => {
                      planner.deleteMask(activeWall.id, activeMask.id);
                      setSelectedMaskId(null);
                    }}
                  >
                    Delete selected mask
                  </button>
                </>
              ) : null}
            </>
          ) : (
            <p className="muted-text">No masks on this wall. Click Add Mask to place one in the center.</p>
          )}
        </ControlGroup>

        <ControlGroup title="Cut report">
          <div className="metric-grid">
            <Metric label="Pieces" value={pieces.length} />
            <Metric label="Cuts" value={cuts.length} />
            <Metric label="Small cuts" value={smallCuts.length} tone={smallCuts.length ? "bad" : "good"} />
            <Metric label="Full tiles" value={pieces.length - cuts.length} tone="good" />
          </div>
        </ControlGroup>

        <ControlGroup title="Rooms">
          <label className="number-field">
            <span>Room name</span>
            <input
              value={planner.roomName}
              onChange={(event) => planner.updateRoomName(event.target.value)}
            />
          </label>
          <div className="room-action-row">
            <button className="wide-action" onClick={() => planner.newRoom()}>
              New Room
            </button>
            <button className="wide-action" onClick={() => planner.saveRoom()}>
              Save Room
            </button>
            <button
              className="danger-action"
              disabled={!planner.currentRoomId}
              onClick={() => {
                if (planner.currentRoomId) planner.deleteRoom(planner.currentRoomId);
              }}
            >
              Delete Room
            </button>
          </div>
          <label className="number-field">
            <span>Select room</span>
            <select
              className="text-input"
              value={planner.currentRoomId ?? ""}
              onChange={(event) => {
                if (event.target.value) planner.loadRoom(event.target.value);
              }}
            >
              <option value="">Select a saved room</option>
              {planner.savedRooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name}
                </option>
              ))}
            </select>
          </label>
          <p className="muted-text">
            {planner.savedRooms.length
              ? `${planner.savedRooms.length} saved room${planner.savedRooms.length === 1 ? "" : "s"}`
              : "No saved rooms yet."}
          </p>
        </ControlGroup>
      </section>
    </main>
  );
}

function ControlGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="control-group">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function NumberField({
  label,
  value,
  onChange,
  min,
  disabled = false,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  disabled?: boolean;
  step?: number;
}) {
  return (
    <label className="number-field">
      <span>{label}</span>
      <input
        type="number"
        value={Number.isFinite(value) ? value : 0}
        min={min}
        step={step}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

function Metric({ label, value, tone }: { label: string; value: number; tone?: "good" | "bad" }) {
  return (
    <div className={`metric ${tone ?? ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
