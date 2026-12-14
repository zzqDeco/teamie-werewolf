import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CrownTrophyIcon, MoonStarIcon, SparkleStarIcon, SunCrestIcon } from "../icons";
import {
  ENAMEL_PALETTE,
  ROLE_SHORT_LABELS,
  RoundtableArena,
  formatClock,
  getInitials,
} from "../RoundtableArena";
import type { RoundtableArenaProps } from "../RoundtableArena";
import type { SeatView } from "../types";
import { RoundtableEngine } from "./RoundtableEngine";
import type {
  RenderQuality,
  RoundtableSceneState,
  RoundtableSeatVisual,
  SceneLayoutMode,
} from "./RoundtableEngine";
import { isWebGLAvailable } from "./webglDetect";

export interface Roundtable3DProps extends RoundtableArenaProps {
  quality: RenderQuality;
  layoutMode: SceneLayoutMode;
  onWebGLFallback?: () => void;
}

export function Roundtable3D(props: Roundtable3DProps) {
  const {
    phase,
    targetPlayers,
    seats,
    mySeat,
    hideRole,
    seerChecks,
    currentSpeakerSeat,
    targetingMode,
    isDangerAim,
    effectiveTargetSeat,
    canSelectSeat,
    onSelectSeat,
    remainingSec,
    countdownPct,
    winner,
    quality,
    layoutMode,
    onWebGLFallback,
  } = props;

  const [focusedSeat, setFocusedSeat] = useState<number | null>(null);
  const [hoveredSeat, setHoveredSeat] = useState<number | null>(null);
  const [webglFailed, setWebglFailed] = useState<boolean>(() => !isWebGLAvailable());

  const hostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RoundtableEngine | null>(null);
  const badgeRefs = useRef<Map<number, HTMLElement>>(new Map());
  const coreRef = useRef<HTMLDivElement | null>(null);

  const totalSlots = Math.max(targetPlayers || 6, seats.length, 6);
  const showTimer = remainingSec !== null && phase !== "LOBBY" && phase !== "GAME_OVER";
  const isUrgent = showTimer && remainingSec <= 15;

  const inspectedSeat: SeatView | undefined = useMemo(() => {
    if (effectiveTargetSeat !== null) {
      const s = seats.find((item) => item.seat === effectiveTargetSeat);
      if (s) return s;
    }
    if (targetingMode === "none" && focusedSeat !== null) {
      const s = seats.find((item) => item.seat === focusedSeat);
      if (s) return s;
    }
    if (phase === "DAY_SPEECH" && currentSpeakerSeat) {
      const s = seats.find((item) => item.seat === currentSpeakerSeat);
      if (s) return s;
    }
    if (mySeat !== undefined) {
      const s = seats.find((item) => item.seat === mySeat);
      if (s) return s;
    }
    return seats[0];
  }, [effectiveTargetSeat, seats, targetingMode, focusedSeat, phase, currentSpeakerSeat, mySeat]);

  const handleSeatInteraction = useCallback(
    (seatNum: number) => {
      const found = seats.find((s) => s.seat === seatNum);
      if (!found) return;
      if (canSelectSeat(found)) {
        onSelectSeat(seatNum);
      } else if (targetingMode === "none") {
        setFocusedSeat((prev) => (prev === seatNum ? null : seatNum));
      }
    },
    [seats, canSelectSeat, onSelectSeat, targetingMode],
  );

  const handleSeatRef = useRef(handleSeatInteraction);
  handleSeatRef.current = handleSeatInteraction;

  const seatVisuals: RoundtableSeatVisual[] = useMemo(
    () =>
      Array.from({ length: totalSlots }, (_, idx) => {
        const seatNum = idx + 1;
        const found = seats.find((s) => s.seat === seatNum) ?? null;
        const selectable = found ? canSelectSeat(found) : false;
        const inspectableOnly = Boolean(found) && targetingMode === "none";
        const interactive = selectable || inspectableOnly;
        const isAimed = Boolean(found && selectable && effectiveTargetSeat === found.seat);
        const isInspected = Boolean(
          found && inspectableOnly && inspectedSeat?.seat === found.seat,
        );
        const showPortrait = Boolean(
          found?.knownRole && (!hideRole || phase === "GAME_OVER"),
        );

        return {
          seatNum,
          seat: found,
          initials: found ? getInitials(found.displayName) : "✦",
          enamelHex: ENAMEL_PALETTE[(seatNum - 1) % ENAMEL_PALETTE.length],
          showPortrait,
          knownRole: found?.knownRole,
          interactive,
          isAimed,
          isDangerAim,
          isInspected,
          isSpeaking: Boolean(found?.isSpeaking),
          isMe: Boolean(found?.isMe),
        };
      }),
    [
      totalSlots,
      seats,
      canSelectSeat,
      targetingMode,
      effectiveTargetSeat,
      inspectedSeat,
      hideRole,
      phase,
      isDangerAim,
    ],
  );

  const sceneState: RoundtableSceneState = useMemo(
    () => ({
      phase,
      totalSlots,
      seats: seatVisuals,
      currentSpeakerSeat,
      aimedSeat: targetingMode !== "none" ? effectiveTargetSeat : null,
      isDangerAim,
      showTimer,
      countdownPct,
      isUrgent,
      winner,
      layoutMode,
      quality,
    }),
    [
      phase,
      totalSlots,
      seatVisuals,
      currentSpeakerSeat,
      targetingMode,
      effectiveTargetSeat,
      isDangerAim,
      showTimer,
      countdownPct,
      isUrgent,
      winner,
      layoutMode,
      quality,
    ],
  );

  // Mount Three.js engine once
  const initialSceneRef = useRef(sceneState);
  initialSceneRef.current = sceneState;

  useEffect(() => {
    if (webglFailed) return;
    const host = hostRef.current;
    if (!host) return;

    try {
      const engine = new RoundtableEngine(host, initialSceneRef.current, {
        onSeatClick: (seatNum) => handleSeatRef.current(seatNum),
        onSeatHover: (seatNum) => setHoveredSeat(seatNum),
        onContextLost: () => {
          setWebglFailed(true);
          onWebGLFallback?.();
        },
        getBadgeElement: (seatNum) => badgeRefs.current.get(seatNum) ?? null,
        getCoreElement: () => coreRef.current,
      });
      engineRef.current = engine;
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch {
      setWebglFailed(true);
      onWebGLFallback?.();
    }
  }, [webglFailed, onWebGLFallback]);

  // Push reactive game state updates to Three.js engine cleanly
  useEffect(() => {
    engineRef.current?.updateState(sceneState);
  }, [sceneState]);

  const centerCue = (() => {
    if (phase === "LOBBY") return `${seats.length}/${totalSlots} 入座`;
    if (phase === "GAME_OVER") {
      return winner === "GOOD" ? "好人获胜" : "狼人获胜";
    }
    if (targetingMode !== "none") {
      return effectiveTargetSeat ? `锁定 ${effectiveTargetSeat}号` : "轻触瞄准";
    }
    if (phase === "DAY_SPEECH" && currentSpeakerSeat) {
      return `${currentSpeakerSeat}号陈词`;
    }
    if (phase === "NIGHT") return "暗夜闭眼";
    return "破晓审判";
  })();

  const renderInspectorStatus = (s: SeatView): string => {
    const parts: string[] = [];
    if (!s.alive) {
      parts.push("✕ 已出局");
    } else if (s.isSpeaking) {
      parts.push("正在持麦发言");
    } else if (phase === "DAY_VOTE" && s.hasVoted) {
      parts.push("已投暗票");
    } else if (s.hasSpoken) {
      parts.push("本轮已发言");
    } else {
      parts.push("在场存活");
    }

    if (s.knownRole && (!hideRole || phase === "GAME_OVER")) {
      parts.push(ROLE_SHORT_LABELS[s.knownRole]);
    } else if (!hideRole && seerChecks) {
      const rec = seerChecks.find((c) => c.targetSeat === s.seat);
      if (rec) {
        parts.push(rec.alignment === "WOLF" ? "查杀" : "金水");
      }
    }

    if (effectiveTargetSeat === s.seat && targetingMode !== "none") {
      parts.push("◎ 当前瞄准目标");
    }
    return parts.join(" · ");
  };

  // Automatic seamless fallback to crisp 2D SVG Astrolabe when WebGL unavailable
  if (webglFailed) {
    return (
      <div className="ww-3d-fallback-wrap">
        <RoundtableArena {...props} />
      </div>
    );
  }

  return (
    <div
      className={`ww-3d-theater ${
        layoutMode === "panoramic" ? "is-panoramic" : "is-stacked"
      }`}
    >
      {/* WebGL Canvas Host */}
      <div ref={hostRef} className="ww-3d-canvas-host" />

      {/* 3D-to-2D Projected Crisp HUD Overlay Layer */}
      <div className="ww-3d-overlay">
        {/* Central Relic Countdown & Phase Pill */}
        <div
          ref={coreRef}
          className={`ww-3d-core-pill ${isUrgent ? "is-urgent" : ""}`}
        >
          <span className="ww-core-icon">
            {phase === "NIGHT" ? (
              <MoonStarIcon className="ww-mini-svg" />
            ) : phase === "GAME_OVER" ? (
              <CrownTrophyIcon className="ww-mini-svg" />
            ) : phase === "LOBBY" ? (
              <SparkleStarIcon className="ww-mini-svg" />
            ) : (
              <SunCrestIcon className="ww-mini-svg" />
            )}
          </span>
          <span className="ww-3d-core-clock">
            {showTimer && remainingSec !== null
              ? formatClock(remainingSec)
              : phase === "GAME_OVER"
                ? "终局"
                : `${seats.length}/${totalSlots}`}
          </span>
          <span className="ww-3d-core-cue">{centerCue}</span>
        </div>

        {/* Crisp Projected Seat Nameplate Pills (zero blurry WebGL fonts + full a11y/test parity) */}
        {seatVisuals.map((item) => {
          const { seatNum, seat, interactive, isAimed, isInspected } = item;
          if (!seat) {
            return (
              <div
                key={`empty-${seatNum}`}
                ref={(el) => {
                  if (el) badgeRefs.current.set(seatNum, el);
                  else badgeRefs.current.delete(seatNum);
                }}
                className="ww-3d-seat-pill is-empty"
              >
                <span className="ww-seat-seal ww-3d-pill-num muted">{seatNum}</span>
                <span className="ww-3d-pill-name faint-name">空席</span>
              </div>
            );
          }

          const seerRec =
            !hideRole && seerChecks
              ? seerChecks.find((c) => c.targetSeat === seat.seat)
              : undefined;

          return (
            <button
              key={seat.seat}
              ref={(el) => {
                if (el) badgeRefs.current.set(seat.seat, el);
                else badgeRefs.current.delete(seat.seat);
              }}
              type="button"
              disabled={!interactive}
              onClick={() => handleSeatInteraction(seat.seat)}
              aria-label={`${seat.seat}号 ${seat.displayName} ${seat.alive ? "存活" : "已出局"}`}
              className={[
                "ww-3d-seat-pill",
                "ww-seat-card",
                interactive ? "can-select" : "",
                hoveredSeat === seat.seat ? "is-hovered" : "",
                seat.isMe ? "is-me" : "",
                seat.isSpeaking ? "is-speaking" : "",
                !seat.alive ? "is-dead" : "",
                isAimed ? "is-selected" : "",
                isInspected ? "is-inspected" : "",
                isAimed && isDangerAim ? "danger-aim" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <span className="ww-seat-seal ww-3d-pill-num">{seat.seat}</span>
              <span className="ww-3d-pill-name" title={seat.displayName}>
                {seat.displayName}
              </span>

              {seerRec && (
                <span
                  className={`ww-orbit-seer-chip ww-3d-inline-chip ${
                    seerRec.alignment === "WOLF" ? "flag-danger" : "flag-gold"
                  }`}
                  title={`第${seerRec.round}夜查验：${
                    seerRec.alignment === "WOLF" ? "查杀(狼)" : "金水(好人)"
                  }`}
                >
                  {seerRec.alignment === "WOLF" ? "狼" : "金"}
                </span>
              )}

              {isAimed ? (
                <span
                  className={`ww-orbit-flag ww-3d-inline-chip ${
                    isDangerAim ? "flag-danger" : "flag-gold"
                  }`}
                >
                  ◎
                </span>
              ) : !seat.alive ? (
                <span className="ww-orbit-flag ww-3d-inline-chip flag-dead" title="已出局">
                  ✕
                </span>
              ) : seat.isSpeaking ? (
                <span className="ww-orbit-flag ww-3d-inline-chip flag-mic" title="正在发言">
                  <span className="ww-eq-mini b1" />
                  <span className="ww-eq-mini b2" />
                  <span className="ww-eq-mini b3" />
                </span>
              ) : (phase === "DAY_VOTE" && seat.hasVoted) ||
                (phase === "DAY_SPEECH" && seat.hasSpoken) ? (
                <span className="ww-orbit-flag ww-3d-inline-chip flag-done">✓</span>
              ) : null}

              <span className="ww-sr-only">
                {!seat.alive ? "✕ 已出局" : isAimed ? "已瞄准" : "在场"}
              </span>
            </button>
          );
        })}

        {/* Subtle Orbit Camera Reset Pill */}
        <button
          type="button"
          className="ww-3d-reset-cam"
          onClick={() => engineRef.current?.resetCameraAngle()}
          title="拖拽可环视圆桌，点击或双击重置镜头"
        >
          回正视角
        </button>
      </div>

      {/* Floating Frosted Glass Spotlight Inspector Bar */}
      {inspectedSeat && (
        <div
          className={`ww-inspector-bar ww-3d-inspector ${
            layoutMode === "panoramic" ? "in-panoramic" : ""
          }`}
        >
          <span className="ww-inspector-seat">{inspectedSeat.seat}号席</span>
          <span className="ww-inspector-name">{inspectedSeat.displayName}</span>
          <span className="ww-inspector-meta">{renderInspectorStatus(inspectedSeat)}</span>
        </div>
      )}
    </div>
  );
}
