"use client";

import { PointerEvent, ReactNode, useMemo, useState } from "react";
import { create } from "zustand";

type OriginMode = "left" | "right" | "center" | "point" | "niche" | "valve";
type Orientation = "horizontal" | "vertical";
type WallId = "shower-long" | "plumbing" | "return";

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
  datumOverride: boolean;
  regions: TileRegion[];
  masks: Mask[];
  leftConnection?: WallId;
  rightConnection?: WallId;
  installedAfter?: WallId;
};

type PlannerState = {
  activeWallId: WallId;
  roomDatum: number;
  smallCutThreshold: number;
  tileThickness: number;
  thinsetThickness: number;
  cornerJoint: number;
  tileTypes: TileType[];
  walls: Wall[];
  setActiveWall: (id: WallId) => void;
  updateRoomDatum: (value: number) => void;
  updateTile: (tileId: string, patch: Partial<TileType>) => void;
  updateWall: (wallId: WallId, patch: Partial<Wall>) => void;
  updateRegion: (wallId: WallId, regionId: string, patch: Partial<TileRegion>) => void;
  addMask: (wallId: WallId, x: number, y: number) => void;
  updateMask: (wallId: WallId, maskId: string, patch: Partial<Mask>) => void;
};

type TilePiece = {
  key: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  regionName: string;
  isFull: boolean;
  isSmall: boolean;
};

const initialTiles: TileType[] = [
  {
    id: "field",
    name: "12 x 24 porcelain",
    actualWidth: 11.75,
    actualHeight: 23.625,
    nominalWidth: 12,
    nominalHeight: 24,
    groutX: 0.125,
    groutY: 0.125,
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

const usePlanner = create<PlannerState>((set) => ({
  activeWallId: "shower-long",
  roomDatum: 0,
  smallCutThreshold: 2,
  tileThickness: 0.375,
  thinsetThickness: 0.125,
  cornerJoint: 0.125,
  tileTypes: initialTiles,
  walls: [
    {
      id: "shower-long",
      name: "Shower long wall",
      width: 96,
      height: 84,
      xOffset: 0,
      yOffset: 0,
      originMode: "center",
      originPoint: 48,
      datumOverride: false,
      rightConnection: "plumbing",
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
        {
          id: "accent",
          name: "Accent strip",
          tileTypeId: "mosaic",
          orientation: "horizontal",
          color: "#8fb2bc",
          priority: 2,
          x: 0,
          y: 43,
          width: 96,
          height: 12,
          independentOrigin: true,
          offsetX: 0,
          offsetY: 0,
        },
      ],
      masks: [{ id: "niche", name: "Niche mask", x: 60, y: 34, width: 18, height: 24 }],
    },
    {
      id: "plumbing",
      name: "Plumbing wall",
      width: 60,
      height: 84,
      xOffset: 0,
      yOffset: 0,
      originMode: "valve",
      originPoint: 30,
      datumOverride: false,
      leftConnection: "shower-long",
      installedAfter: "shower-long",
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
          width: 60,
          height: 84,
          independentOrigin: false,
          offsetX: 0,
          offsetY: 0,
        },
      ],
      masks: [{ id: "valve", name: "Valve mask", x: 27, y: 45, width: 6, height: 6 }],
    },
    {
      id: "return",
      name: "Return wall",
      width: 48,
      height: 84,
      xOffset: 0,
      yOffset: 0,
      originMode: "left",
      originPoint: 0,
      datumOverride: true,
      leftConnection: "shower-long",
      regions: [
        {
          id: "main",
          name: "Main field",
          tileTypeId: "field",
          orientation: "horizontal",
          color: "#d7e2dd",
          priority: 1,
          x: 0,
          y: 0,
          width: 48,
          height: 84,
          independentOrigin: false,
          offsetX: 0,
          offsetY: 0,
        },
      ],
      masks: [],
    },
  ],
  setActiveWall: (id) => set({ activeWallId: id }),
  updateRoomDatum: (value) => set({ roomDatum: value }),
  updateTile: (tileId, patch) =>
    set((state) => ({
      tileTypes: state.tileTypes.map((tile) => (tile.id === tileId ? { ...tile, ...patch } : tile)),
    })),
  updateWall: (wallId, patch) =>
    set((state) => ({
      walls: state.walls.map((wall) => (wall.id === wallId ? { ...wall, ...patch } : wall)),
    })),
  updateRegion: (wallId, regionId, patch) =>
    set((state) => ({
      walls: state.walls.map((wall) =>
        wall.id === wallId
          ? {
              ...wall,
              regions: wall.regions.map((region) =>
                region.id === regionId ? { ...region, ...patch } : region,
              ),
            }
          : wall,
      ),
    })),
  addMask: (wallId, x, y) =>
    set((state) => ({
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
    })),
  updateMask: (wallId, maskId, patch) =>
    set((state) => ({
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
    })),
}));

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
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
  if (wall.originMode === "center" || wall.originMode === "niche" || wall.originMode === "valve") {
    return wall.originPoint;
  }
  if (wall.originMode === "point") return wall.originPoint;
  return 0;
}

