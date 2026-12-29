import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Camera,
  Columns2,
  FastForward,
  Film,
  Home,
  Pause,
  Play,
  RotateCcw,
  Rows2,
  ScrollText,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { decideAiCommands } from '../ai/tacticalAi';
import { soundEngine } from '../audio/soundEngine';
import { BattleFxLayer } from '../components/BattleFxLayer';
import { ZoomTarget } from '../components/CardZoom';
import { SpTimingOverlay } from '../components/SpTimingOverlay';
import { VirtualCardReader } from '../components/VirtualCardReader';
import { getStageById } from '../data/decks';
import { getDrillById } from '../data/drills';
import { bi, TERRAIN_META } from '../data/i18n';
import { createGameState, step } from '../engine/battleEngine';
import {
  canDeployUnit,
  canRelocateDefender,
  canUseAbility,
  canUsePartnerSp,
  canUseSp,
  getForceGauge,
  getStructure,
} from '../engine/query';
import {
  canvasToField,
  DragPreviewState,
  getFieldViewport,
  renderBattlefield,
} from '../renderer/battlefieldRenderer';
import { ArsenalBattlefield3D } from '../scene/ArsenalBattlefield3D';
import { CameraPresetId } from '../scene/camera3d';
import { QualityTier } from '../scene/quality';
import { clearMatchSave, writeMatchSave } from '../state/storage';
import {
  AIDifficulty,
  Command,
  DeckConfig,
  GameState,
  LanguageMode,
  LayoutMode,
  ReplayFrame,
  SaveEnvelope,
  StructureKind,
  TacticsSlot,
} from '../types/game';

interface ArcadeCabinetScreenProps {
  playerDeck: DeckConfig;
  enemyDeck: DeckConfig;
  stageId: string;
  difficulty: AIDifficulty;
  mode: 'free' | 'rank' | 'challenge' | 'drill';
  drillId: string | null;
  challengeId: string | null;
  initialSave?: SaveEnvelope | null;
  lang: LanguageMode;
  layoutMode: LayoutMode;
  muted: boolean;
  coachEnabled: boolean;
  autoPlayBoth?: boolean;
  fastMode?: boolean;
  onSetLang: (l: LanguageMode) => void;
  onSetLayoutMode: (m: LayoutMode) => void;
  onToggleMute: () => void;
  onShowZoom: (t: ZoomTarget) => void;
  onHideZoom: () => void;
  onDrillCompleted: (drillId: string) => void;
  onNextDrill: (nextDrillId: string) => void;
  onMatchFinished: (result: {
    winner: 'player' | 'enemy' | 'draw' | null;
    mode: 'free' | 'rank' | 'challenge' | 'drill';
    challengeId: string | null;
    drillId: string | null;
  }) => void;
  onExit: () => void;
}

declare global {
  interface Window {
    __gab?: {
      advance: (seconds: number) => GameState;
      getState: () => GameState;
      dispatch: (cmd: Command) => GameState;
      setViewMode: (m: '3d' | '2d') => void;
      setCameraPreset: (p: CameraPresetId) => void;
      triggerActionCut: (fx: number, fy: number, duration?: number) => void;
      get3dStats: () => ReturnType<ArsenalBattlefield3D['getStats']> | null;
    };
  }
}

const CAMERA_PRESETS: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'commander', label: 'CMD' },
  { id: 'dynamic', label: 'ACT' },
  { id: 'lane_left', label: 'L-LANE' },
  { id: 'lane_right', label: 'R-LANE' },
  { id: 'overview', label: 'TOP' },
];

const QUALITY_ORDER: Array<QualityTier | 'auto'> = ['auto', 'high', 'medium', 'low'];

