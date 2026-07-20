"use client";

import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { create } from "zustand";

type OriginMode = "left" | "right" | "center" | "point" | "mask";
type VerticalOriginMode = "bottom" | "top" | "center" | "point" | "mask";
type Orientation = "horizontal" | "vertical";
type BaseWallId = "shower-head" | "drain" | "niche" | "opposite";
type WallId = string;
type WallEdge = "left" | "right";

type CornerConnection = {
  id: string;
  wallAId: WallId;
  wallAEdge: WallEdge;
  wallBId: WallId;
  wallBEdge: WallEdge;
  firstInstalledWallId: WallId;
};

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
  openingInset?: number;
};

type MaskPreset = {
  id: string;
  name: string;
  width: number;
  height: number;
  openingInset?: number;
};

type MaskDraft = {
  presetId: string;
  name: string;
  width: number;
  height: number;
  left: number;
  right: number;
  bottom: number;
  top: number;
};

type Wall = {
  id: WallId;
  name: string;
  substrateWidth: number;
  width: number;
  height: number;
  finishedAssemblyThickness: number;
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
  schemaVersion: number;
  roomName: string;
  currentRoomId?: string;
  activeWallId: WallId;
  selectedCornerId?: string;
  installationOrder: WallId[];
  roomDatum: number;
  tileTypes: TileType[];
  walls: Wall[];
  cornerConnections: CornerConnection[];
  savedRooms: SavedRoom[];
  hydrateSavedRooms: (savedRooms: SavedRoom[]) => void;
  updateRoomName: (name: string) => void;
  newRoom: () => void;
  saveRoom: () => void;
  deleteRoom: (roomId: string) => void;
  loadRoom: (roomId: string) => void;
  setActiveWall: (id: WallId) => void;
  setSelectedCorner: (id: string) => void;
  updateCornerFirstWall: (cornerId: string, wallId: WallId) => void;
  reverseCornerOrder: (cornerId: string) => void;
  updateInstallationOrder: (installationOrder: WallId[]) => void;
  splitWall: (wallId: WallId) => void;
  unsplitWall: (wallId: WallId) => void;
  updateRoomDatum: (value: number) => void;
  updateTile: (tileId: string, patch: Partial<TileType>) => void;
  updateWall: (wallId: WallId, patch: Partial<Wall>) => void;
  addMask: (wallId: WallId, mask: Mask) => void;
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
  schemaVersion: number;
  id: string;
  name: string;
  activeWallId: WallId;
  selectedCornerId?: string;
  installationOrder: WallId[];
  roomDatum: number;
  tileTypes: TileType[];
  walls: Wall[];
  cornerConnections: CornerConnection[];
};

type WallCornerGeometry = {
  substrateWidth: number;
  layoutStartInset: number;
  layoutEndInset: number;
  effectiveLayoutWidth: number;
  leftOccludedWidth: number;
  rightOccludedWidth: number;
  visibleWidth: number;
};

type WallCornerCondition = {
  edge: WallEdge;
  corner: CornerConnection;
  adjacentWall: Wall;
  installedFirst: boolean;
  amount: number;
};

const SAVED_ROOM_SCHEMA_VERSION = 2;
const DEFAULT_FINISHED_ASSEMBLY_THICKNESS = 0.5;
const SAVED_ROOMS_STORAGE_KEY = "tile-planner-saved-rooms";
const BASE_WALL_IDS: BaseWallId[] = ["shower-head", "drain", "opposite", "niche"];
const MASK_PRESETS: MaskPreset[] = [
  {
    id: "custom",
    name: "Custom",
    width: 12,
    height: 12,
  },
  {
    id: "niche",
    name: "Niche",
    width: 16,
    height: 16,
  },
  {
    id: "shower-accent-tile",
    name: "Shower accent tile",
    width: 20,
    height: 64,
    openingInset: 2,
  },
];

function getBaseWallId(wallId: WallId): BaseWallId {
  const baseWall = BASE_WALL_IDS.find((id) => wallId === id || wallId.startsWith(`${id}::`));
  return baseWall ?? "shower-head";
}

function isSplitWallSection(wallId: WallId) {
  return wallId.includes("::section-");
}

function getBaseWallSections(walls: Wall[], baseWallId: BaseWallId) {
  return walls.filter((wall) => getBaseWallId(wall.id) === baseWallId);
}

function baseWallName(walls: Wall[], baseWallId: BaseWallId) {
  const baseWall = getWallById(walls, baseWallId);
  const firstSection = getBaseWallSections(walls, baseWallId)[0];
  return (baseWall?.name ?? firstSection?.name ?? baseWallId).replace(/\s+\d+$/, "");
}

function createMaskDraft(wall: Wall, preset: MaskPreset = MASK_PRESETS[0]): MaskDraft {
  const width = Math.min(preset.width, wall.substrateWidth);
  const height = Math.min(preset.height, wall.height);
  const left = Math.max(0, (wall.substrateWidth - width) / 2);
  const bottom = Math.max(0, (wall.height - height) / 2);

  return {
    presetId: preset.id,
    name: preset.name,
    width,
    height,
    left,
    right: Math.max(0, wall.substrateWidth - left - width),
    bottom,
    top: Math.max(0, wall.height - bottom - height),
  };
}

function createMaskDraftFromMask(wall: Wall, mask: Mask): MaskDraft {
  const matchingPreset =
    MASK_PRESETS.find((preset) => {
      const sameSize =
        Math.abs(preset.width - mask.width) < 0.01 &&
        Math.abs(preset.height - mask.height) < 0.01;
      return sameSize && (preset.openingInset ?? undefined) === (mask.openingInset ?? undefined);
    }) ?? MASK_PRESETS[0];

  return {
    presetId: matchingPreset.id,
    name: mask.name,
    width: mask.width,
    height: mask.height,
    left: mask.x,
    right: Math.max(0, wall.substrateWidth - mask.x - mask.width),
    bottom: getMaskFloorY(wall, mask),
    top: Math.max(0, mask.y),
  };
}

function maskFromDraft(draft: MaskDraft, wall: Wall): Mask {
  const width = clamp(draft.width, 0.125, wall.substrateWidth);
  const height = clamp(draft.height, 0.125, wall.height);
  const left = clamp(draft.left, 0, Math.max(0, wall.substrateWidth - width));
  const bottom = clamp(draft.bottom, 0, Math.max(0, wall.height - height));

  return {
    id: `mask-${Date.now()}`,
    name: draft.name.trim() || "Mask",
    x: left,
    y: wall.height - bottom - height,
    width,
    height,
    openingInset: draft.presetId === "shower-accent-tile" ? 2 : undefined,
  };
}

function createDefaultInstallationOrder(): WallId[] {
  return ["shower-head", "drain", "opposite", "niche"];
}

function orderIndex(installationOrder: WallId[], wallId: WallId) {
  const index = installationOrder.indexOf(wallId);
  return index === -1 ? Number.MAX_SAFE_INTEGER : index;
}

