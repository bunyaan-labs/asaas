'use client'
import React from 'react'
import { useLiveDevices } from '../../hooks/useLiveDevices'
import { useLiveRoomContext } from './LiveRoomProvider'

export interface DeviceSettingsModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function DeviceSettingsModal({ open, onOpenChange }: DeviceSettingsModalProps) {
  const ctx = useLiveRoomContext()
  const { microphones, cameras, speakers, activeMicrophoneId, activeCameraId, activeSpeakerId, setMicrophone, setCamera, setSpeaker } = useLiveDevices(ctx.room)

  if (!open) return null

  return (
    <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
      <div style={{ backgroundColor: '#1e293b', borderRadius: 16, padding: 24, minWidth: 360, maxWidth: 480, width: '90vw', color: '#e2e8f0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Device Settings</h3>
          <button type="button" onClick={() => onOpenChange(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: 18 }}>✕</button>
        </div>
        {[
          { label: 'Microphone', devices: microphones, activeId: activeMicrophoneId, onChange: setMicrophone },
          { label: 'Camera', devices: cameras, activeId: activeCameraId, onChange: setCamera },
          { label: 'Speaker', devices: speakers, activeId: activeSpeakerId, onChange: setSpeaker },
        ].map(({ label, devices, activeId, onChange }) => (
          <div key={label} style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: '#94a3b8', display: 'block', marginBottom: 6 }}>{label.toUpperCase()}</label>
            <select
              value={activeId ?? ''}
              onChange={(e) => void onChange(e.target.value)}
              style={{ width: '100%', padding: '8px 12px', backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#e2e8f0', fontSize: 13 }}
            >
              {devices.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label}</option>)}
            </select>
          </div>
        ))}
        <button type="button" onClick={() => onOpenChange(false)} style={{ width: '100%', padding: '10px', backgroundColor: '#4f46e5', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
          Done
        </button>
      </div>
    </div>
  )
}