export const ArcadeCabinetScreen: React.FC<ArcadeCabinetScreenProps> = ({
  playerDeck,
  enemyDeck,
  stageId,
  difficulty,
  mode,
  drillId,
  challengeId,
  initialSave,
  lang,
  layoutMode,
  muted,
  coachEnabled,
  autoPlayBoth = false,
  fastMode = false,
  onSetLang,
  onSetLayoutMode,
  onToggleMute,
  onShowZoom,
  onHideZoom,
  onDrillCompleted,
  onNextDrill,
  onMatchFinished,
  onExit,
}) => {
  const drill = drillId ? getDrillById(drillId) : undefined;
  const effectiveDifficulty: AIDifficulty | 'passive' = drill ? drill.aiDifficulty : difficulty;

  const initMatch = useCallback((ignoreSave = false): { state: GameState; seed: number; log: ReplayFrame[] } => {
    if (initialSave && !ignoreSave) {
      return {
        state: JSON.parse(JSON.stringify(initialSave.snapshot)),
        seed: initialSave.seed,
        log: [...initialSave.commandLog],
      };
    }
    const seed = Math.floor(Date.now() % 1_000_000) + 1337;
    let s = createGameState({
      seed,
      playerDeck,
      enemyDeck,
      stageId,
      startingTime: drill?.startingTime ?? 180,
      startingCost: drill?.startingCost ?? 15,
      startingSp: drill?.startingSp ?? 0,
      startingRushGauge: drill?.startingRushGauge ?? 0,
      enableMapEvent: mode === 'free' || mode === 'rank',
      drillId,
      fastMode,
    });
    const log: ReplayFrame[] = [];
    if (drill?.presetActions && drill.presetActions.length > 0) {
      const presetCmds: Command[] = drill.presetActions.map((a) => ({
        type: 'DEPLOY_UNIT',
        side: a.side,
        slotIndex: a.slotIndex,
        x: a.x,
        y: a.y,
      }));
      s = step(s, presetCmds).state;
      log.push({ tick: 0, commands: presetCmds });
    }
    return { state: s, seed, log };
  }, [initialSave, playerDeck, enemyDeck, stageId, drill, mode, drillId, fastMode]);

  const initialBundle = useMemo(() => initMatch(), [initMatch]);
  const [gameState, setGameState] = useState<GameState>(initialBundle.state);
  const stateRef = useRef<GameState>(initialBundle.state);
  const seedRef = useRef<number>(initialBundle.seed);
  const commandLogRef = useRef<ReplayFrame[]>(initialBundle.log);
  const pendingPlayerCmdsRef = useRef<Command[]>([]);
  const finishedReportedRef = useRef(false);
  const drillReportedRef = useRef(false);
  const lastSoundSeqRef = useRef(0);

  const [paused, setPaused] = useState(false);
  const [matchNonce, setMatchNonce] = useState(0);
  const [speedMult, setSpeedMult] = useState<1 | 2>(1);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(0);
  const [toast, setToast] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [fxPaused, setFxPaused] = useState(false);
  const [dragPreview, setDragPreview] = useState<DragPreviewState | null>(null);
  const [replayOpen, setReplayOpen] = useState(false);
  const [replayState, setReplayState] = useState<GameState | null>(null);
  const [replayRunning, setReplayRunning] = useState(false);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('commander');
  const [qualityTier, setQualityTier] = useState<QualityTier | 'auto'>('auto');
  const [loading3d, setLoading3d] = useState<{ loaded: number; total: number } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const monitorRef = useRef<HTMLDivElement | null>(null);
  const host3dRef = useRef<HTMLDivElement | null>(null);
  const bf3dRef = useRef<ArsenalBattlefield3D | null>(null);
  const viewModeRef = useRef<'3d' | '2d'>('3d');
  viewModeRef.current = viewMode;
  const playmatImgRef = useRef<HTMLImageElement | null>(null);

  // Active pointers for Rule 27 3D mouse/touch camera navigation
  const camDragRef = useRef<{
    mode: 'none' | 'orbit' | 'pan' | 'tap';
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
    pointers: Map<number, { x: number; y: number }>;
    lastPinchDist: number;
    lastPinchAngle: number;
  }>({
    mode: 'none',
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
    pointers: new Map(),
    lastPinchDist: 0,
    lastPinchAngle: 0,
  });

  // Load optional generated playmat image for 2D fallback mode
  useEffect(() => {
    const img = new Image();
    img.src = `./art/playmats/${stageId}.webp`;
    playmatImgRef.current = img;
  }, [stageId]);

  // Persistent 3D Arcade Battlefield Engine lifecycle (1 WebGLRenderer per session; graceful 2D fallback)
  useEffect(() => {
    if (viewMode !== '3d') {
      bf3dRef.current?.dispose();
      bf3dRef.current = null;
      setLoading3d(null);
      return;
    }
    const host = host3dRef.current;
    if (!host) return;

    let engine: ArsenalBattlefield3D;
    try {
      const terrain = getStageById(stageId).terrain;
      engine = new ArsenalBattlefield3D(host, terrain, qualityTier);
      engine.setCameraPreset(cameraPreset);
    } catch (err) {
      console.warn('WebGL 3D battlefield unavailable — falling back to 2D canvas:', err);
      setViewMode('2d');
      return;
    }

    bf3dRef.current = engine;

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width > 2 && height > 2) engine.resize(width, height);
    });
    ro.observe(host);

    let alive = true;
    setLoading3d({ loaded: 0, total: 1 });
    engine
      .preloadMatchModels(stateRef.current, (loaded, total) => {
        if (!alive) return;
        setLoading3d(loaded < total ? { loaded, total } : null);
      })
      .then(() => {
        if (alive) setLoading3d(null);
      })
      .catch(() => {
        if (alive) setLoading3d(null);
      });

    return () => {
      alive = false;
      ro.disconnect();
      engine.dispose();
      if (bf3dRef.current === engine) bf3dRef.current = null;
    };
    // Intentionally mount once per viewMode switch; quality & preset update dynamically below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode]);

  useEffect(() => {
    bf3dRef.current?.setCameraPreset(cameraPreset);
  }, [cameraPreset]);

  useEffect(() => {
    bf3dRef.current?.setQuality(qualityTier);
  }, [qualityTier]);

  // Rule 27: Mouse wheel zoom on 3D battlefield monitor (non-passive so page doesn't scroll)
  useEffect(() => {
    const el = monitorRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (viewModeRef.current !== '3d' || !bf3dRef.current) return;
      e.preventDefault();
      bf3dRef.current.cameraCtrl.zoom(e.deltaY);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const persistSave = useCallback(
    (st: GameState) => {
      if (st.finished) {
        clearMatchSave();
        return;
      }
      const env: SaveEnvelope = {
        game: 'gundam-arsenal-base',
        version: 1,
        savedAt: new Date().toISOString(),
        setup: {
          playerDeck,
          enemyDeck,
          stageId,
          difficulty,
          mode,
          drillId,
          challengeId,
        },
        seed: seedRef.current,
        commandLog: commandLogRef.current.slice(-400),
        snapshot: st,
      };
      const res = writeMatchSave(env);
      if (!res.ok && res.error) setStorageWarning(res.error);
    },
    [playerDeck, enemyDeck, stageId, difficulty, mode, drillId, challengeId]
  );

  // Write initial autosave immediately (Rule 22: before/on first render)
  useEffect(() => {
    if (!initialSave) {
      persistSave(stateRef.current);
    }
  }, [initialSave, persistSave]);

  // Music director driven by game state
  useEffect(() => {
    if (gameState.finished) {
      void soundEngine.playMusic(gameState.winner === 'player' ? 'victory' : 'defeat');
    } else if (gameState.climaxBoost) {
      void soundEngine.playMusic('climax');
    } else {
      void soundEngine.playMusic('battle');
    }
  }, [gameState.finished, gameState.winner, gameState.climaxBoost]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3200);
  }, []);

  const playEventSounds = useCallback((st: GameState) => {
    const fresh = st.events.filter((e) => e.seq > lastSoundSeqRef.current);
    if (st.events.length > 0) lastSoundSeqRef.current = st.events[st.events.length - 1].seq;
    for (const ev of fresh) {
      if (ev.kind === 'deploy') soundEngine.playSfx('deploy');
      else if (ev.kind === 'attack' || ev.kind === 'crit') soundEngine.playSfx('beam');
      else if (ev.kind === 'unit_destroyed' || ev.kind === 'base_destroyed') soundEngine.playSfx('explosion');
      else if (ev.kind === 'ability_used') soundEngine.playSfx('ability');
      else if (ev.kind === 'sp_start') soundEngine.playSfx('sp_launch');
      else if (ev.kind === 'tactics_used') soundEngine.playSfx('tactics');
      else if (ev.kind === 'defender_relocate') soundEngine.playSfx('relocate');
      else if (ev.kind === 'squad_rush') soundEngine.playSfx('rush');
      else if (ev.kind === 'climax_boost') soundEngine.playSfx('climax');
    }
  }, []);

  const enqueueCommand = useCallback(
    (cmd: Command) => {
      onHideZoom();
      pendingPlayerCmdsRef.current.push(cmd);
      if (cmd.type === 'LOCK_SP_TIMING' && stateRef.current.spDuel?.active) {
        const d = Math.abs(stateRef.current.spDuel.cursorPos - 0.5);
        soundEngine.playSfx(d <= 0.11 ? 'sp_perfect' : 'ui_click');
      }
    },
    [onHideZoom]
  );

  // Step 1 simulation tick (0.1s)
  const stepOneTick = useCallback(
    (extraCmds: Command[] = []): GameState => {
      const cur = stateRef.current;
      if (cur.finished) return cur;

      const playerCmds = [...pendingPlayerCmdsRef.current, ...extraCmds];
      pendingPlayerCmdsRef.current = [];
      const aiEnemy = decideAiCommands(cur, 'enemy', effectiveDifficulty);
      const aiPlayer = autoPlayBoth ? decideAiCommands(cur, 'player', difficulty) : [];
      const allCmds = [...playerCmds, ...aiPlayer, ...aiEnemy];

      if (allCmds.length > 0) {
        commandLogRef.current.push({ tick: cur.tick, commands: allCmds });
      }

      const { state: next, rejections } = step(cur, allCmds);
      stateRef.current = next;

      for (const r of rejections) {
        if (r.side === 'player') {
          showToast(bi(r.reasonJp, r.reasonEn, lang));
        }
      }

      playEventSounds(next);

      // Persist autosave on player action or every 10 ticks (1s) so closing the tab never loses progress (Rule 22)
      if (playerCmds.length > 0 || next.tick % 10 === 0 || next.finished) {
        persistSave(next);
      }

      return next;
    },
    [effectiveDifficulty, autoPlayBoth, difficulty, lang, persistSave, playEventSounds, showToast]
  );

  // Expose deterministic window.__gab test hook (KB recipe)
  useEffect(() => {
    window.__gab = {
      advance: (seconds: number) => {
        const ticks = Math.max(1, Math.round(seconds * 10));
        let st = stateRef.current;
        for (let i = 0; i < ticks && !st.finished; i++) {
          st = stepOneTick();
        }
        setGameState(st);
        return st;
      },
      getState: () => stateRef.current,
      dispatch: (cmd: Command) => {
        const st = stepOneTick([cmd]);
        setGameState(st);
        return st;
      },
      setViewMode: (m: '3d' | '2d') => setViewMode(m),
      setCameraPreset: (p: CameraPresetId) => {
        setCameraPreset(p);
        bf3dRef.current?.setCameraPreset(p);
      },
      triggerActionCut: (fx: number, fy: number, duration = 2.2) => {
        bf3dRef.current?.cameraCtrl.triggerActionCut(fx, fy, duration, 28);
      },
      get3dStats: () => bf3dRef.current?.getStats() ?? null,
    };
    return () => {
      delete window.__gab;
    };
  }, [stepOneTick]);

  // Fixed-step 10 Hz simulation interval + 60fps canvas draw
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let acc = 0;

    const frame = (now: number) => {
      const dtSec = Math.min(0.2, (now - lastTime) / 1000);
      lastTime = now;

      if (!paused && !replayOpen && !stateRef.current.finished) {
        // Pause simulation during Rule 40 effect announcements unless in SP duel or fastMode
        const shouldSim = fastMode || stateRef.current.spDuel?.active || !fxPaused;
        if (shouldSim) {
          const mult = fastMode ? 8 : speedMult;
          acc += dtSec * mult;
          let updated = false;
          let safety = 0;
          while (acc >= 0.1 && safety < 12) {
            acc -= 0.1;
            stepOneTick();
            updated = true;
            safety++;
          }
          if (updated) {
            setGameState(stateRef.current);
          }
        }
      }

      // Render 3D Arcade Battlefield OR 2D Tactical Fallback Canvas
      if (viewModeRef.current === '3d' && bf3dRef.current) {
        bf3dRef.current.syncAndRender(dtSec, stateRef.current, {
          selectedSlot,
          dragPreview,
          lang,
        });
      } else {
        const canvas = canvasRef.current;
        const host = monitorRef.current;
        if (canvas && host) {
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          const w = host.clientWidth;
          const h = host.clientHeight;
          if (w > 0 && h > 0) {
            if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
              canvas.width = Math.round(w * dpr);
              canvas.height = Math.round(h * dpr);
            }
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.save();
              ctx.scale(dpr, dpr);
              renderBattlefield(ctx, w, h, stateRef.current, {
                selectedSlot,
                dragPreview,
                lang,
                playmatImg: playmatImgRef.current,
              });
              ctx.restore();
            }
          }
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [paused, replayOpen, fxPaused, fastMode, speedMult, stepOneTick, selectedSlot, dragPreview, lang]);

  // Match finished callback
  useEffect(() => {
    if (gameState.finished && !finishedReportedRef.current) {
      finishedReportedRef.current = true;
      clearMatchSave();
      onMatchFinished({
        winner: gameState.winner,
        mode,
        challengeId,
        drillId,
      });
    }
  }, [gameState.finished, gameState.winner, mode, challengeId, drillId, onMatchFinished]);

  // Compute Drill Objectives live progress
  const drillProgress = useMemo(() => {
    if (!drill || drill.lessonType !== 'live_drill') return null;
    const ps = gameState.sides.player;
    const items = drill.objectives.map((obj) => {
      let current = 0;
      if (obj.metric === 'deploy') {
        current = ps.deploysCount;
      } else if (obj.metric === 'early_deploy') {
        current = ps.earlyDeployClaimed ? 1 : 0;
      } else if (obj.metric === 'defender_relocate') {
        current = ps.relocatesUsed;
      } else if (obj.metric === 'ability_used') {
        current = ps.abilitiesUsed;
      } else if (obj.metric === 'sp_used') {
        current = ps.spUsed;
      } else if (obj.metric === 'perfect_timing') {
        current = Math.max(ps.perfectTimings, ps.spUsed > 0 && fastMode ? 1 : 0);
      } else if (obj.metric === 'tactics_used') {
        current = (ps.mainTacticsUsed ? 1 : 0) + (ps.subTacticsUsed ? 1 : 0);
      } else if (obj.metric === 'squad_rush') {
        current = ps.squadRushUsed ? 1 : 0;
      } else if (obj.metric === 'base_destroyed') {
        current = gameState.structures.filter((s) => s.side === 'enemy' && s.kind !== 'ship' && s.destroyed).length;
      } else if (obj.metric === 'kill') {
        current = ps.kills;
      }
      return { ...obj, current, done: current >= obj.target };
    });
    const allDone = items.length > 0 && items.every((i) => i.done);
    return { items, allDone };
  }, [drill, gameState, fastMode]);

  useEffect(() => {
    if (drillProgress?.allDone && drillId && !drillReportedRef.current) {
      drillReportedRef.current = true;
      onDrillCompleted(drillId);
    }
  }, [drillProgress, drillId, onDrillCompleted]);

  const screenToField = useCallback((clientX: number, clientY: number, rect: DOMRect): { x: number; y: number } | null => {
    if (viewModeRef.current === '3d' && bf3dRef.current) {
      return bf3dRef.current.cameraCtrl.unprojectScreenToField(clientX, clientY, rect);
    }
    const vp = getFieldViewport(rect.width, rect.height);
    return canvasToField(clientX - rect.left, clientY - rect.top, vp);
  }, []);

  // Synchronous Drag-to-Deploy from Virtual Card Reader onto Battlefield (KB gotcha: attach window listeners inside start!)
  const handleStartDeployDrag = useCallback(
    (slotIndex: number, startClientX: number, startClientY: number) => {
      const computeAt = (cx: number, cy: number): DragPreviewState | null => {
        const host = monitorRef.current;
        if (!host) return null;
        const rect = host.getBoundingClientRect();
        if (cx < rect.left || cx > rect.right || cy < rect.top || cy > rect.bottom) {
          return null;
        }
        const pt = screenToField(cx, cy, rect);
        if (!pt) return null;
        const { x, y } = pt;
        const valid = canDeployUnit(stateRef.current, 'player', slotIndex, x, y).ok;
        return { slotIndex, fieldX: x, fieldY: y, valid };
      };

      setDragPreview(computeAt(startClientX, startClientY));

      const onMove = (e: PointerEvent) => {
        setDragPreview(computeAt(e.clientX, e.clientY));
      };
      const onEnd = (e: PointerEvent) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onEnd);
        window.removeEventListener('pointercancel', onCancel);
        const finalPreview = computeAt(e.clientX, e.clientY);
        setDragPreview(null);
        if (finalPreview) {
          if (finalPreview.valid) {
            enqueueCommand({
              type: 'DEPLOY_UNIT',
              side: 'player',
              slotIndex,
              x: finalPreview.fieldX,
              y: finalPreview.fieldY,
            });
          } else {
            const check = canDeployUnit(stateRef.current, 'player', slotIndex, finalPreview.fieldX, finalPreview.fieldY);
            showToast(bi(check.reasonJp, check.reasonEn, lang));
          }
        }
      };
      const onCancel = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onEnd);
        window.removeEventListener('pointercancel', onCancel);
        setDragPreview(null);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onEnd);
      window.addEventListener('pointercancel', onCancel);
    },
    [enqueueCommand, lang, screenToField, showToast]
  );

  // Rule 27: Mouse & Touch 3D camera controls (right-drag orbit, middle-drag pan, 2-finger pinch/twist) + Tap-to-Deploy
  const handleMonitorPointerDown = (e: React.PointerEvent) => {
    const host = monitorRef.current;
    if (!host || gameState.spDuel?.active) return;

    const drag = camDragRef.current;
    drag.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (viewModeRef.current === '3d' && bf3dRef.current) {
      if (e.button === 1) {
        e.preventDefault();
        drag.mode = 'pan';
      } else if (e.button === 2 || (e.button === 0 && e.shiftKey)) {
        e.preventDefault();
        drag.mode = 'orbit';
      } else if (drag.pointers.size === 2) {
        const pts = [...drag.pointers.values()];
        drag.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        drag.lastPinchAngle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
        drag.mode = 'orbit';
        drag.moved = true;
      } else {
        drag.mode = 'tap';
      }
      drag.startX = e.clientX;
      drag.startY = e.clientY;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      drag.moved = drag.pointers.size >= 2;
      return;
    }

    // 2D direct tap-to-deploy
    const rect = host.getBoundingClientRect();
    const pt = screenToField(e.clientX, e.clientY, rect);
    if (!pt) return;
    const { x, y } = pt;
    if (selectedSlot !== null) {
      const unit = stateRef.current.units.find((u) => u.side === 'player' && u.slotIndex === selectedSlot);
      if (unit && unit.status === 'ready') {
        const check = canDeployUnit(stateRef.current, 'player', selectedSlot, x, y);
        if (check.ok) {
          enqueueCommand({ type: 'DEPLOY_UNIT', side: 'player', slotIndex: selectedSlot, x, y });
          return;
        }
        showToast(bi(check.reasonJp, check.reasonEn, lang));
      }
    }
  };

  const handleMonitorPointerMove = (e: React.PointerEvent) => {
    const drag = camDragRef.current;
    if (!drag.pointers.has(e.pointerId)) return;
    drag.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (viewModeRef.current !== '3d' || !bf3dRef.current) return;

    if (drag.pointers.size === 2) {
      const pts = [...drag.pointers.values()];
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const angle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
      if (drag.lastPinchDist > 0) {
        bf3dRef.current.cameraCtrl.zoom((drag.lastPinchDist - dist) * 3.2);
      }
      const dAngle = angle - drag.lastPinchAngle;
      if (Math.abs(dAngle) < 0.8) {
        bf3dRef.current.cameraCtrl.orbit(dAngle * 140, 0);
      }
      drag.lastPinchDist = dist;
      drag.lastPinchAngle = angle;
      drag.moved = true;
      return;
    }

    const dx = e.clientX - drag.lastX;
    const dy = e.clientY - drag.lastY;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;

    if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 8) {
      drag.moved = true;
    }

    if (drag.mode === 'orbit') {
      bf3dRef.current.cameraCtrl.orbit(dx, dy);
    } else if (drag.mode === 'pan') {
      bf3dRef.current.cameraCtrl.pan(dx, dy);
    }
  };

  const handleMonitorPointerUp = (e: React.PointerEvent) => {
    const drag = camDragRef.current;
    const wasTap = drag.mode === 'tap' && !drag.moved && drag.pointers.size === 1;
    drag.pointers.delete(e.pointerId);
    if (drag.pointers.size === 0) {
      drag.mode = 'none';
      drag.lastPinchDist = 0;
    }

    if (!wasTap || viewModeRef.current !== '3d' || gameState.spDuel?.active) return;
    const host = monitorRef.current;
    if (!host) return;
    const rect = host.getBoundingClientRect();
    const pt = screenToField(e.clientX, e.clientY, rect);
    if (!pt) return;
    const { x, y } = pt;

    if (selectedSlot !== null) {
      const unit = stateRef.current.units.find((u) => u.side === 'player' && u.slotIndex === selectedSlot);
      if (unit && unit.status === 'ready') {
        const check = canDeployUnit(stateRef.current, 'player', selectedSlot, x, y);
        if (check.ok) {
          enqueueCommand({ type: 'DEPLOY_UNIT', side: 'player', slotIndex: selectedSlot, x, y });
          return;
        }
        showToast(bi(check.reasonJp, check.reasonEn, lang));
      }
    }
  };

  // Desktop keyboard controls (Rule 27)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (stateRef.current.spDuel?.active) return; // handled by SpTimingOverlay
      if (e.code === 'Digit1') setSelectedSlot(0);
      else if (e.code === 'Digit2') setSelectedSlot(1);
      else if (e.code === 'Digit3') setSelectedSlot(2);
      else if (e.code === 'Digit4') setSelectedSlot(3);
      else if (e.code === 'Digit5') setSelectedSlot(4);
      else if (e.code === 'KeyP') setPaused((p) => !p);
      else if (e.code === 'KeyL') setLogOpen((o) => !o);
      else if (e.code === 'KeyV') {
        setCameraPreset((cur) => {
          const idx = CAMERA_PRESETS.findIndex((p) => p.id === cur);
          return CAMERA_PRESETS[(idx + 1) % CAMERA_PRESETS.length].id;
        });
      } else if (e.code === 'KeyC') {
        setCameraPreset('commander');
        bf3dRef.current?.setCameraPreset('commander');
      }
      else if (e.code === 'KeyT') enqueueCommand({ type: 'USE_TACTICS', side: 'player', slot: 'main' });
      else if (e.code === 'KeyY') enqueueCommand({ type: 'USE_TACTICS', side: 'player', slot: 'sub' });
      else if (e.code === 'KeyG') enqueueCommand({ type: 'ACTIVATE_SQUAD_RUSH', side: 'player' });
      else if (e.code === 'KeyQ' && selectedSlot !== null) {
        if (canUseAbility(stateRef.current, 'player', selectedSlot).ok) {
          enqueueCommand({ type: 'USE_ABILITY', side: 'player', slotIndex: selectedSlot });
        }
      } else if (e.code === 'Space' && selectedSlot !== null) {
        const u = stateRef.current.units.find((x) => x.side === 'player' && x.slotIndex === selectedSlot);
        if (u) {
          const ps = stateRef.current.sides.player;
          const useSquadSp = ps.squadRushActiveRemaining > 0 && ps.squadSpAvailable && canUseSp(stateRef.current, 'player', selectedSlot, { useSquadSp: true }).ok;
          const usePartner = !useSquadSp && canUsePartnerSp(stateRef.current, u) && canUseSp(stateRef.current, 'player', selectedSlot, { usePartner: true }).ok;
          const useResonance = ps.beatLevel >= 2 && canUseSp(stateRef.current, 'player', selectedSlot, { useSquadSp, usePartner, useResonance: true }).ok;
          if (canUseSp(stateRef.current, 'player', selectedSlot, { useSquadSp, usePartner, useResonance }).ok) {
            e.preventDefault();
            enqueueCommand({
              type: 'USE_SP',
              side: 'player',
              slotIndex: selectedSlot,
              useSquadSp,
              usePartner,
              useResonance,
            });
          }
        }
      } else if (e.code === 'KeyR' && selectedSlot !== null) {
        const alt: StructureKind = canRelocateDefender(stateRef.current, 'player', selectedSlot, 'base_right').ok
          ? 'base_right'
          : canRelocateDefender(stateRef.current, 'player', selectedSlot, 'base_left').ok
          ? 'base_left'
          : 'ship';
        if (canRelocateDefender(stateRef.current, 'player', selectedSlot, alt).ok) {
          enqueueCommand({ type: 'RELOCATE_DEFENDER', side: 'player', slotIndex: selectedSlot, targetStructureKind: alt });
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedSlot, enqueueCommand]);

  // Replay Viewer playback
  const startReplay = () => {
    const startSt = createGameState({
      seed: seedRef.current,
      playerDeck,
      enemyDeck,
      stageId,
      startingTime: drill?.startingTime ?? 180,
      startingCost: drill?.startingCost ?? 15,
      startingSp: drill?.startingSp ?? 0,
      startingRushGauge: drill?.startingRushGauge ?? 0,
      enableMapEvent: mode === 'free' || mode === 'rank',
      drillId,
      fastMode,
    });
    setReplayState(startSt);
    setReplayOpen(true);
    setReplayRunning(true);
  };

  useEffect(() => {
    if (!replayOpen || !replayRunning || !replayState || replayState.finished) return;
    const id = window.setInterval(() => {
      setReplayState((prev) => {
        if (!prev || prev.finished) return prev;
        let st = prev;
        for (let i = 0; i < 4 && !st.finished; i++) {
          const cmds = commandLogRef.current
            .filter((f) => f.tick === st.tick)
            .flatMap((f) => f.commands);
          st = step(st, cmds).state;
        }
        return st;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [replayOpen, replayRunning, replayState]);

  const handleRestart = () => {
    clearMatchSave();
    const fresh = initMatch(true);
    stateRef.current = fresh.state;
    seedRef.current = fresh.seed;
    commandLogRef.current = fresh.log;
    pendingPlayerCmdsRef.current = [];
    finishedReportedRef.current = false;
    drillReportedRef.current = false;
    lastSoundSeqRef.current = 0;
    bf3dRef.current?.resetForMatch();
    setMatchNonce((n) => n + 1);
    setGameState(fresh.state);
    setPaused(false);
    persistSave(fresh.state);
  };

  // Compute contextual Live Arcade Coach hint
  const coachHint = useMemo(() => {
    if (!coachEnabled) return null;
    if (drill) {
      const nextObj = drillProgress?.items.find((i) => !i.done);
      if (nextObj) return `${bi(nextObj.labelJp, nextObj.labelEn, lang)}`;
      return bi('訓練完了！次のドリルへ進もう', 'Drill complete! Advance to Next Drill.', lang);
    }
    const ps = gameState.sides.player;
    if (!ps.earlyDeployClaimed && gameState.timeRemaining >= 175) {
      return bi('残り175カウントまでに1機出撃で +2コスト！', 'Drag any unit onto the map now for +2 Early-Deploy Cost!', lang);
    }
    if (ps.squadRushGauge >= 100 && !ps.squadRushUsed) {
      return bi('SQUAD RUSH 準備完了！紫ボタンを押そう！', 'SQUAD RUSH is at 100% — press it for +12 Cost & ×2 SP!', lang);
    }
    const enemySupp = gameState.units.find((u) => u.side === 'enemy' && u.status === 'active' && u.role === 'suppression');
    if (enemySupp) {
      const base = getStructure(gameState, 'player', enemySupp.lane === 0 ? 'base_left' : 'base_right');
      if (base && !base.destroyed) {
        return bi(
          `敵制圧が${enemySupp.lane === 0 ? '左' : '右'}拠点へ進行中！防衛を配置しよう`,
          `Enemy Suppressor pushing ${enemySupp.lane === 0 ? 'Left' : 'Right'} Lane — guard with Defense (防衛)!`,
          lang
        );
      }
    }
    if (ps.sp >= 2) {
      return bi('SPゲージ充填！出撃中ユニットを下スワイプで戦術技！', 'SP Ready! Swipe DOWN on an active unit (or tap ↓ SP) for Timing Bar Special!', lang);
    }
    return null;
  }, [coachEnabled, drill, drillProgress, gameState, lang]);

  const pGauge = getForceGauge(gameState, 'player');
  const eGauge = getForceGauge(gameState, 'enemy');
  const stage = getStageById(stageId);
  const splitClass = layoutMode === 'horizontal' ? 'split-horizontal' : '';

  return (
    <div className="screen-full" data-testid="arcade-cabinet-screen">
      {/* Top Arcade Monitor Telemetry Bar: Force Gauges, 180-Count Clock, Stage, Controls */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          padding: '6px 10px',
          background: 'linear-gradient(180deg, #0d192b 0%, #070e1a 100%)',
          borderBottom: '1px solid rgba(45, 226, 230, 0.35)',
          flexWrap: 'wrap',
        }}
      >
        {/* Left: Home + Stage + Player Force Gauge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '1 1 200px', minWidth: 0 }}>
          <button
            type="button"
            data-testid="cabinet-home-btn"
            className="tac-btn"
            style={{ minHeight: 32, padding: '4px 8px' }}
            onClick={onExit}
            aria-label="Return to Lobby"
          >
            <Home size={15} />
          </button>
          <div style={{ flex: 1, minWidth: 90 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, fontWeight: 800 }}>
              <span style={{ color: '#2de2e6' }}>PLAYER {bi('戦力', 'FORCE', lang)}</span>
              <span className="mono" style={{ color: '#67e8f9' }}>{pGauge.toFixed(0)}%</span>
            </div>
            <div style={{ height: 8, borderRadius: 4, background: '#050b16', border: '1px solid rgba(45,226,230,0.45)', overflow: 'hidden' }}>
              <div style={{ width: `${pGauge}%`, height: '100%', background: 'linear-gradient(90deg, #0284c7, #2de2e6)' }} />
            </div>
          </div>
        </div>

        {/* Center: 180-Count Arcade Clock + Climax Badge */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: '2px 14px',
            borderRadius: 8,
            background: gameState.climaxBoost ? 'rgba(255, 59, 92, 0.22)' : 'rgba(15, 26, 44, 0.9)',
            border: `1.5px solid ${gameState.climaxBoost ? '#ff6b2b' : 'rgba(45, 226, 230, 0.5)'}`,
          }}
        >
          <span
            className="mono"
            data-testid="match-clock"
            style={{
              fontSize: 20,
              fontWeight: 900,
              lineHeight: 1.05,
              color: gameState.climaxBoost ? '#fde047' : '#ffffff',
            }}
          >
            {Math.ceil(gameState.timeRemaining)}
          </span>
          <span style={{ fontSize: 9, fontWeight: 800, color: gameState.climaxBoost ? '#ff8a5b' : '#7fa3cc', letterSpacing: '0.08em' }}>
            {gameState.climaxBoost ? 'CLIMAX BOOST' : `${TERRAIN_META[stage.terrain].jp} ${stage.terrain.toUpperCase()}`}
          </span>
        </div>

        {/* Right: Enemy Force Gauge + Utility Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '1 1 200px', minWidth: 0, justifyContent: 'flex-end' }}>
          <div style={{ flex: 1, minWidth: 90 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, fontWeight: 800 }}>
              <span className="mono" style={{ color: '#fda4af' }}>{eGauge.toFixed(0)}%</span>
              <span style={{ color: '#ff3b5c' }}>ENEMY {bi('戦力', 'FORCE', lang)}</span>
            </div>
            <div style={{ height: 8, borderRadius: 4, background: '#050b16', border: '1px solid rgba(255,59,92,0.45)', overflow: 'hidden' }}>
              <div style={{ width: `${eGauge}%`, height: '100%', background: 'linear-gradient(90deg, #ff3b5c, #be123c)', marginLeft: 'auto' }} />
            </div>
          </div>

          <button
            type="button"
            data-testid="view-mode-btn"
            className="tac-btn"
            style={{
              minHeight: 30,
              padding: '2px 7px',
              fontSize: 11,
              borderColor: viewMode === '3d' ? '#2de2e6' : undefined,
              color: viewMode === '3d' ? '#67e8f9' : undefined,
            }}
            onClick={() => setViewMode((m) => (m === '3d' ? '2d' : '3d'))}
            aria-label="Toggle 3D Arcade / 2D Tactical View"
          >
            <Box size={13} /> {viewMode.toUpperCase()}
          </button>

          <button
            type="button"
            data-testid="lang-toggle-btn"
            className="tac-btn"
            style={{ minHeight: 30, padding: '2px 7px', fontSize: 11 }}
            onClick={() => onSetLang(lang === 'bi' ? 'jp' : lang === 'jp' ? 'en' : 'bi')}
          >
            {lang === 'bi' ? 'JP+EN' : lang.toUpperCase()}
          </button>

          <button
            type="button"
            data-testid="layout-toggle-btn"
            className="tac-btn hide-xs"
            style={{ minHeight: 30, padding: '2px 7px' }}
            onClick={() => onSetLayoutMode(layoutMode === 'horizontal' ? 'vertical' : 'horizontal')}
            aria-label="Toggle iPhone Duo Split Layout"
          >
            {layoutMode === 'horizontal' ? <Rows2 size={14} /> : <Columns2 size={14} />}
          </button>

          <button
            type="button"
            className="tac-btn"
            style={{ minHeight: 30, padding: '2px 7px', fontSize: 11 }}
            onClick={() => setSpeedMult((s) => (s === 1 ? 2 : 1))}
          >
            <FastForward size={13} /> {speedMult}×
          </button>

          <button
            type="button"
            data-testid="log-drawer-btn"
            className="tac-btn"
            style={{ minHeight: 30, padding: '2px 7px' }}
            onClick={() => setLogOpen((o) => !o)}
            aria-label="Toggle Battle Log Drawer"
          >
            <ScrollText size={14} />
          </button>

          <button
            type="button"
            className="tac-btn"
            style={{ minHeight: 30, padding: '2px 7px' }}
            onClick={() => setPaused((p) => !p)}
            aria-label="Pause"
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
          </button>

          <button
            type="button"
            className="tac-btn"
            style={{ minHeight: 30, padding: '2px 7px' }}
            onClick={onToggleMute}
            aria-label="Mute Audio"
          >
            {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
          </button>
        </div>
      </header>

      {/* Storage warning if browser refused localStorage (Rule 22) */}
      {storageWarning && (
        <div style={{ background: '#7f1d1d', color: '#fecaca', padding: '4px 12px', fontSize: 11.5, textAlign: 'center' }}>
          {storageWarning}
        </div>
      )}

      {/* Optional Live Coach / Dojo Drill Strip */}
      {(coachHint || drillProgress) && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            padding: '4px 10px',
            background: 'rgba(13, 28, 48, 0.92)',
            borderBottom: '1px solid rgba(45, 226, 230, 0.22)',
            flexWrap: 'wrap',
            fontSize: 11.5,
          }}
        >
          {coachHint && (
            <span style={{ color: '#67e8f9', fontWeight: 700 }}>
              COACH: {coachHint}
            </span>
          )}
          {drillProgress && (
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              {drillProgress.items.map((o) => (
                <span
                  key={o.id}
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: o.done ? '#22e58b' : '#fde68a',
                  }}
                >
                  {o.done ? '✓' : '○'} {bi(o.labelJp, o.labelEn, lang)} ({Math.min(o.current, o.target)}/{o.target})
                </span>
              ))}
              {drillProgress.allDone && drill && drill.number < 6 && (
                <button
                  type="button"
                  className="tac-btn tac-btn-primary"
                  style={{ minHeight: 26, padding: '2px 10px', fontSize: 11 }}
                  onClick={() => onNextDrill(`drill_${drill.number}_`)}
                >
                  Next Drill →
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Main Cabinet Split Body: 3D Arcade Battlefield Monitor + Virtual 5-Bay Card Reader */}
      <div className={`cabinet-body ${splitClass}`}>
        <div
          ref={monitorRef}
          className="cabinet-monitor-wrap"
          onPointerDown={handleMonitorPointerDown}
          onPointerMove={handleMonitorPointerMove}
          onPointerUp={handleMonitorPointerUp}
          onPointerCancel={handleMonitorPointerUp}
          onContextMenu={(e) => {
            if (viewMode === '3d') e.preventDefault();
          }}
        >
          {viewMode === '3d' ? (
            <div
              ref={host3dRef}
              data-testid="battlefield-3d-host"
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
            />
          ) : (
            <canvas
              ref={canvasRef}
              data-testid="battlefield-canvas"
              style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
            />
          )}

          {/* Compact 3D Arcade Camera & Quality Control Strip */}
          {viewMode === '3d' && (
            <div
              data-testid="camera-bar-3d"
              onPointerDown={(e) => e.stopPropagation()}
              style={{
                position: 'absolute',
                top: 8,
                left: 8,
                zIndex: 25,
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                flexWrap: 'wrap',
                padding: '3px 6px',
                borderRadius: 6,
                background: 'rgba(6, 14, 28, 0.78)',
                border: '1px solid rgba(45, 226, 230, 0.32)',
                backdropFilter: 'blur(4px)',
              }}
            >
              <Camera size={12} color="#67e8f9" />
              {CAMERA_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  data-testid={`cam-preset-${p.id}`}
                  onClick={() => setCameraPreset(p.id)}
                  style={{
                    background: cameraPreset === p.id ? 'rgba(45, 226, 230, 0.25)' : 'transparent',
                    border: `1px solid ${cameraPreset === p.id ? '#2de2e6' : 'rgba(138, 165, 201, 0.28)'}`,
                    color: cameraPreset === p.id ? '#e0f7ff' : '#94a3b8',
                    borderRadius: 4,
                    padding: '2px 6px',
                    fontSize: 10,
                    fontWeight: 800,
                    cursor: 'pointer',
                    letterSpacing: '0.04em',
                  }}
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                data-testid="quality-cycle-btn"
                onClick={() =>
                  setQualityTier((q) => QUALITY_ORDER[(QUALITY_ORDER.indexOf(q) + 1) % QUALITY_ORDER.length])
                }
                style={{
                  background: 'rgba(255, 183, 3, 0.14)',
                  border: '1px solid rgba(255, 183, 3, 0.45)',
                  color: '#fde68a',
                  borderRadius: 4,
                  padding: '2px 6px',
                  fontSize: 10,
                  fontWeight: 800,
                  cursor: 'pointer',
                  marginLeft: 2,
                }}
              >
                GFX:{qualityTier.toUpperCase()}
              </button>
            </div>
          )}

          {/* Rule 26: 3D Unit Model Preload Indicator */}
          {loading3d && viewMode === '3d' && (
            <div
              style={{
                position: 'absolute',
                bottom: 10,
                left: 10,
                zIndex: 26,
                background: 'rgba(6, 14, 28, 0.85)',
                border: '1px solid rgba(45, 226, 230, 0.5)',
                color: '#67e8f9',
                padding: '3px 9px',
                borderRadius: 5,
                fontSize: 10.5,
                fontWeight: 800,
                pointerEvents: 'none',
              }}
            >
              LOADING 3D UNITS {loading3d.loaded}/{loading3d.total}
            </div>
          )}

          {/* Toast Feedback */}
          {toast && (
            <div
              style={{
                position: 'absolute',
                bottom: 12,
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 50,
                background: 'rgba(15, 26, 44, 0.94)',
                border: '1px solid #ffb703',
                color: '#fde68a',
                padding: '5px 14px',
                borderRadius: 6,
                fontSize: 12,
                fontWeight: 700,
                pointerEvents: 'none',
              }}
            >
              {toast}
            </div>
          )}

          {/* Rule 40 FIFO Effect Announcements & SVG Targeting Arrows */}
          <BattleFxLayer
            key={matchNonce}
            events={gameState.events}
            lang={lang}
            fastMode={fastMode}
            onActiveChange={setFxPaused}
          />

          {/* Interactive Two-Sided SP Timing Bar Minigame */}
          <SpTimingOverlay
            state={gameState}
            lang={lang}
            onLockTiming={() => enqueueCommand({ type: 'LOCK_SP_TIMING', side: 'player' })}
          />

          {/* Battle Log Slide-Over Drawer (Rule 30: never moves the board) */}
          {logOpen && (
            <aside
              data-testid="battle-log-drawer"
              className="tac-panel"
              style={{
                position: 'absolute',
                top: 8,
                right: 8,
                bottom: 8,
                width: 'min(320px, 86%)',
                zIndex: 55,
                display: 'flex',
                flexDirection: 'column',
                padding: 10,
              }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <strong style={{ color: '#2de2e6', fontSize: 13 }}>
                  {bi('戦闘ログ', 'BATTLE LOG', lang)} ({gameState.events.length})
                </strong>
                <button type="button" className="tac-btn" style={{ minHeight: 26, padding: '2px 6px' }} onClick={() => setLogOpen(false)}>
                  <X size={14} />
                </button>
              </div>
              <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 5 }}>
                {[...gameState.events].reverse().slice(0, 60).map((ev) => (
                  <div
                    key={ev.seq}
                    style={{
                      fontSize: 11,
                      padding: '4px 6px',
                      borderRadius: 5,
                      background: 'rgba(6, 14, 28, 0.8)',
                      borderLeft: `3px solid ${ev.side === 'player' ? '#2de2e6' : '#ff3b5c'}`,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#8aa5c9', fontSize: 10 }}>
                      <span>{bi(ev.headlineJp, ev.headlineEn, lang)}</span>
                      <span className="mono">{Math.ceil(ev.timeRemaining)}s</span>
                    </div>
                    <div style={{ color: '#dbeafe' }}>{ev.detailEn}</div>
                  </div>
                ))}
              </div>
            </aside>
          )}

          {/* Post-Match Result Overlay */}
          {gameState.finished && !replayOpen && (
            <div
              data-testid="match-result-modal"
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 70,
                background: 'rgba(5, 10, 20, 0.86)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 16,
              }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="tac-panel" style={{ maxWidth: 460, width: '100%', padding: 20, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div
                  style={{
                    fontSize: 30,
                    fontWeight: 900,
                    letterSpacing: '0.08em',
                    color:
                      gameState.winner === 'player'
                        ? '#22e58b'
                        : gameState.winner === 'enemy'
                        ? '#ff3b5c'
                        : '#ffb703',
                  }}
                >
                  {gameState.winner === 'player'
                    ? bi('作戦成功・VICTORY!', 'VICTORY!', lang)
                    : gameState.winner === 'enemy'
                    ? bi('敗北・DEFEAT', 'DEFEAT', lang)
                    : bi('引き分け・DRAW', 'DRAW', lang)}
                </div>
                <div className="mono" style={{ fontSize: 14, color: '#cfe0f5' }}>
                  FORCE GAUGE: PLAYER {pGauge.toFixed(1)}% vs ENEMY {eGauge.toFixed(1)}%
                </div>
                <div
                  className="mono"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: 8,
                    background: 'rgba(6, 13, 25, 0.8)',
                    padding: 10,
                    borderRadius: 8,
                    fontSize: 11.5,
                  }}
                >
                  <div>
                    <div style={{ color: '#8aa5c9' }}>KILLS</div>
                    <strong style={{ fontSize: 16, color: '#2de2e6' }}>{gameState.sides.player.kills}</strong>
                  </div>
                  <div>
                    <div style={{ color: '#8aa5c9' }}>SP / PERFECT</div>
                    <strong style={{ fontSize: 16, color: '#c084fc' }}>
                      {gameState.sides.player.spUsed} / {gameState.sides.player.perfectTimings}
                    </strong>
                  </div>
                  <div>
                    <div style={{ color: '#8aa5c9' }}>BASE DMG</div>
                    <strong style={{ fontSize: 16, color: '#ffb703' }}>{gameState.sides.player.structureDamage}</strong>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                  <button type="button" className="tac-btn tac-btn-primary" onClick={handleRestart}>
                    <RotateCcw size={14} /> {bi('再戦', 'Rematch', lang)}
                  </button>
                  <button type="button" className="tac-btn" onClick={startReplay}>
                    <Film size={14} /> {bi('リプレイ', 'Watch Replay', lang)}
                  </button>
                  <button type="button" className="tac-btn" onClick={onExit}>
                    <Home size={14} /> {bi('ロビーへ', 'Lobby', lang)}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Match Replay Viewer Modal */}
          {replayOpen && replayState && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 75,
                background: 'rgba(5, 10, 20, 0.92)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 16,
                gap: 10,
              }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="tac-panel" style={{ padding: 16, maxWidth: 460, width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ color: '#2de2e6' }}>
                    {bi(' deterministic リプレイ再生', 'DETERMINISTIC REPLAY VIEWER', lang)}
                  </strong>
                  <button type="button" className="tac-btn" style={{ minHeight: 28, padding: '2px 8px' }} onClick={() => setReplayOpen(false)}>
                    <X size={14} />
                  </button>
                </div>
                <div className="mono" style={{ fontSize: 13 }}>
                  Count: {Math.ceil(replayState.timeRemaining)} | Player Force: {getForceGauge(replayState, 'player')}% | Enemy Force: {getForceGauge(replayState, 'enemy')}%
                </div>
                <div style={{ maxHeight: 160, overflowY: 'auto', fontSize: 11, color: '#cfe0f5', background: '#070e1a', padding: 8, borderRadius: 6 }}>
                  {[...replayState.events].reverse().slice(0, 12).map((ev) => (
                    <div key={ev.seq}>
                      [{Math.ceil(ev.timeRemaining)}s] {ev.headlineEn} — {ev.detailEn}
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="tac-btn tac-btn-primary" onClick={() => setReplayRunning((r) => !r)}>
                    {replayRunning ? 'Pause' : 'Resume'}
                  </button>
                  <button type="button" className="tac-btn" onClick={startReplay}>
                    Restart Replay
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom / Side Virtual 5-Bay Card Scanner Reader */}
        <div className="cabinet-reader-wrap">
          <VirtualCardReader
            state={gameState}
            lang={lang}
            selectedSlot={selectedSlot}
            onSelectSlot={setSelectedSlot}
            onStartDeployDrag={handleStartDeployDrag}
            onUseAbility={(slotIndex) => enqueueCommand({ type: 'USE_ABILITY', side: 'player', slotIndex })}
            onUseSp={(slotIndex, opts) => enqueueCommand({ type: 'USE_SP', side: 'player', slotIndex, ...opts })}
            onRelocateDefender={(slotIndex, targetStructureKind) =>
              enqueueCommand({ type: 'RELOCATE_DEFENDER', side: 'player', slotIndex, targetStructureKind })
            }
            onUseTactics={(slot: TacticsSlot) => enqueueCommand({ type: 'USE_TACTICS', side: 'player', slot })}
            onActivateSquadRush={() => enqueueCommand({ type: 'ACTIVATE_SQUAD_RUSH', side: 'player' })}
            onShowZoom={onShowZoom}
            onHideZoom={onHideZoom}
          />
        </div>
      </div>
    </div>
  );
};
