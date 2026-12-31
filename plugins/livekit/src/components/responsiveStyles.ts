/**
 * Scoped responsive CSS injected by LiveKit composite components.
 * Zero external CSS imports required — works identically in Next.js, Vite,
 * TanStack Start, and standalone Payload apps without hydration mismatch.
 */
export const LIVEKIT_RESPONSIVE_CSS = `
.lk-control-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 8px 14px;
  max-width: 100%;
  box-sizing: border-box;
  position: relative;
  z-index: 20;
}
.lk-control-btn {
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  position: relative;
  z-index: 1;
}
.lk-leave-btn {
  flex-shrink: 0;
  white-space: nowrap;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  position: relative;
  z-index: 1;
}
.lk-conference-stage {
  padding: 12px;
}
.lk-conference-grid {
  display: grid;
  grid-template-columns: repeat(var(--lk-cols-desktop, 2), minmax(0, 1fr));
  gap: 8px;
  height: 100%;
  align-content: center;
  overflow-y: auto;
}
.lk-conference-split {
  display: flex;
  flex-direction: row;
  gap: 8px;
  height: 100%;
  min-height: 0;
}
.lk-conference-split-main {
  flex: 1;
  min-width: 0;
  min-height: 0;
  width: 100%;
  height: 100%;
}
.lk-conference-filmstrip {
  width: 160px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
  overflow-x: hidden;
}
.lk-conference-filmstrip > * {
  flex: 0 0 auto;
}
.lk-conference-filmstrip .lk-host-badge {
  top: 4px !important;
  inset-inline-start: 4px !important;
  padding: 1px 5px !important;
  font-size: 9px !important;
  gap: 2px !important;
  line-height: 1.25 !important;
}
.lk-conference-filmstrip .lk-hand-badge {
  padding: 1px 5px !important;
  font-size: 9px !important;
  gap: 2px !important;
  line-height: 1.25 !important;
}
@keyframes lk-reaction-float {
  0% {
    opacity: 0;
    transform: translate(-50%, 10px) scale(0.6);
  }
  12% {
    opacity: 1;
    transform: translate(calc(-50% + var(--lk-sway, 10px) * 0.3), -24px) scale(1.12);
  }
  45% {
    opacity: 1;
    transform: translate(calc(-50% - var(--lk-sway, 10px) * 0.5), -110px) scale(1);
  }
  100% {
    opacity: 0;
    transform: translate(calc(-50% + var(--lk-sway, 10px)), -230px) scale(0.88);
  }
}
@keyframes float-up {
  0% {
    opacity: 0;
    transform: translate(-50%, 10px) scale(0.6);
  }
  15% {
    opacity: 1;
    transform: translate(-50%, -24px) scale(1.1);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -200px) scale(0.9);
  }
}
@keyframes lk-tile-reaction-pop {
  0% {
    opacity: 0;
    transform: translate(-50%, 6px) scale(0.5);
  }
  14% {
    opacity: 1;
    transform: translate(-50%, 0) scale(1.18);
  }
  28% {
    opacity: 1;
    transform: translate(-50%, 0) scale(1);
  }
  80% {
    opacity: 1;
    transform: translate(-50%, -4px) scale(1);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -18px) scale(0.85);
  }
}
.lk-floating-reaction {
  position: absolute;
  bottom: 12px;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  pointer-events: none;
  will-change: transform, opacity;
  animation: lk-reaction-float 2.7s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
.lk-floating-reaction-emoji {
  font-size: 34px;
  line-height: 1;
  filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.45));
}
.lk-floating-reaction--featured .lk-floating-reaction-emoji {
  font-size: 48px;
  filter: drop-shadow(0 0 14px rgba(251, 191, 36, 0.7)) drop-shadow(0 4px 12px rgba(0, 0, 0, 0.5));
}
.lk-floating-reaction-sender {
  background: var(--lk-overlay, rgba(15, 23, 42, 0.78));
  color: var(--lk-overlay-fg, #ffffff);
  font-size: 10px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 999px;
  max-width: 110px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  border: 1px solid rgba(255, 255, 255, 0.14);
}
.lk-tile-reaction {
  animation: lk-tile-reaction-pop 2.6s ease-out forwards;
}
.lk-reaction-picker {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 8px;
  border-radius: 999px;
  background: var(--lk-surface-elevated, var(--popover, rgba(15, 23, 42, 0.94)));
  color: var(--lk-surface-elevated-fg, var(--popover-foreground, #ffffff));
  border: 1px solid var(--lk-border, var(--border, rgba(255, 255, 255, 0.14)));
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35);
  backdrop-filter: blur(10px);
  max-width: calc(100vw - 24px);
  overflow-x: auto;
}
.lk-reaction-picker-btn {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: none;
  background: transparent;
  font-size: 22px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: transform 140ms ease, background-color 140ms ease;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  flex-shrink: 0;
}
.lk-reaction-picker-btn:hover {
  transform: scale(1.22);
  background: rgba(255, 255, 255, 0.12);
}
.lk-reaction-picker-btn:active {
  transform: scale(0.92);
}
@keyframes lk-rec-pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.45; transform: scale(0.88); }
}
.lk-rec-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
  animation: lk-rec-pulse 1.4s ease-in-out infinite;
}
@media (prefers-reduced-motion: reduce) {
  .lk-rec-dot {
    animation: none;
  }
  .lk-floating-reaction {
    animation: lk-reduced-fade 2.2s ease forwards;
  }
  .lk-tile-reaction {
    animation: lk-reduced-fade 2.2s ease forwards;
  }
}
@keyframes lk-reduced-fade {
  0% { opacity: 0; }
  15% { opacity: 1; }
  80% { opacity: 1; }
  100% { opacity: 0; }
}
.lk-sidebar {
  width: 300px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  position: relative;
  z-index: 1;
}
.lk-sidebar-close {
  display: none;
}
.lk-stream-reactions {
  position: absolute;
  bottom: 70px;
  inset-inline-end: 16px;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  max-width: calc(100% - 24px);
}
.lk-stream-reaction-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px;
}
.lk-broadcast-overlay {
  position: absolute;
  bottom: 14px;
  right: 14px;
  z-index: 28;
  width: min(350px, calc(100% - 28px));
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  pointer-events: none;
}
.lk-broadcast-overlay > * {
  pointer-events: auto;
}
.lk-broadcast-chat-feed {
  max-height: 108px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 12px 2px 2px;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  -webkit-mask-image: linear-gradient(to bottom, transparent 0%, black 22%, black 100%);
  mask-image: linear-gradient(to bottom, transparent 0%, black 22%, black 100%);
}
.lk-broadcast-chat-feed::-webkit-scrollbar {
  display: none;
}
.lk-broadcast-reaction-bar {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 5px 8px;
  border-radius: 999px;
  overflow-x: auto;
  scrollbar-width: none;
  backdrop-filter: blur(10px);
  max-width: 100%;
  box-sizing: border-box;
}
.lk-broadcast-reaction-bar::-webkit-scrollbar {
  display: none;
}
.lk-broadcast-reaction-btn {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: none;
  background: transparent;
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: transform 140ms ease, background-color 140ms ease;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  flex-shrink: 0;
}
.lk-broadcast-reaction-btn:hover {
  transform: scale(1.2);
  background: rgba(255, 255, 255, 0.14);
}
.lk-broadcast-reaction-btn:active {
  transform: scale(0.92);
}
.lk-broadcast-reaction-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(66px, 1fr));
  gap: 6px;
  padding: 8px;
  border-radius: 14px;
  backdrop-filter: blur(12px);
  max-height: 185px;
  overflow-y: auto;
  box-sizing: border-box;
}
.lk-broadcast-reaction-grid-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 6px 4px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.06);
  cursor: pointer;
  transition: transform 140ms ease, background-color 140ms ease;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.lk-broadcast-reaction-grid-btn:hover {
  transform: scale(1.06);
  background: rgba(255, 255, 255, 0.16);
}
.lk-broadcast-reaction-grid-btn:active {
  transform: scale(0.95);
}
.lk-broadcast-reaction-pts {
  font-size: 9px;
  font-weight: 700;
  line-height: 1;
  opacity: 0.85;
}
.lk-broadcast-scoreboard {
  position: absolute;
  top: 12px;
  inset-inline-end: 12px;
  z-index: 26;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
  max-width: min(280px, calc(100% - 140px));
}
.lk-broadcast-scoreboard--inline {
  position: relative;
  top: auto;
  inset-inline-end: auto;
  z-index: 32;
  max-width: none;
  flex-shrink: 0;
}
.lk-broadcast-topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  flex-shrink: 0;
  position: relative;
  z-index: 30;
  border-bottom: 1px solid var(--lk-border, var(--border, rgba(148, 163, 184, 0.2)));
}
.lk-broadcast-topbar-left {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.lk-broadcast-points-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  backdrop-filter: blur(10px);
  cursor: pointer;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.3);
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.lk-broadcast-tally-chips {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px;
  pointer-events: none;
}
.lk-broadcast-points-panel {
  width: min(270px, calc(100vw - 24px));
  max-height: 260px;
  overflow-y: auto;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(12px);
  padding: 10px;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42);
  box-sizing: border-box;
}
.lk-cohosts-panel {
  position: absolute;
  bottom: 14px;
  inset-inline-start: 14px;
  z-index: 32;
  width: min(320px, calc(100% - 28px));
  max-height: min(360px, calc(100% - 68px));
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border-radius: 14px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.42);
  box-sizing: border-box;
}
.lk-broadcast-viewers-panel {
  position: absolute;
  top: calc(100% + 6px);
  inset-inline-start: 0;
  z-index: 35;
  width: min(240px, calc(100vw - 28px));
  max-height: 240px;
  overflow-y: auto;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(12px);
  padding: 10px;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42);
  box-sizing: border-box;
}
.lk-studio-grid {
  display: grid;
  grid-template-columns: repeat(var(--lk-cols-desktop, 2), minmax(0, 1fr));
  gap: 8px;
  align-content: center;
  overflow-y: auto;
}
.lk-audio-room {
  padding: 24px;
}
@media (max-width: 767px) {
  .lk-conference-split {
    flex-direction: column;
  }
  .lk-conference-split-main {
    flex: 1;
    min-height: 0;
    width: 100%;
  }
  .lk-conference-filmstrip {
    width: 100%;
    height: 92px;
    flex-direction: row;
    overflow-x: auto;
    overflow-y: hidden;
    -webkit-overflow-scrolling: touch;
  }
  .lk-conference-filmstrip > * {
    flex: 0 0 124px;
    height: 100%;
  }
  .lk-sidebar {
    position: absolute;
    inset: 0;
    width: 100%;
    z-index: 40;
    border-inline-start: none !important;
  }
  .lk-sidebar-close {
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .lk-studio-grid {
    grid-template-columns: 1fr;
  }
  .lk-studio-grid--multi {
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    align-content: start;
    padding-bottom: 156px;
  }
}
@media (max-width: 639px) {
  .lk-host-badge {
    top: 5px !important;
    inset-inline-start: 5px !important;
    padding: 1px 5px !important;
    font-size: 9px !important;
    gap: 2px !important;
    line-height: 1.25 !important;
  }
  .lk-host-badge-inline {
    padding: 0 5px !important;
    font-size: 9px !important;
    gap: 2px !important;
  }
  .lk-hand-badge {
    padding: 1px 5px !important;
    font-size: 9px !important;
    gap: 2px !important;
    line-height: 1.25 !important;
  }
  .lk-floating-reaction-emoji {
    font-size: 26px;
  }
  .lk-floating-reaction--featured .lk-floating-reaction-emoji {
    font-size: 38px;
  }
  .lk-control-bar {
    gap: 6px !important;
    padding: 6px 8px !important;
  }
  .lk-control-bar--floating {
    border-radius: 18px !important;
  }
  .lk-control-btn {
    width: 42px !important;
    height: 42px !important;
    font-size: 16px !important;
  }
  .lk-leave-btn {
    padding: 8px 10px !important;
    min-width: 42px;
    height: 42px;
  }
  .lk-leave-label {
    display: none;
  }
  .lk-conference-stage {
    padding: 8px;
  }
  .lk-conference-grid {
    grid-template-columns: repeat(var(--lk-cols-mobile, 1), minmax(0, 1fr));
  }
  .lk-stream-reactions {
    bottom: 62px;
    inset-inline-end: 8px;
  }
  .lk-broadcast-overlay {
    bottom: 8px;
    right: 8px;
    width: min(296px, calc(100% - 16px));
    gap: 5px;
  }
  .lk-broadcast-chat-feed {
    max-height: 92px;
  }
  .lk-broadcast-topbar {
    padding: 6px 8px;
    gap: 6px;
  }
  .lk-broadcast-scoreboard {
    top: 10px;
    inset-inline-end: 10px;
    max-width: calc(100% - 115px);
  }
  .lk-broadcast-points-pill {
    padding: 4px 9px;
    font-size: 11px;
    gap: 5px;
  }
  .lk-cohosts-panel {
    inset-inline-start: 10px;
    inset-inline-end: 10px;
    bottom: 10px;
    width: auto;
    max-height: min(320px, calc(100% - 60px));
  }
  .lk-audio-room {
    padding: 16px;
  }
}
`