function getEffectiveStart(wall: Wall, state: PlannerState) {
  if (!wall.installedAfter) return 0;
  return state.tileThickness + state.thinsetThickness + state.cornerJoint;
}

function overlapsMask(piece: TilePiece, masks: Mask[]) {
  return masks.some(
    (mask) =>
      piece.x < mask.x + mask.width &&
      piece.x + piece.width > mask.x &&
      piece.y < mask.y + mask.height &&
      piece.y + piece.height > mask.y,
  );
}

function calculateTiles(wall: Wall, state: PlannerState) {
  const pieces: TilePiece[] = [];
  const sortedRegions = [...wall.regions].sort((a, b) => a.priority - b.priority);
  const effectiveStart = getEffectiveStart(wall, state);

  sortedRegions.forEach((region) => {
    const tile = state.tileTypes.find((item) => item.id === region.tileTypeId) ?? state.tileTypes[0];
    const tileWidth = region.orientation === "vertical" ? tile.actualHeight : tile.actualWidth;
    const tileHeight = region.orientation === "vertical" ? tile.actualWidth : tile.actualHeight;
    const moduleWidth = tileWidth + tile.groutX;
    const moduleHeight = tileHeight + tile.groutY;
    const originX = (region.independentOrigin ? region.x : getOriginX(wall)) + wall.xOffset + region.offsetX + effectiveStart;
    const originY = (wall.datumOverride ? wall.yOffset : state.roomDatum) + region.offsetY;
    const startColumn = Math.floor((region.x - originX) / moduleWidth) - 1;
    const endColumn = Math.ceil((region.x + region.width - originX) / moduleWidth) + 1;
    const startRow = Math.floor((region.y - originY) / moduleHeight) - 1;
    const endRow = Math.ceil((region.y + region.height - originY) / moduleHeight) + 1;

    for (let column = startColumn; column <= endColumn; column += 1) {
      for (let row = startRow; row <= endRow; row += 1) {
        const rawX = originX + column * moduleWidth;
        const rawY = originY + row * moduleHeight;
        const x = Math.max(rawX, region.x, 0);
        const y = Math.max(rawY, region.y, 0);
        const right = Math.min(rawX + tileWidth, region.x + region.width, wall.width);
        const bottom = Math.min(rawY + tileHeight, region.y + region.height, wall.height);
        const width = right - x;
        const height = bottom - y;

        if (width <= 0.15 || height <= 0.15) continue;

        const piece: TilePiece = {
          key: `${region.id}-${column}-${row}`,
          x,
          y,
          width,
          height,
          color: region.color,
          regionName: region.name,
          isFull: Math.abs(width - tileWidth) < 0.01 && Math.abs(height - tileHeight) < 0.01,
          isSmall: width < state.smallCutThreshold || height < state.smallCutThreshold,
        };

        if (!overlapsMask(piece, wall.masks)) pieces.push(piece);
      }
    }
  });

  return pieces;
}

