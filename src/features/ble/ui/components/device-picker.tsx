/**
 * Device Picker - Sélecteur d'appareil BLE avec scoring visuel
 * Affiche les devices détectés avec score, RSSI, compatibilité
 */

import type { BLEDevice, ScoredDevice } from '../../../shared/types/connection.js';
import { createDeviceSelector, generateSelectionReport } from '../../../model/device-selector.js';
import { IMU_NAME_HINTS } from '../../../config/ble-constants.js';

interface DevicePickerProps {
  devices: readonly BLEDevice[];
  onSelect: (device: BLEDevice) => void;
  onRefresh?: () => void;
  onCancel?: () => void;
  showScores?: boolean;
  filterHints?: readonly string[];
  className?: string;
}

const DEFAULT_HINTS = IMU_NAME_HINTS;

export function DevicePicker({
  devices,
  onSelect,
  onRefresh,
  onCancel,
  showScores = true,
  filterHints = DEFAULT_HINTS,
  className = ''
}: DevicePickerProps): JSX.Element {
  const selector = createDeviceSelector();
  const scoredDevices = selector.scoreDevices(devices);
  const bestDevice = scoredDevices[0];

  const isIMUDevice = (device: BLEDevice) =>
    device.name && filterHints.some(h => device.name!.toLowerCase().includes(h.toLowerCase()));

  const getRSSIColor = (rssi: number | null) => {
    if (rssi === null) return '#9ca3af';
    if (rssi >= -50) return '#10b981';
    if (rssi >= -70) return '#3b82f6';
    if (rssi >= -85) return '#f59e0b';
    return '#ef4444';
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return '#10b981';
    if (score >= 50) return '#3b82f6';
    if (score >= 20) return '#f59e0b';
    return '#ef4444';
  };

  if (devices.length === 0) {
    return (
      <div className={`device-picker ${className}`} style={styles.container}>
        <div style={styles.emptyState}>
          <div style={styles.emptyIcon}>📡</div>
          <h3 style={styles.emptyTitle}>Aucun appareil détecté</h3>
          <p style={styles.emptyText}>
            Vérifiez que votre appareil IMU est allumé et à portée.
          </p>
          {onRefresh && (
            <button style={styles.refreshButton} onClick={onRefresh}>
              🔄 Relancer le scan
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`device-picker ${className}`} style={styles.container}>
      <div style={styles.header}>
        <h3 style={styles.title}>Sélectionner un appareil IMU</h3>
        <div style={styles.headerActions}>
          {showScores && bestDevice && (
            <span style={{
              ...styles.bestBadge,
              backgroundColor: getScoreColor(bestDevice.score) + '20',
              color: getScoreColor(bestDevice.score)
            }}>
              ⭐ Meilleur: {bestDevice.name} ({bestDevice.score.toFixed(0)})
            </span>
          )}
          {onRefresh && (
            <button style={styles.refreshButton} onClick={onRefresh} title="Relancer le scan">
              ⟳
            </button>
          )}
        </div>
      </div>

      <div style={styles.list} role="listbox" aria-label="Appareils BLE détectés">
        {scoredDevices.map((device, index) => (
          <DeviceItem
            key={device.id}
            device={device}
            index={index}
            isBest={device === bestDevice}
            isIMU={isIMUDevice(device)}
            onSelect={onSelect}
            showScore={showScores}
            getRSSIColor={getRSSIColor}
            getScoreColor={getScoreColor}
          />
        ))}
      </div>

      {onCancel && (
        <div style={styles.footer}>
          <button style={styles.cancelButton} onClick={onCancel}>
            Annuler
          </button>
        </div>
      )}
    </div>
  );
}

interface DeviceItemProps {
  device: ScoredDevice;
  index: number;
  isBest: boolean;
  isIMU: boolean;
  onSelect: (device: BLEDevice) => void;
  showScore: boolean;
  getRSSIColor: (rssi: number | null) => string;
  getScoreColor: (score: number) => string;
}

function DeviceItem({
  device,
  index,
  isBest,
  isIMU,
  onSelect,
  showScore,
  getRSSIColor,
  getScoreColor
}: DeviceItemProps): JSX.Element {
  const rssiColor = getRSSIColor(device.rssi);
  const scoreColor = getScoreColor(device.score);

  return (
    <button
      style={{
        ...styles.item,
        borderLeftColor: isBest ? scoreColor : 'transparent',
        backgroundColor: isBest ? scoreColor + '10' : 'transparent'
      }}
      onClick={() => onSelect(device)}
      role="option"
      aria-selected={isBest}
      aria-label={`${device.name || 'Appareil inconnu'}, ${device.rssi !== null ? `${device.rssi} dBm` : 'signal inconnu'}`}
    >
      <div style={styles.itemMain}>
        <div style={styles.itemInfo}>
          <div style={styles.itemNameRow}>
            <span style={styles.itemName}>{device.name || `Appareil ${index + 1}`}</span>
            {isIMU && <span style={styles.imuBadge}>IMU</span>}
            {isBest && <span style={styles.bestBadge}>✓ Meilleur</span>}
          </div>
          <div style={styles.itemMeta}>
            <span style={{ color: rssiColor }}>
              {device.rssi !== null ? `${device.rssi} dBm` : 'Signal inconnu'}
            </span>
            {device.uuids.length > 0 && (
              <span style={styles.uuidTag}>{device.uuids[0].slice(0, 8)}...</span>
            )}
          </div>
        </div>

        {showScore && (
          <div style={styles.scoreColumn}>
            <div style={styles.scoreBar}>
              <div
                style={{
                  ...styles.scoreFill,
                  width: `${Math.min(100, device.score)}%`,
                  backgroundColor: scoreColor
                }}
              />
            </div>
            <span style={{ color: scoreColor, fontWeight: 600, fontSize: '12px' }}>
              {device.score.toFixed(0)}
            </span>
          </div>
        )}
      </div>

      {showScore && (
        <details style={styles.details}>
          <summary style={styles.detailsSummary}>Détails du scoring</summary>
          <div style={styles.detailsContent}>
            <div style={styles.criteriaRow}>
              <span>Nom IMU:</span>
              <span style={{ color: device.matchedCriteria.nameMatch ? '#10b981' : '#ef4444' }}>
                {device.matchedCriteria.nameMatch ? '✓ Correspond' : '✗ Non reconnu'}
              </span>
            </div>
            <div style={styles.criteriaRow}>
              <span>Signal:</span>
              <span style={{ color: rssiColor }}>{device.matchedCriteria.rssiQuality}</span>
            </div>
            <div style={styles.criteriaRow}>
              <span>Service IMU:</span>
              <span style={{ color: device.matchedCriteria.serviceMatch ? '#10b981' : '#ef4444' }}>
                {device.matchedCriteria.serviceMatch ? '✓ Trouvé' : '✗ Absent'}
              </span>
            </div>
            <div style={styles.criteriaRow}>
              <span>Données manufacturier:</span>
              <span style={{ color: device.matchedCriteria.hasManufacturerData ? '#10b981' : '#9ca3af' }}>
                {device.matchedCriteria.hasManufacturerData ? '✓ Présentes' : '✗ Absentes'}
              </span>
            </div>
          </div>
        </details>
      )}
    </button>
  );
}

// Styles inline (pour compatibilité sans CSS-in-JS)
const styles: Record<string, React.CSSProperties> = {
  container: {
    padding: '16px',
    borderRadius: '12px',
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid rgba(255,255,255,0.1)',
    fontFamily: 'system-ui, sans-serif',
    maxWidth: '480px',
    minWidth: '320px'
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '16px'
  },
  title: {
    margin: 0,
    fontSize: '16px',
    fontWeight: 600,
    color: '#fff'
  },
  headerActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px'
  },
  bestBadge: {
    padding: '4px 8px',
    borderRadius: '6px',
    fontSize: '11px',
    fontWeight: 600
  },
  refreshButton: {
    width: '32px',
    height: '32px',
    borderRadius: '8px',
    border: '1px solid rgba(255,255,255,0.2)',
    background: 'rgba(255,255,255,0.05)',
    color: '#fff',
    cursor: 'pointer',
    fontSize: '16px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'background 0.2s'
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    maxHeight: '400px',
    overflowY: 'auto'
  },
  item: {
    width: '100%',
    padding: '12px',
    borderRadius: '8px',
    border: '1px solid rgba(255,255,255,0.1)',
    borderLeftWidth: '3px',
    background: 'rgba(255,255,255,0.02)',
    cursor: 'pointer',
    textAlign: 'left',
    transition: 'background 0.2s, border-color 0.2s'
  },
  itemMain: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '16px'
  },
  itemInfo: {
    flex: 1,
    minWidth: 0
  },
  itemNameRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '4px'
  },
  itemName: {
    fontWeight: 500,
    color: '#fff',
    fontSize: '14px',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap'
  },
  imuBadge: {
    fontSize: '10px',
    padding: '2px 6px',
    borderRadius: '4px',
    background: '#3b82f620',
    color: '#3b82f6',
    fontWeight: 600
  },
  bestBadge: {
    fontSize: '10px',
    padding: '2px 6px',
    borderRadius: '4px',
    background: '#10b98120',
    color: '#10b981',
    fontWeight: 600
  },
  itemMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '12px',
    color: '#9ca3af'
  },
  uuidTag: {
    fontFamily: 'monospace',
    fontSize: '10px',
    padding: '1px 4px',
    borderRadius: '3px',
    background: 'rgba(255,255,255,0.1)',
    color: '#9ca3af'
  },
  scoreColumn: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: '4px',
    minWidth: '60px'
  },
  scoreBar: {
    width: '100%',
    height: '4px',
    background: 'rgba(255,255,255,0.1)',
    borderRadius: '2px',
    overflow: 'hidden'
  },
  scoreFill: {
    height: '100%',
    borderRadius: '2px',
    transition: 'width 0.3s'
  },
  details: {
    width: '100%',
    marginTop: '8px',
    paddingTop: '8px',
    borderTop: '1px solid rgba(255,255,255,0.1)'
  },
  detailsSummary: {
    cursor: 'pointer',
    fontSize: '11px',
    color: '#9ca3af',
    padding: '4px 0'
  },
  detailsContent: {
    paddingTop: '8px',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    fontSize: '11px'
  },
  criteriaRow: {
    display: 'flex',
    justifyContent: 'space-between'
  },
  footer: {
    marginTop: '16px',
    paddingTop: '12px',
    borderTop: '1px solid rgba(255,255,255,0.1)',
    textAlign: 'center'
  },
  cancelButton: {
    padding: '8px 16px',
    borderRadius: '6px',
    border: '1px solid rgba(255,255,255,0.3)',
    background: 'transparent',
    color: '#fff',
    cursor: 'pointer',
    fontSize: '13px'
  },
  emptyState: {
    textAlign: 'center',
    padding: '32px 16px'
  },
  emptyIcon: {
    fontSize: '48px',
    marginBottom: '12px'
  },
  emptyTitle: {
    margin: '0 0 8px',
    fontSize: '16px',
    fontWeight: 600,
    color: '#fff'
  },
  emptyText: {
    margin: '0 0 16px',
    color: '#9ca3af',
    fontSize: '13px'
  }
};

export default DevicePicker;