function applyInstallationOrderToCorners(
  cornerConnections: CornerConnection[],
  installationOrder: WallId[],
) {
  return cornerConnections.map((corner) => ({
    ...corner,
    firstInstalledWallId:
      orderIndex(installationOrder, corner.wallAId) <= orderIndex(installationOrder, corner.wallBId)
        ? corner.wallAId
        : corner.wallBId,
  }));
}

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
    substrateWidth: wall.substrateWidth ?? wall.width,
    finishedAssemblyThickness:
      wall.finishedAssemblyThickness ?? DEFAULT_FINISHED_ASSEMBLY_THICKNESS,
    regions: wall.regions.map((region) => ({ ...region })),
    masks: wall.masks.map((mask) => ({ ...mask })),
  }));
}

function cloneCornerConnections(connections: CornerConnection[]) {
  return connections.map((connection) => ({ ...connection }));
}

function createDefaultCornerConnections(): CornerConnection[] {
  return [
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
}

function normalizeWalls(walls: Wall[]) {
  return walls.map((wall) => ({
    ...wall,
    substrateWidth: wall.substrateWidth ?? wall.width,
    width: wall.substrateWidth ?? wall.width,
    finishedAssemblyThickness: Math.max(
      0,
      wall.finishedAssemblyThickness ?? DEFAULT_FINISHED_ASSEMBLY_THICKNESS,
    ),
    regions: wall.regions.map((region) => ({
      ...region,
      width: wall.substrateWidth ?? wall.width,
      height: wall.height,
    })),
    masks: wall.masks.map((mask) => ({ ...mask })),
  }));
}

function normalizeCornerConnections(connections?: CornerConnection[]) {
  return connections?.length ? cloneCornerConnections(connections) : createDefaultCornerConnections();
}

function normalizeSavedRoom(room: SavedRoom): SavedRoom {
  const installationOrder = room.installationOrder ?? createDefaultInstallationOrder();
  const cornerConnections = applyInstallationOrderToCorners(
    normalizeCornerConnections(room.cornerConnections),
    installationOrder,
  );

  return {
    schemaVersion: room.schemaVersion ?? SAVED_ROOM_SCHEMA_VERSION,
    id: room.id,
    name: room.name,
    activeWallId: room.activeWallId,
    selectedCornerId: room.selectedCornerId ?? "corner-shower-drain",
    installationOrder,
    roomDatum: room.roomDatum,
    tileTypes: cloneTileTypes(room.tileTypes),
    walls: normalizeWalls(room.walls),
    cornerConnections,
  };
}

function createSplitWallSections(wall: Wall): [Wall, Wall] {
  const sectionWidth = Math.max(1, wall.substrateWidth / 2);
  const baseName = wall.name.replace(/\s+\d+$/, "");

  function buildSection(index: 1 | 2, startX: number): Wall {
    const sectionMasks = wall.masks
      .filter((mask) => {
        const maskCenter = mask.x + mask.width / 2;
        return index === 1 ? maskCenter < sectionWidth : maskCenter >= sectionWidth;
      })
      .map((mask) => ({
        ...mask,
        x: clamp(mask.x - startX, 0, Math.max(0, sectionWidth - mask.width)),
      }));

    return {
      ...wall,
      id: `${wall.id}::section-${index}`,
      name: `${baseName} ${index}`,
      substrateWidth: sectionWidth,
      width: sectionWidth,
      originMode: "left",
      originPoint: 0,
      originMaskId: undefined,
      xOffset: 0,
      regions: wall.regions.map((region) => ({
        ...region,
        x: 0,
        width: sectionWidth,
        height: wall.height,
      })),
      masks: sectionMasks,
    };
  }

  return [buildSection(1, 0), buildSection(2, sectionWidth)];
}

function createUnsplitWall(walls: Wall[], baseWallId: BaseWallId): Wall | null {
  const sections = getBaseWallSections(walls, baseWallId);
  if (sections.length < 2) return null;

  const sortedSections = [...sections].sort((a, b) => {
    const aIndex = Number(a.id.match(/::section-(\d+)$/)?.[1] ?? 0);
    const bIndex = Number(b.id.match(/::section-(\d+)$/)?.[1] ?? 0);
    return aIndex - bIndex;
  });
  const substrateWidth = sortedSections.reduce((total, section) => total + section.substrateWidth, 0);
  let currentX = 0;
  const masks = sortedSections.flatMap((section) => {
    const offsetX = currentX;
    currentX += section.substrateWidth;
    return section.masks.map((mask) => ({
      ...mask,
      x: mask.x + offsetX,
    }));
  });
  const firstSection = sortedSections[0];
  const baseName = baseWallName(walls, baseWallId);

  return {
    ...firstSection,
    id: baseWallId,
    name: baseName,
    substrateWidth,
    width: substrateWidth,
    originMaskId: undefined,
    regions: firstSection.regions.map((region) => ({
      ...region,
      x: 0,
      width: substrateWidth,
      height: firstSection.height,
    })),
    masks,
  };
}

function createDefaultWalls(): Wall[] {
  return [
    {
      id: "shower-head",
      name: "Shower Head Wall",
      substrateWidth: 96,
      width: 96,
      height: 84,
      finishedAssemblyThickness: DEFAULT_FINISHED_ASSEMBLY_THICKNESS,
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
      substrateWidth: 96,
      width: 96,
      height: 84,
      finishedAssemblyThickness: DEFAULT_FINISHED_ASSEMBLY_THICKNESS,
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
      substrateWidth: 96,
      width: 96,
      height: 84,
      finishedAssemblyThickness: DEFAULT_FINISHED_ASSEMBLY_THICKNESS,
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
      substrateWidth: 96,
      width: 96,
      height: 84,
      finishedAssemblyThickness: DEFAULT_FINISHED_ASSEMBLY_THICKNESS,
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
    schemaVersion: SAVED_ROOM_SCHEMA_VERSION,
    id: state.currentRoomId ?? `room-${Date.now()}`,
    name: state.roomName.trim() || "Untitled Room",
    activeWallId: state.activeWallId,
    selectedCornerId: state.selectedCornerId,
    installationOrder: [...state.installationOrder],
    roomDatum: state.roomDatum,
    tileTypes: cloneTileTypes(state.tileTypes),
    walls: cloneWalls(state.walls),
    cornerConnections: cloneCornerConnections(state.cornerConnections),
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
  schemaVersion: SAVED_ROOM_SCHEMA_VERSION,
  roomName: "Untitled Room",
  currentRoomId: undefined,
  activeWallId: "shower-head",
  selectedCornerId: "corner-shower-drain",
  installationOrder: createDefaultInstallationOrder(),
  roomDatum: 0,
  tileTypes: initialTiles,
  walls: createDefaultWalls(),
  cornerConnections: applyInstallationOrderToCorners(
    createDefaultCornerConnections(),
    createDefaultInstallationOrder(),
  ),
  savedRooms: [],
  hydrateSavedRooms: (savedRooms) =>
    set({
      savedRooms: savedRooms.map(normalizeSavedRoom),
    }),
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
      selectedCornerId: "corner-shower-drain",
      installationOrder: createDefaultInstallationOrder(),
      roomDatum: 0,
      tileTypes: cloneTileTypes(initialTiles),
      walls: createDefaultWalls(),
      cornerConnections: applyInstallationOrderToCorners(
        createDefaultCornerConnections(),
        createDefaultInstallationOrder(),
      ),
    })),
  saveRoom: () =>
    set((state) => {
      const id = state.currentRoomId ?? `room-${Date.now()}`;
      const name = state.roomName.trim() || `Room ${state.savedRooms.length + 1}`;
      const room: SavedRoom = {
        schemaVersion: SAVED_ROOM_SCHEMA_VERSION,
        id,
        name,
        activeWallId: state.activeWallId,
        selectedCornerId: state.selectedCornerId,
        installationOrder: [...state.installationOrder],
        roomDatum: state.roomDatum,
        tileTypes: cloneTileTypes(state.tileTypes),
        walls: cloneWalls(state.walls),
        cornerConnections: cloneCornerConnections(state.cornerConnections),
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
      const normalizedRoom = normalizeSavedRoom(room);

      return {
        currentRoomId: normalizedRoom.id,
        roomName: normalizedRoom.name,
        activeWallId: normalizedRoom.activeWallId,
        selectedCornerId: normalizedRoom.selectedCornerId,
        installationOrder: normalizedRoom.installationOrder,
        roomDatum: normalizedRoom.roomDatum,
        tileTypes: cloneTileTypes(normalizedRoom.tileTypes),
        walls: normalizeWalls(normalizedRoom.walls),
        cornerConnections: normalizeCornerConnections(normalizedRoom.cornerConnections),
      };
    }),
  setActiveWall: (id) =>
    set((state) =>
      autosaveCurrentRoom(state, {
        activeWallId: id,
      }),
    ),
  setSelectedCorner: (id) =>
    set((state) =>
      autosaveCurrentRoom(state, {
        selectedCornerId: id,
      }),
    ),
  updateCornerFirstWall: (cornerId, wallId) =>
    set((state) =>
      autosaveCurrentRoom(state, {
        selectedCornerId: cornerId,
        cornerConnections: state.cornerConnections.map((corner) =>
          corner.id === cornerId ? { ...corner, firstInstalledWallId: wallId } : corner,
        ),
      }),
    ),
  reverseCornerOrder: (cornerId) =>
    set((state) => {
      const corner = state.cornerConnections.find((item) => item.id === cornerId);
      if (!corner) return state;
      const nextFirst =
        corner.firstInstalledWallId === corner.wallAId ? corner.wallBId : corner.wallAId;

      return autosaveCurrentRoom(state, {
        selectedCornerId: cornerId,
        cornerConnections: state.cornerConnections.map((item) =>
          item.id === cornerId ? { ...item, firstInstalledWallId: nextFirst } : item,
        ),
      });
    }),
  updateInstallationOrder: (installationOrder) =>
    set((state) =>
      autosaveCurrentRoom(state, {
        installationOrder,
        cornerConnections: applyInstallationOrderToCorners(
          state.cornerConnections,
          installationOrder,
        ),
      }),
    ),
  splitWall: (wallId) =>
    set((state) => {
      const wallToSplit = state.walls.find((wall) => wall.id === wallId);
      if (!wallToSplit || isSplitWallSection(wallToSplit.id)) return state;

      const [sectionOne, sectionTwo] = createSplitWallSections(wallToSplit);
      const nextWalls = state.walls.flatMap((wall) =>
        wall.id === wallId ? [sectionOne, sectionTwo] : [wall],
      );
      const wallOrderIndex = state.installationOrder.indexOf(wallId);
      const nextInstallationOrder =
        wallOrderIndex === -1
          ? [...state.installationOrder, sectionOne.id, sectionTwo.id]
          : state.installationOrder.flatMap((orderedWallId) =>
              orderedWallId === wallId ? [sectionOne.id, sectionTwo.id] : [orderedWallId],
            );
      const nextCornerConnections = state.cornerConnections.map((corner) => {
        function remapCornerWall(cornerWallId: WallId, edge: WallEdge) {
          if (cornerWallId !== wallId) return cornerWallId;
          return edge === "left" ? sectionOne.id : sectionTwo.id;
        }

        return {
          ...corner,
          wallAId: remapCornerWall(corner.wallAId, corner.wallAEdge),
          wallBId: remapCornerWall(corner.wallBId, corner.wallBEdge),
          firstInstalledWallId:
            corner.firstInstalledWallId === wallId ? sectionOne.id : corner.firstInstalledWallId,
        };
      });

      return autosaveCurrentRoom(state, {
        activeWallId: sectionOne.id,
        installationOrder: nextInstallationOrder,
        walls: nextWalls,
        cornerConnections: applyInstallationOrderToCorners(
          nextCornerConnections,
          nextInstallationOrder,
        ),
      });
    }),
  unsplitWall: (wallId) =>
    set((state) => {
      const baseWallId = getBaseWallId(wallId);
      const sectionIds = getBaseWallSections(state.walls, baseWallId).map((wall) => wall.id);
      const mergedWall = createUnsplitWall(state.walls, baseWallId);
      if (!mergedWall) return state;
      const wallAfterMerge = mergedWall;

      let insertedMergedWall = false;
      const nextWalls = state.walls.flatMap((wall) => {
        if (!sectionIds.includes(wall.id)) return [wall];
        if (insertedMergedWall) return [];
        insertedMergedWall = true;
        return [wallAfterMerge];
      });
      let insertedMergedOrder = false;
      const nextInstallationOrder = state.installationOrder.flatMap((orderedWallId) => {
        if (!sectionIds.includes(orderedWallId)) return [orderedWallId];
        if (insertedMergedOrder) return [];
        insertedMergedOrder = true;
        return [wallAfterMerge.id];
      });
      const completedInstallationOrder = insertedMergedOrder
        ? nextInstallationOrder
        : [...nextInstallationOrder, wallAfterMerge.id];
      const nextCornerConnections = state.cornerConnections.map((corner) => {
        function remapCornerWall(cornerWallId: WallId) {
          return sectionIds.includes(cornerWallId) ? wallAfterMerge.id : cornerWallId;
        }

        return {
          ...corner,
          wallAId: remapCornerWall(corner.wallAId),
          wallBId: remapCornerWall(corner.wallBId),
          firstInstalledWallId: remapCornerWall(corner.firstInstalledWallId),
        };
      });

      return autosaveCurrentRoom(state, {
        activeWallId: wallAfterMerge.id,
        installationOrder: completedInstallationOrder,
        walls: nextWalls,
        cornerConnections: applyInstallationOrderToCorners(
          nextCornerConnections,
          completedInstallationOrder,
        ),
      });
    }),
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
                substrateWidth: patch.substrateWidth ?? patch.width ?? wall.substrateWidth,
                width: patch.substrateWidth ?? patch.width ?? wall.width,
                finishedAssemblyThickness:
                  patch.finishedAssemblyThickness === undefined
                    ? wall.finishedAssemblyThickness
                    : Math.max(0, patch.finishedAssemblyThickness),
                regions: wall.regions.map((region) =>
                  region.id === "main"
                    ? {
                        ...region,
                        width: patch.substrateWidth ?? patch.width ?? wall.width,
                        height: patch.height ?? wall.height,
                      }
                    : region,
                ),
              }
            : wall,
        ),
      }),
    ),
  addMask: (wallId, mask) =>
    set((state) =>
      autosaveCurrentRoom(state, {
        walls: state.walls.map((wall) =>
          wall.id === wallId
            ? {
                ...wall,
                masks: [...wall.masks, mask],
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
                  {
                    if (mask.id !== maskId) return mask;
                    const nextWidth = clamp(patch.width ?? mask.width, 0.125, wall.width);
                    const nextHeight = clamp(patch.height ?? mask.height, 0.125, wall.height);

                    return {
                      ...mask,
                      ...patch,
                      width: nextWidth,
                      height: nextHeight,
                      x: clamp(patch.x ?? mask.x, 0, wall.width - nextWidth),
                      y: clamp(patch.y ?? mask.y, 0, wall.height - nextHeight),
                    };
                  }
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
            : {
                ...wall,
                yOriginMode:
                  wall.yOriginMode === "mask" && wall.yOriginMaskId === maskId ? "point" : wall.yOriginMode,
                yOriginMaskId:
                  wall.yOriginMode === "mask" && wall.yOriginMaskId === maskId
                    ? undefined
                    : wall.yOriginMaskId,
              },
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

function getLayoutOriginX(wall: Wall, cornerGeometry: WallCornerGeometry) {
  if (wall.originMode === "left") return cornerGeometry.layoutStartInset;
  if (wall.originMode === "right") return cornerGeometry.substrateWidth - cornerGeometry.layoutEndInset;
  return getOriginX(wall);
}

function getWallById(walls: Wall[], wallId: WallId) {
  return walls.find((wall) => wall.id === wallId);
}

function getRoomMaskById(walls: Wall[], maskId?: string) {
  if (!maskId) return null;
  for (const wall of walls) {
    const mask = wall.masks.find((item) => item.id === maskId);
    if (mask) return { wall, mask };
  }
  return null;
}

function getCornerWallEdge(corner: CornerConnection, wallId: WallId): WallEdge | null {
  if (corner.wallAId === wallId) return corner.wallAEdge;
  if (corner.wallBId === wallId) return corner.wallBEdge;
  return null;
}

function getOtherCornerWallId(corner: CornerConnection, wallId: WallId): WallId | null {
  if (corner.wallAId === wallId) return corner.wallBId;
  if (corner.wallBId === wallId) return corner.wallAId;
  return null;
}

function getWallCornerConditions(
  wall: Wall,
  walls: Wall[],
  cornerConnections: CornerConnection[],
): WallCornerCondition[] {
  return cornerConnections
    .map((corner) => {
      const edge = getCornerWallEdge(corner, wall.id);
      const adjacentWallId = getOtherCornerWallId(corner, wall.id);
      const adjacentWall = adjacentWallId ? getWallById(walls, adjacentWallId) : undefined;
      if (!edge || !adjacentWall) return null;

      const installedFirst = corner.firstInstalledWallId === wall.id;
      const amount = installedFirst
        ? adjacentWall.finishedAssemblyThickness
        : adjacentWall.finishedAssemblyThickness;

      return {
        edge,
        corner,
        adjacentWall,
        installedFirst,
        amount,
      };
    })
    .filter((condition): condition is WallCornerCondition => Boolean(condition));
}

function calculateWallCornerGeometry(
  wall: Wall,
  walls: Wall[],
  cornerConnections: CornerConnection[],
): WallCornerGeometry {
  const substrateWidth = wall.substrateWidth ?? wall.width;
  const conditions = getWallCornerConditions(wall, walls, cornerConnections);
  let layoutStartInset = 0;
  let layoutEndInset = 0;
  let leftOccludedWidth = 0;
  let rightOccludedWidth = 0;

  conditions.forEach((condition) => {
    if (condition.installedFirst) {
      if (condition.edge === "left") leftOccludedWidth = condition.amount;
      if (condition.edge === "right") rightOccludedWidth = condition.amount;
      return;
    }

    if (condition.edge === "left") layoutStartInset = condition.amount;
    if (condition.edge === "right") layoutEndInset = condition.amount;
  });

  const effectiveLayoutWidth = Math.max(0, substrateWidth - layoutStartInset - layoutEndInset);
  const visibleWidth = Math.max(0, substrateWidth - leftOccludedWidth - rightOccludedWidth);

  return {
    substrateWidth,
    layoutStartInset,
    layoutEndInset,
    effectiveLayoutWidth,
    leftOccludedWidth,
    rightOccludedWidth,
    visibleWidth,
  };
}

function getCornerName(corner: CornerConnection, walls: Wall[]) {
  const wallA = getWallById(walls, corner.wallAId);
  const wallB = getWallById(walls, corner.wallBId);
  return `${wallA?.name ?? corner.wallAId} / ${wallB?.name ?? corner.wallBId}`;
}

function getOriginY(wall: Wall, state: PlannerState) {
  if (wall.yOriginMode === "bottom") return wall.height;
  if (wall.yOriginMode === "top") return 0;
  if (wall.yOriginMode === "center") return wall.height / 2;
  if (wall.yOriginMode === "mask") {
    const roomMask = getRoomMaskById(state.walls, wall.yOriginMaskId);
    if (!roomMask) return wall.yOriginPoint;
    const maskDistanceFromFloor =
      roomMask.wall.height - roomMask.mask.y - roomMask.mask.height / 2;
    return wall.height - maskDistanceFromFloor;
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

function rectToMask(rect: TileCutout, sourceMask: Mask): Mask {
  return {
    ...sourceMask,
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
    openingInset: undefined,
  };
}

function getMaskRects(mask: Mask): TileCutout[] {
  const inset = mask.openingInset;
  if (!inset || inset <= 0 || mask.width <= inset * 2 || mask.height <= inset * 2) {
    return [{ x: mask.x, y: mask.y, width: mask.width, height: mask.height }];
  }

  return [
    { x: mask.x, y: mask.y, width: mask.width, height: inset },
    { x: mask.x, y: mask.y + mask.height - inset, width: mask.width, height: inset },
    { x: mask.x, y: mask.y + inset, width: inset, height: mask.height - inset * 2 },
    {
      x: mask.x + mask.width - inset,
      y: mask.y + inset,
      width: inset,
      height: mask.height - inset * 2,
    },
  ];
}

function getMaskRectCutout(piece: TilePiece, mask: Mask) {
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

function getMaskCutouts(piece: TilePiece, mask: Mask) {
  return getMaskRects(mask)
    .map((rect) => getMaskRectCutout(piece, rectToMask(rect, mask)))
    .filter((cutout): cutout is TileCutout | "covered" => Boolean(cutout));
}

function applyMaskCutouts(piece: TilePiece, masks: Mask[]) {
  const cutouts: TileCutout[] = [];

  for (const mask of masks) {
    for (const cutout of getMaskCutouts(piece, mask)) {
      if (cutout === "covered") return null;
      cutouts.push(cutout);
    }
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

function maskPath(mask: Mask) {
  const right = mask.x + mask.width;
  const bottom = mask.y + mask.height;
  const outer = `M ${mask.x} ${mask.y} H ${right} V ${bottom} H ${mask.x} Z`;
  const inset = mask.openingInset;

  if (!inset || inset <= 0 || mask.width <= inset * 2 || mask.height <= inset * 2) {
    return outer;
  }

  const innerX = mask.x + inset;
  const innerY = mask.y + inset;
  const innerRight = right - inset;
  const innerBottom = bottom - inset;
  return `${outer} M ${innerX} ${innerY} H ${innerRight} V ${innerBottom} H ${innerX} Z`;
}

function calculateTiles(wall: Wall, state: PlannerState) {
  const pieces: TilePiece[] = [];
  const sortedRegions = [...wall.regions].sort((a, b) => a.priority - b.priority);
  const cornerGeometry = calculateWallCornerGeometry(
    wall,
    state.walls,
    state.cornerConnections,
  );

  sortedRegions.forEach((region) => {
    const tile = state.tileTypes.find((item) => item.id === region.tileTypeId) ?? state.tileTypes[0];
    const tileWidth = tile.actualWidth;
    const tileHeight = tile.actualHeight;
    const moduleWidth = tileWidth + tile.groutX;
    const moduleHeight = tileHeight + tile.groutY;
    const regionX = 0;
    const regionY = 0;
    const regionWidth = cornerGeometry.substrateWidth;
    const regionHeight = wall.height;
    const xTileMin = regionX + cornerGeometry.layoutStartInset + tile.groutX;
    const xTileMax = regionX + regionWidth - cornerGeometry.layoutEndInset - tile.groutX;
    const yTileMin = regionY + tile.groutY;
    const yTileMax = regionY + regionHeight - tile.groutY;
    if (xTileMax <= xTileMin) return;
    if (yTileMax <= yTileMin) return;

    const originCenterX = region.independentOrigin ? region.x : getLayoutOriginX(wall, cornerGeometry);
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
  const wallCornerGeometry = calculateWallCornerGeometry(
    activeWall,
    planner.walls,
    planner.cornerConnections,
  );
  const [selectedMaskId, setSelectedMaskId] = useState<string | null>(null);
  const activeMask =
    activeWall.masks.find((mask) => mask.id === selectedMaskId) ?? activeWall.masks[0] ?? null;
  const [isMaskDialogOpen, setIsMaskDialogOpen] = useState(false);
  const [editingMaskId, setEditingMaskId] = useState<string | null>(null);
  const [maskDraft, setMaskDraft] = useState<MaskDraft>(() => createMaskDraft(activeWall));
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [storageReady, setStorageReady] = useState(false);
  const pieces = useMemo(() => calculateTiles(activeWall, planner), [activeWall, planner]);
  const cuts = pieces.filter((piece) => !piece.isFull);
  const smallCuts = cuts.filter((piece) => piece.isSmall);
  const originX = getLayoutOriginX(activeWall, wallCornerGeometry);
  const originY = getOriginY(activeWall, planner);
  const displayedOriginX = originX + activeWall.xOffset;
  const displayedOriginY = originY + activeWall.yOffset;
  const [selectedTileKey, setSelectedTileKey] = useState<string | null>(null);
  const selectedTile = pieces.find((piece) => piece.key === selectedTileKey);
  const roomMaskOptions = planner.walls.flatMap((wall) =>
    wall.masks.map((mask) => ({
      wallId: wall.id,
      wallName: wall.name,
      mask,
    })),
  );
  const scale = Math.min(8, 780 / wallCornerGeometry.substrateWidth, 570 / activeWall.height);
  const canvasWidth = wallCornerGeometry.substrateWidth * scale;
  const canvasHeight = activeWall.height * scale;

  function clearSelectedTile() {
    setSelectedTileKey(null);
  }

  function openMaskDialog() {
    setEditingMaskId(null);
    setMaskDraft(createMaskDraft(activeWall));
    setIsMaskDialogOpen(true);
    setSelectedTileKey(null);
  }

  function openEditMaskDialog(mask: Mask) {
    setEditingMaskId(mask.id);
    setSelectedMaskId(mask.id);
    setMaskDraft(createMaskDraftFromMask(activeWall, mask));
    setIsMaskDialogOpen(true);
    setSelectedTileKey(null);
  }

  function updateMaskDraft(patch: Partial<MaskDraft>) {
    setMaskDraft((currentDraft) => {
      const nextDraft = { ...currentDraft, ...patch };
      const width = clamp(nextDraft.width, 0.125, activeWall.substrateWidth);
      const height = clamp(nextDraft.height, 0.125, activeWall.height);
      let left = nextDraft.left;
      let bottom = nextDraft.bottom;

      if (patch.right !== undefined) {
        left = activeWall.substrateWidth - width - patch.right;
      }
      if (patch.left !== undefined || patch.width !== undefined) {
        left = nextDraft.left;
      }
      if (patch.top !== undefined) {
        bottom = activeWall.height - height - patch.top;
      }
      if (patch.bottom !== undefined || patch.height !== undefined) {
        bottom = nextDraft.bottom;
      }

      left = clamp(left, 0, Math.max(0, activeWall.substrateWidth - width));
      bottom = clamp(bottom, 0, Math.max(0, activeWall.height - height));

      return {
        ...nextDraft,
        width,
        height,
        left,
        right: Math.max(0, activeWall.substrateWidth - left - width),
        bottom,
        top: Math.max(0, activeWall.height - bottom - height),
      };
    });
  }

  function applyMaskPreset(presetId: string) {
    const preset = MASK_PRESETS.find((item) => item.id === presetId) ?? MASK_PRESETS[0];
    setMaskDraft(createMaskDraft(activeWall, preset));
  }

  function saveMaskFromDialog() {
    const mask = maskFromDraft(maskDraft, activeWall);
    if (editingMaskId) {
      planner.updateMask(activeWall.id, editingMaskId, {
        name: mask.name,
        x: mask.x,
        y: mask.y,
        width: mask.width,
        height: mask.height,
        openingInset: mask.openingInset,
      });
      setSelectedMaskId(editingMaskId);
    } else {
      planner.addMask(activeWall.id, mask);
      setSelectedMaskId(mask.id);
    }
    setIsMaskDialogOpen(false);
  }

  function deleteEditingMask() {
    if (!editingMaskId) return;
    planner.deleteMask(activeWall.id, editingMaskId);
    setSelectedMaskId(null);
    setEditingMaskId(null);
    setIsMaskDialogOpen(false);
  }

  function roomFileName(name: string) {
    const safeName = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    return `${safeName || "tile-planner-room"}.json`;
  }

  function saveRoomFile() {
    const room = snapshotSavedRoom(planner);
    const payload = JSON.stringify(
      {
        fileType: "tile-planner-room",
        schemaVersion: SAVED_ROOM_SCHEMA_VERSION,
        room,
      },
      null,
      2,
    );
    const url = URL.createObjectURL(new Blob([payload], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = roomFileName(room.name);
    link.click();
    URL.revokeObjectURL(url);
  }

  async function loadRoomFile(file: File) {
    const text = await file.text();
    const parsed = JSON.parse(text) as { room?: SavedRoom } | SavedRoom;
    const room = ("room" in parsed && parsed.room ? parsed.room : parsed) as SavedRoom;
    const normalizedRoom = normalizeSavedRoom({
      ...room,
      id: room.id || `room-${Date.now()}`,
    } as SavedRoom);

    planner.hydrateSavedRooms([
      ...planner.savedRooms.filter((savedRoom) => savedRoom.id !== normalizedRoom.id),
      normalizedRoom,
    ]);
    usePlanner.getState().loadRoom(normalizedRoom.id);
  }

  useEffect(() => {
    const raw = window.localStorage.getItem(SAVED_ROOMS_STORAGE_KEY);
    if (raw) {
      try {
        const stored = JSON.parse(raw) as { savedRooms?: SavedRoom[] };
        if (stored.savedRooms) planner.hydrateSavedRooms(stored.savedRooms);
      } catch {
        // Ignore invalid local storage and leave the current room untouched.
      }
    }
    setStorageReady(true);
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    window.localStorage.setItem(
      SAVED_ROOMS_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: SAVED_ROOM_SCHEMA_VERSION,
        savedRooms: planner.savedRooms,
      }),
    );
  }, [planner.savedRooms, storageReady]);

  function setSharedDatumFromYOrigin(mode: VerticalOriginMode, yOriginMaskId?: string) {
    let nextDatum = planner.roomDatum;

    if (mode === "bottom") nextDatum = activeWall.height;
    if (mode === "top") nextDatum = 0;
    if (mode === "center") nextDatum = activeWall.height / 2;
    if (mode === "point") nextDatum = activeWall.yOriginPoint;
    if (mode === "mask") {
      const roomMask = getRoomMaskById(planner.walls, yOriginMaskId);
      if (roomMask) {
        const maskDistanceFromFloor =
          roomMask.wall.height - roomMask.mask.y - roomMask.mask.height / 2;
        nextDatum = activeWall.height - maskDistanceFromFloor;
      }
    }

    planner.walls.forEach((wall) => {
      let wallDatum = nextDatum;
      if (mode === "bottom") wallDatum = wall.height;
      if (mode === "top") wallDatum = 0;
      if (mode === "center") wallDatum = wall.height / 2;
      if (mode === "mask") {
        const roomMask = getRoomMaskById(planner.walls, yOriginMaskId);
        if (roomMask) {
          const maskDistanceFromFloor =
            roomMask.wall.height - roomMask.mask.y - roomMask.mask.height / 2;
          wallDatum = wall.height - maskDistanceFromFloor;
        }
      }

      planner.updateWall(wall.id, {
        yOriginMode: mode,
        yOriginMaskId,
        yOriginPoint: wallDatum,
      });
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
            <NumberField label="Substrate width" value={activeWall.substrateWidth} min={1} onChange={(substrateWidth) => planner.updateWall(activeWall.id, { substrateWidth })} />
            <NumberField label="Height" value={activeWall.height} min={24} onChange={(height) => planner.updateWall(activeWall.id, { height })} />
          </div>
          <NumberField
            label="Finished tile-assembly thickness"
            value={activeWall.finishedAssemblyThickness}
            min={0}
            step={0.0625}
            onChange={(finishedAssemblyThickness) =>
              planner.updateWall(activeWall.id, { finishedAssemblyThickness })
            }
          />
          <p className="muted-text">
            Total distance from substrate face to finished tile face, including tile and setting material.
          </p>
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
              {roomMaskOptions.map(({ wallId, wallName, mask }) => (
                <option key={`${wallId}-${mask.id}`} value={`mask:${mask.id}`}>
                  Center of {wallName}: {mask.name || "unnamed mask"}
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
                planner.walls.forEach((wall) => {
                  planner.updateWall(wall.id, {
                    yOriginMode: "point",
                    yOriginMaskId: undefined,
                    yOriginPoint,
                  });
                });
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
            <p>{formatInches(wallCornerGeometry.substrateWidth)} substrate width x {formatInches(activeWall.height)} high</p>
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
            <button
              className="active"
              onClick={() =>
                isSplitWallSection(activeWall.id)
                  ? planner.unsplitWall(activeWall.id)
                  : planner.splitWall(activeWall.id)
              }
            >
              {isSplitWallSection(activeWall.id) ? "Unsplit wall" : "Split wall"}
            </button>
          </div>
        </div>

        <div className="wall-stage">
          <svg
            role="img"
            aria-label="Interactive wall tile layout"
            width={canvasWidth}
            height={canvasHeight}
            viewBox={`0 0 ${wallCornerGeometry.substrateWidth} ${activeWall.height}`}
            onPointerDown={clearSelectedTile}
          >
            <defs>
              <pattern id="paper" width="6" height="6" patternUnits="userSpaceOnUse">
                <path d="M 6 0 L 0 0 0 6" fill="none" stroke="#d8dedc" strokeWidth="0.08" />
              </pattern>
            </defs>
            <rect width={wallCornerGeometry.substrateWidth} height={activeWall.height} fill="url(#paper)" stroke="#26342f" strokeWidth="0.7" />
            {wallCornerGeometry.layoutStartInset > 0 ? (
              <>
                <rect x="0" y="0" width={wallCornerGeometry.layoutStartInset} height={activeWall.height} className="assembly-gap" />
                <line x1={wallCornerGeometry.layoutStartInset} x2={wallCornerGeometry.layoutStartInset} y1="0" y2={activeWall.height} className="adjusted-boundary" />
              </>
            ) : null}
            {wallCornerGeometry.layoutEndInset > 0 ? (
              <>
                <rect x={wallCornerGeometry.substrateWidth - wallCornerGeometry.layoutEndInset} y="0" width={wallCornerGeometry.layoutEndInset} height={activeWall.height} className="assembly-gap" />
                <line x1={wallCornerGeometry.substrateWidth - wallCornerGeometry.layoutEndInset} x2={wallCornerGeometry.substrateWidth - wallCornerGeometry.layoutEndInset} y1="0" y2={activeWall.height} className="adjusted-boundary" />
              </>
            ) : null}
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
            {wallCornerGeometry.leftOccludedWidth > 0 ? (
              <g>
                <rect x="0" y="0" width={wallCornerGeometry.leftOccludedWidth} height={activeWall.height} className="concealed-base" />
                <line x1={wallCornerGeometry.leftOccludedWidth} x2={wallCornerGeometry.leftOccludedWidth} y1="0" y2={activeWall.height} className="concealed-edge" />
              </g>
            ) : null}
            {wallCornerGeometry.rightOccludedWidth > 0 ? (
              <g>
                <rect x={wallCornerGeometry.substrateWidth - wallCornerGeometry.rightOccludedWidth} y="0" width={wallCornerGeometry.rightOccludedWidth} height={activeWall.height} className="concealed-base" />
                <line x1={wallCornerGeometry.substrateWidth - wallCornerGeometry.rightOccludedWidth} x2={wallCornerGeometry.substrateWidth - wallCornerGeometry.rightOccludedWidth} y1="0" y2={activeWall.height} className="concealed-edge" />
              </g>
            ) : null}
            {activeWall.masks.map((mask) => (
              <g key={mask.id}>
                <path d={maskPath(mask)} fill="#111111" fillRule="evenodd" opacity="0.88" />
                <text x={mask.x + mask.width / 2} y={mask.y + mask.height / 2} textAnchor="middle" dominantBaseline="middle" className="mask-label">
                  {mask.name}
                </text>
              </g>
            ))}
            <line x1="0" x2={wallCornerGeometry.substrateWidth} y1={planner.roomDatum} y2={planner.roomDatum} className="datum-line" />
            <line x1={displayedOriginX} x2={displayedOriginX} y1="0" y2={activeWall.height} className="origin-line" />
            <line x1="0" x2={wallCornerGeometry.substrateWidth} y1={displayedOriginY} y2={displayedOriginY} className="origin-line" />
            <circle cx={displayedOriginX} cy={displayedOriginY} r="1.5" fill="#2563eb" />
          </svg>
        </div>

        <div className="legend-row">
          <span><i className="full" /> Full tile</span>
          <span><i className="cut" /> Cut tile</span>
          <span><i className="small" /> Small cut</span>
          <span><i className="mask" /> Masked area</span>
          <span><i className="concealed" /> Tile blocked by adjacent wall</span>
          <span><i className="assembly" /> Space occupied by previously tiled wall</span>
        </div>
      </section>

      <section className="right-panel">
        <ControlGroup title="Room installation diagram">
          <RoomInstallationDiagram
            cornerConnections={planner.cornerConnections}
            activeWallId={activeWall.id}
            installationOrder={planner.installationOrder}
            walls={planner.walls}
          />
          <InstallationOrderList
            installationOrder={planner.installationOrder}
            walls={planner.walls}
            onChange={planner.updateInstallationOrder}
          />
        </ControlGroup>

        <ControlGroup title="Masks">
          <button
            className="wide-action"
            onClick={openMaskDialog}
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
                <button className="wide-action" onClick={() => openEditMaskDialog(activeMask)}>
                  Edit Mask
                </button>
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
            <button className="wide-action" onClick={saveRoomFile}>
              Save File
            </button>
            <button className="wide-action" onClick={() => fileInputRef.current?.click()}>
              Load File
            </button>
          </div>
          <input
            ref={fileInputRef}
            className="hidden-file-input"
            type="file"
            accept="application/json,.json"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              try {
                await loadRoomFile(file);
              } catch {
                window.alert("That room file could not be loaded.");
              } finally {
                event.target.value = "";
              }
            }}
          />
          <p className="muted-text">
            Save File creates a room file you can load back into this planner later.
          </p>
        </ControlGroup>
      </section>
      {isMaskDialogOpen ? (
        <div className="modal-backdrop" role="presentation">
          <div className="mask-dialog" role="dialog" aria-modal="true" aria-labelledby="mask-dialog-title">
            <div className="dialog-header">
              <div>
                <h3 id="mask-dialog-title">{editingMaskId ? "Edit Mask" : "Add Mask"}</h3>
                <p>{activeWall.name}</p>
              </div>
              <button className="icon-action" onClick={() => setIsMaskDialogOpen(false)} type="button">
                x
              </button>
            </div>
            <label className="number-field">
              <span>Preloaded mask</span>
              <select
                className="text-input"
                value={maskDraft.presetId}
                onChange={(event) => applyMaskPreset(event.target.value)}
              >
                {MASK_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name} ({formatInches(preset.width)} x {formatInches(preset.height)})
                  </option>
                ))}
              </select>
            </label>
            <label className="number-field">
              <span>Mask name</span>
              <input
                value={maskDraft.name}
                onChange={(event) => updateMaskDraft({ name: event.target.value })}
              />
            </label>
            <div className="two-col">
              <NumberField label="Mask W" value={maskDraft.width} min={0.125} step={0.125} onChange={(width) => updateMaskDraft({ width })} />
              <NumberField label="Mask H" value={maskDraft.height} min={0.125} step={0.125} onChange={(height) => updateMaskDraft({ height })} />
            </div>
            <div className="mask-drawing-fields">
              <NumberField label="Top edge to top of wall" value={maskDraft.top} min={0} step={0.125} onChange={(top) => updateMaskDraft({ top })} />
              <div className="mask-drawing-row">
                <NumberField label="Left edge to left wall" value={maskDraft.left} min={0} step={0.125} onChange={(left) => updateMaskDraft({ left })} />
                <div className={`mask-drawing-preview ${maskDraft.presetId === "shower-accent-tile" ? "framed" : ""}`}>
                  <span>{formatInches(maskDraft.width)}</span>
                  <strong>{maskDraft.name || "Mask"}</strong>
                  <span>{formatInches(maskDraft.height)}</span>
                </div>
                <NumberField label="Right edge to right wall" value={maskDraft.right} min={0} step={0.125} onChange={(right) => updateMaskDraft({ right })} />
              </div>
              <NumberField label="Bottom edge to bottom of wall" value={maskDraft.bottom} min={0} step={0.125} onChange={(bottom) => updateMaskDraft({ bottom })} />
            </div>
            <div className="dialog-actions">
              <button className="wide-action" onClick={saveMaskFromDialog} type="button">
                {editingMaskId ? "Save Mask" : "Add Mask"}
              </button>
              <button className="wide-action secondary-action" onClick={() => setIsMaskDialogOpen(false)} type="button">
                Cancel
              </button>
            </div>
            {editingMaskId ? (
              <button className="danger-action" onClick={deleteEditingMask} type="button">
                Delete Selected Mask
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </main>
  );
}

function RoomInstallationDiagram({
  walls,
  cornerConnections,
  activeWallId,
  installationOrder,
}: {
  walls: Wall[];
  cornerConnections: CornerConnection[];
  activeWallId: WallId;
  installationOrder: WallId[];
}) {
  const activeBaseWallId = getBaseWallId(activeWallId);
  const orderedBaseWallIds = BASE_WALL_IDS
    .map((baseWallId) => {
      const sectionIds = getBaseWallSections(walls, baseWallId).map((wall) => wall.id);
      const orderPosition = Math.min(
        ...sectionIds.map((sectionId) => orderIndex(installationOrder, sectionId)),
      );
      return { baseWallId, orderPosition };
    })
    .sort((a, b) => b.orderPosition - a.orderPosition)
    .map((item) => item.baseWallId);

  function isFirstAtCorner(baseWallId: BaseWallId, cornerId: string) {
    const corner = cornerConnections.find((item) => item.id === cornerId);
    return corner ? getBaseWallId(corner.firstInstalledWallId) === baseWallId : false;
  }

  function gapIfSecond(baseWallId: BaseWallId, cornerId: string) {
    return isFirstAtCorner(baseWallId, cornerId) ? 0 : 16;
  }

  function isSplit(baseWallId: BaseWallId) {
    return getBaseWallSections(walls, baseWallId).length > 1;
  }

  function horizontalWall(
    baseWallId: BaseWallId,
    y: number,
    x1: number,
    x2: number,
  ) {
    if (!isSplit(baseWallId)) {
      return (
        <line
          key={baseWallId}
          x1={x1}
          y1={y}
          x2={x2}
          y2={y}
          className="diagram-wall"
        />
      );
    }

    const center = (x1 + x2) / 2;
    const gap = 16;
    return (
      <g key={baseWallId}>
        <line x1={x1} y1={y} x2={center - gap / 2} y2={y} className="diagram-wall" />
        <line x1={center + gap / 2} y1={y} x2={x2} y2={y} className="diagram-wall" />
      </g>
    );
  }

  function verticalWall(
    baseWallId: BaseWallId,
    x: number,
    y1: number,
    y2: number,
  ) {
    if (!isSplit(baseWallId)) {
      return (
        <line
          key={baseWallId}
          x1={x}
          y1={y1}
          x2={x}
          y2={y2}
          className="diagram-wall"
        />
      );
    }

    const center = (y1 + y2) / 2;
    const gap = 16;
    return (
      <g key={baseWallId}>
        <line x1={x} y1={y1} x2={x} y2={center - gap / 2} className="diagram-wall" />
        <line x1={x} y1={center + gap / 2} x2={x} y2={y2} className="diagram-wall" />
      </g>
    );
  }

  return (
    <svg className="room-diagram" viewBox="0 0 280 170" role="img" aria-label="Room installation order diagram">
      {orderedBaseWallIds.map((baseWallId) => {
        if (baseWallId === "shower-head") {
          return horizontalWall(
            baseWallId,
            34,
            34 + gapIfSecond(baseWallId, "corner-shower-niche"),
            246 - gapIfSecond(baseWallId, "corner-shower-drain"),
          );
        }

        if (baseWallId === "opposite") {
          return verticalWall(
            baseWallId,
            246,
            34 + gapIfSecond(baseWallId, "corner-shower-drain"),
            136 - gapIfSecond(baseWallId, "corner-drain-opposite"),
          );
        }

        if (baseWallId === "drain") {
          return horizontalWall(
            baseWallId,
            136,
            34 + gapIfSecond(baseWallId, "corner-niche-opposite"),
            246 - gapIfSecond(baseWallId, "corner-drain-opposite"),
          );
        }

        return verticalWall(
          baseWallId,
          34,
          34 + gapIfSecond(baseWallId, "corner-shower-niche"),
          136 - gapIfSecond(baseWallId, "corner-niche-opposite"),
        );
      })}
      <text x="140" y="21" textAnchor="middle" className="diagram-label">{baseWallName(walls, "shower-head")}</text>
      <text x="258" y="85" textAnchor="middle" dominantBaseline="middle" className="diagram-label vertical-label">{baseWallName(walls, "opposite")}</text>
      <text x="140" y="158" textAnchor="middle" className="diagram-label">{baseWallName(walls, "drain")}</text>
      <text x="22" y="85" textAnchor="middle" dominantBaseline="middle" className="diagram-label vertical-label">{baseWallName(walls, "niche")}</text>
      {activeBaseWallId === "shower-head" ? (
        <path d="M 140 48 L 132 60 H 148 Z" className="diagram-active-pointer" />
      ) : null}
      {activeBaseWallId === "drain" ? (
        <path d="M 140 122 L 132 110 H 148 Z" className="diagram-active-pointer" />
      ) : null}
      {activeBaseWallId === "niche" ? (
        <path d="M 48 85 L 60 77 V 93 Z" className="diagram-active-pointer" />
      ) : null}
      {activeBaseWallId === "opposite" ? (
        <path d="M 232 85 L 220 77 V 93 Z" className="diagram-active-pointer" />
      ) : null}
    </svg>
  );
}

function InstallationOrderList({
  walls,
  installationOrder,
  onChange,
}: {
  walls: Wall[];
  installationOrder: WallId[];
  onChange: (installationOrder: WallId[]) => void;
}) {
  const [draggedWallId, setDraggedWallId] = useState<WallId | null>(null);

  function moveWall(targetWallId: WallId) {
    if (!draggedWallId || draggedWallId === targetWallId) return;
    const sourceIndex = installationOrder.indexOf(draggedWallId);
    const targetIndex = installationOrder.indexOf(targetWallId);
    const nextOrder = installationOrder.filter((wallId) => wallId !== draggedWallId);
    const adjustedTargetIndex = nextOrder.indexOf(targetWallId);
    const insertIndex = sourceIndex < targetIndex ? adjustedTargetIndex + 1 : adjustedTargetIndex;
    nextOrder.splice(insertIndex, 0, draggedWallId);
    onChange(nextOrder);
  }

  return (
    <div className="installation-order-list">
      <strong>Installation order</strong>
      {installationOrder.map((wallId, index) => {
        const wall = getWallById(walls, wallId);
        return (
          <button
            className="installation-order-item"
            draggable
            key={wallId}
            onDragStart={() => setDraggedWallId(wallId)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={() => {
              moveWall(wallId);
              setDraggedWallId(null);
            }}
            onDragEnd={() => setDraggedWallId(null)}
            type="button"
          >
            <span>{index + 1}</span>
            <strong>{wall?.name ?? wallId}</strong>
          </button>
        );
      })}
    </div>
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