export default function Home() {
  const planner = usePlanner();
  const activeWall = planner.walls.find((wall) => wall.id === planner.activeWallId) ?? planner.walls[0];
  const activeTile = planner.tileTypes[0];
  const activeRegion = activeWall.regions[0];
  const activeMask = activeWall.masks[0];
  const pieces = useMemo(() => calculateTiles(activeWall, planner), [activeWall, planner]);
  const cuts = pieces.filter((piece) => !piece.isFull);
  const smallCuts = cuts.filter((piece) => piece.isSmall);
  const [interaction, setInteraction] = useState<"pan" | "mask">("pan");
  const [dragStart, setDragStart] = useState<{ x: number; y: number; offsetX: number; offsetY: number } | null>(null);
  const scale = Math.min(8, 780 / activeWall.width, 570 / activeWall.height);
  const canvasWidth = activeWall.width * scale;
  const canvasHeight = activeWall.height * scale;

  function toWallPoint(event: PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: clamp((event.clientX - rect.left) / scale, 0, activeWall.width),
      y: clamp((event.clientY - rect.top) / scale, 0, activeWall.height),
    };
  }

  function handlePointerDown(event: PointerEvent<SVGSVGElement>) {
    const point = toWallPoint(event);
    if (interaction === "mask") {
      planner.addMask(activeWall.id, point.x, point.y);
      setInteraction("pan");
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    setDragStart({ x: point.x, y: point.y, offsetX: activeWall.xOffset, offsetY: activeWall.yOffset });
  }

  function handlePointerMove(event: PointerEvent<SVGSVGElement>) {
    if (!dragStart) return;
    const point = toWallPoint(event);
    planner.updateWall(activeWall.id, {
      xOffset: roundInches(dragStart.offsetX + point.x - dragStart.x),
      yOffset: activeWall.datumOverride
        ? roundInches(dragStart.offsetY + point.y - dragStart.y)
        : activeWall.yOffset,
    });
    if (!activeWall.datumOverride) {
      planner.updateRoomDatum(roundInches(planner.roomDatum + point.y - dragStart.y));
      setDragStart({ ...dragStart, y: point.y });
    }
  }

  function stopDrag() {
    setDragStart(null);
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

        <ControlGroup title="Shared vertical datum">
          <NumberField label="Room datum" value={planner.roomDatum} onChange={planner.updateRoomDatum} />
          <label className="check-row">
            <input
              type="checkbox"
              checked={activeWall.datumOverride}
              onChange={(event) => planner.updateWall(activeWall.id, { datumOverride: event.target.checked })}
            />
            Override on this wall
          </label>
          <p className={activeWall.datumOverride ? "warning-text" : "muted-text"}>
            {activeWall.datumOverride ? "This wall is no longer aligned to the room datum." : "Horizontal grout lines are aligned across every inherited wall."}
          </p>
        </ControlGroup>

        <ControlGroup title="Tile type">
          <input
            className="text-input"
            value={activeTile.name}
            aria-label="Tile name"
            onChange={(event) => planner.updateTile(activeTile.id, { name: event.target.value })}
          />
          <div className="two-col">
            <NumberField label="Actual W" value={activeTile.actualWidth} step={0.125} onChange={(actualWidth) => planner.updateTile(activeTile.id, { actualWidth })} />
            <NumberField label="Actual H" value={activeTile.actualHeight} step={0.125} onChange={(actualHeight) => planner.updateTile(activeTile.id, { actualHeight })} />
            <NumberField label="Grout V" value={activeTile.groutX} step={0.0625} onChange={(groutX) => planner.updateTile(activeTile.id, { groutX })} />
            <NumberField label="Grout H" value={activeTile.groutY} step={0.0625} onChange={(groutY) => planner.updateTile(activeTile.id, { groutY })} />
          </div>
          <label className="color-row">
            Display color
            <input type="color" value={activeTile.color} onChange={(event) => planner.updateTile(activeTile.id, { color: event.target.value })} />
          </label>
        </ControlGroup>

        <ControlGroup title="Layout origin">
          <select
            className="text-input"
            value={activeWall.originMode}
            onChange={(event) => planner.updateWall(activeWall.id, { originMode: event.target.value as OriginMode })}
          >
            <option value="left">Bottom left corner</option>
            <option value="right">Bottom right corner</option>
            <option value="center">Wall center</option>
            <option value="point">User-selected point</option>
            <option value="niche">Center of niche</option>
            <option value="valve">Center of shower valve</option>
          </select>
          <div className="two-col">
            <NumberField label="Origin X" value={activeWall.originPoint} onChange={(originPoint) => planner.updateWall(activeWall.id, { originPoint })} />
            <NumberField label="X offset" value={activeWall.xOffset} step={0.125} onChange={(xOffset) => planner.updateWall(activeWall.id, { xOffset })} />
            <NumberField label="Y offset" value={activeWall.yOffset} step={0.125} onChange={(yOffset) => planner.updateWall(activeWall.id, { yOffset })} />
            <NumberField label="Small cut" value={planner.smallCutThreshold} step={0.25} onChange={(smallCutThreshold) => usePlanner.setState({ smallCutThreshold })} />
          </div>
        </ControlGroup>
      </section>

      <section className="canvas-panel">
        <div className="canvas-toolbar">
          <div>
            <h2>{activeWall.name}</h2>
            <p>{formatInches(activeWall.width)} wide x {formatInches(activeWall.height)} high</p>
          </div>
          <div className="tool-buttons">
            <button className={interaction === "pan" ? "active" : ""} onClick={() => setInteraction("pan")}>Move grid</button>
            <button className={interaction === "mask" ? "active" : ""} onClick={() => setInteraction("mask")}>Draw mask</button>
          </div>
        </div>

        <div className="wall-stage">
          <svg
            role="img"
            aria-label="Interactive wall tile layout"
            width={canvasWidth}
            height={canvasHeight}
            viewBox={`0 0 ${activeWall.width} ${activeWall.height}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={stopDrag}
            onPointerCancel={stopDrag}
          >
            <defs>
              <pattern id="paper" width="6" height="6" patternUnits="userSpaceOnUse">
                <path d="M 6 0 L 0 0 0 6" fill="none" stroke="#d8dedc" strokeWidth="0.08" />
              </pattern>
            </defs>
            <rect width={activeWall.width} height={activeWall.height} fill="url(#paper)" stroke="#26342f" strokeWidth="0.7" />
            {pieces.map((piece) => (
              <g key={piece.key}>
                <rect
                  x={piece.x}
                  y={piece.y}
                  width={piece.width}
                  height={piece.height}
                  fill={piece.isSmall ? "#f08c7f" : piece.isFull ? piece.color : "#e8c766"}
                  stroke="#24312d"
                  strokeWidth="0.18"
                />
                {!piece.isFull && piece.width > 4 && piece.height > 3 ? (
                  <text x={piece.x + piece.width / 2} y={piece.y + piece.height / 2} textAnchor="middle" dominantBaseline="middle" className="tile-label">
                    {formatInches(piece.width)} x {formatInches(piece.height)}
                  </text>
                ) : null}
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
            <line x1="0" x2={activeWall.width} y1={activeWall.datumOverride ? activeWall.yOffset : planner.roomDatum} y2={activeWall.datumOverride ? activeWall.yOffset : planner.roomDatum} className="datum-line" />
            <line x1={getOriginX(activeWall) + activeWall.xOffset + getEffectiveStart(activeWall, planner)} x2={getOriginX(activeWall) + activeWall.xOffset + getEffectiveStart(activeWall, planner)} y1="0" y2={activeWall.height} className="origin-line" />
            <circle cx={getOriginX(activeWall) + activeWall.xOffset + getEffectiveStart(activeWall, planner)} cy={activeWall.height - 3} r="1.5" fill="#2563eb" />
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
        <ControlGroup title="Active region">
          <input
            className="text-input"
            value={activeRegion.name}
            aria-label="Region name"
            onChange={(event) => planner.updateRegion(activeWall.id, activeRegion.id, { name: event.target.value })}
          />
          <div className="segmented">
            <button className={activeRegion.orientation === "horizontal" ? "active" : ""} onClick={() => planner.updateRegion(activeWall.id, activeRegion.id, { orientation: "horizontal" })}>Horizontal</button>
            <button className={activeRegion.orientation === "vertical" ? "active" : ""} onClick={() => planner.updateRegion(activeWall.id, activeRegion.id, { orientation: "vertical" })}>Vertical</button>
          </div>
          <div className="two-col">
            <NumberField label="Region X" value={activeRegion.x} onChange={(x) => planner.updateRegion(activeWall.id, activeRegion.id, { x })} />
            <NumberField label="Region Y" value={activeRegion.y} onChange={(y) => planner.updateRegion(activeWall.id, activeRegion.id, { y })} />
            <NumberField label="Region W" value={activeRegion.width} onChange={(width) => planner.updateRegion(activeWall.id, activeRegion.id, { width })} />
            <NumberField label="Region H" value={activeRegion.height} onChange={(height) => planner.updateRegion(activeWall.id, activeRegion.id, { height })} />
          </div>
        </ControlGroup>

        <ControlGroup title="Masks">
          {activeMask ? (
            <>
              <p className="muted-text">{activeWall.masks.length} black mask area{activeWall.masks.length === 1 ? "" : "s"} clipped from the grid.</p>
              <div className="two-col">
                <NumberField label="Mask X" value={activeMask.x} onChange={(x) => planner.updateMask(activeWall.id, activeMask.id, { x })} />
                <NumberField label="Mask Y" value={activeMask.y} onChange={(y) => planner.updateMask(activeWall.id, activeMask.id, { y })} />
                <NumberField label="Mask W" value={activeMask.width} onChange={(width) => planner.updateMask(activeWall.id, activeMask.id, { width })} />
                <NumberField label="Mask H" value={activeMask.height} onChange={(height) => planner.updateMask(activeWall.id, activeMask.id, { height })} />
              </div>
            </>
          ) : (
            <p className="muted-text">Use Draw mask, then click the wall to add a masked area.</p>
          )}
        </ControlGroup>

        <ControlGroup title="Adjacent walls">
          <div className="two-col">
            <NumberField label="Tile thick." value={planner.tileThickness} step={0.0625} onChange={(tileThickness) => usePlanner.setState({ tileThickness })} />
            <NumberField label="Thinset" value={planner.thinsetThickness} step={0.0625} onChange={(thinsetThickness) => usePlanner.setState({ thinsetThickness })} />
            <NumberField label="Corner joint" value={planner.cornerJoint} step={0.0625} onChange={(cornerJoint) => usePlanner.setState({ cornerJoint })} />
          </div>
          <p className="muted-text">
            Effective start adjustment: {formatInches(getEffectiveStart(activeWall, planner))}
          </p>
        </ControlGroup>

        <ControlGroup title="Cut report">
          <div className="metric-grid">
            <Metric label="Pieces" value={pieces.length} />
            <Metric label="Cuts" value={cuts.length} />
            <Metric label="Small cuts" value={smallCuts.length} tone={smallCuts.length ? "bad" : "good"} />
            <Metric label="Full tiles" value={pieces.length - cuts.length} tone="good" />
          </div>
          <div className="cut-list">
            {cuts.slice(0, 8).map((piece) => (
              <div key={piece.key}>
                <span>{piece.regionName}</span>
                <strong>{formatInches(piece.width)} x {formatInches(piece.height)}</strong>
              </div>
            ))}
          </div>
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
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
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
