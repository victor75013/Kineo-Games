/**
 * BLE Status Indicator - Composant d'état de connexion
 * Affiche: état, device, RSSI, qualité signal
 */

import type { ConnectionState, BLEDevice } from '../../../shared/types/connection.js';
import type { ConnectionHealth } from '../../../shared/types/connection.js';

interface BLEStatusIndicatorProps {
  state: ConnectionState;
  device?: BLEDevice | null;
  health?: ConnectionHealth | null;
  compact?: boolean;
  showDetails?: boolean;
  className?: string;
}

const STATE_LABELS: Record<ConnectionState, string> = {
  idle: 'Inactif',
  scanning: 'Scan...',
  selecting: 'Sélection',
  connecting: 'Connexion...',
  discovering: 'Services...',
  configuring: 'Config...',
  connected: 'Connecté',
  disconnecting: 'Déconnexion',
  reconnecting: 'Reconnexion...',
  error: 'Erreur'
};

const STATE_COLORS: Record<ConnectionState, string> = {
  idle: '#9ca3af',
  scanning: '#3b82f6',
  selecting: '#8b5cf6',
  connecting: '#f59e0b',
  discovering: '#06b6d4',
  configuring: '#8b5cf6',
  connected: '#10b981',
  disconnecting: '#f59e0b',
  reconnecting: '#f97316',
  error: '#ef4444'
};

const RSSI_THRESHOLDS = [
  { min: -50, label: 'Excellent', color: '#10b981' },
  { min: -70, label: 'Bon', color: '#3b82f6' },
  { min: -85, label: 'Moyen', color: '#f59e0b' },
  { min: -100, label: 'Faible', color: '#ef4444' }
];

export function BLEStatusIndicator({
  state,
  device,
  health,
  compact = false,
  showDetails = true,
  className = ''
}: BLEStatusIndicatorProps): JSX.Element {
  const color = STATE_COLORS[state];
  const label = STATE_LABELS[state];

  const getRSSIQuality = (rssi: number | null) => {
    if (rssi === null) return { label: 'N/A', color: '#9ca3af' };
    for (const t of RSSI_THRESHOLDS) {
      if (rssi >= t.min) return { label: t.label, color: t.color };
    }
    return { label: 'Très faible', color: '#ef4444' };
  };

  const rssiQuality = device?.rssi !== undefined ? getRSSIQuality(device.rssi) : null;

  if (compact) {
    return (
      <span
        className={`ble-status-indicator ${className}`}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          fontSize: '13px',
          fontWeight: 500
        }}
        title={`${label}${device ? ` • ${device.name}` : ''}`}
      >
        <span
          style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            backgroundColor: color,
            boxShadow: `0 0 6px ${color}`
          }}
        />
        <span style={{ color }}>{label}</span>
        {rssiQuality && (
          <span style={{ color: rssiQuality.color, fontSize: '11px', opacity: 0.8 }}>
            {rssiQuality.label}
          </span>
        )}
      </span>
    );
  }

  return (
    <div
      className={`ble-status-indicator ${className}`}
      style={{
        padding: '12px 16px',
        borderRadius: '8px',
        background: 'rgba(255,255,255,0.05)',
        border: `1px solid ${color}40`,
        fontFamily: 'system-ui, sans-serif',
        minWidth: '200px'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: showDetails ? '8px' : 0 }}>
        <span
          style={{
            width: '12px',
            height: '12px',
            borderRadius: '50%',
            backgroundColor: color,
            boxShadow: `0 0 8px ${color}`,
            flexShrink: 0
          }}
        />
        <span style={{ color, fontWeight: 600, fontSize: '14px' }}>{label}</span>
        {state === 'reconnecting' && (
          <span style={{ fontSize: '12px', color: '#f97316', background: '#f9731620', padding: '2px 6px', borderRadius: '4px' }}>
            Tentative {health?.errorRate ? 'N/A' : '...'}
          </span>
        )}
      </div>

      {showDetails && device && (
        <div style={{ fontSize: '12px', color: '#d1d5db', lineHeight: 1.6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
            <span>Appareil:</span>
            <span style={{ fontWeight: 500, color: '#fff' }}>{device.name || 'Inconnu'}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
            <span>Signal:</span>
            <span style={{ color: rssiQuality?.color, fontWeight: 500 }}>
              {device.rssi !== null ? `${device.rssi} dBm` : 'N/A'}
              {rssiQuality && ` (${rssiQuality.label})`}
            </span>
          </div>
          {health && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                <span>Latence:</span>
                <span style={{ color: health.latencyMs !== null && health.latencyMs > 100 ? '#ef4444' : '#10b981' }}>
                  {health.latencyMs !== null ? `${health.latencyMs} ms` : 'N/A'}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Notifications:</span>
                <span>{health.notificationsActive} actives</span>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default BLEStatusIndicator;