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
}
@media (max-width: 639px) {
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
  .lk-audio-room {
    padding: 16px;
  }
}
`
