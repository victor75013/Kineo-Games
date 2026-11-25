/**
 * Connection Progress - Barre de progression détaillée pour connexion BLE
 * Affiche étapes, messages, logs, temps restant estimé
 */

import type { ProgressUpdate, ConnectionState } from '../../../shared/types/connection.js';

interface ConnectionProgressProps {
  progress: number; // 0-100
  message: string;
  stage?: ConnectionState;
  logs?: readonly string[];
  showLogs?: boolean;
  showStage?: boolean;
  estimatedTimeRemaining?: number; // ms
  className?: string;
}

const STAGE_ORDER: ConnectionState[] = [
  'idle', 'scanning', 'selecting', 'connecting',
  'discovering', 'configuring', 'connected'
];

const STAGE_LABELS: Record<ConnectionState, string> = {
  idle: 'En attente',
  scanning: 'Scan BLE',
  selecting: 'Sélection',
  connecting: 'Connexion GATT',
  discovering: 'Découverte services',
  configuring: 'Configuration',
  connected: 'Connecté',
  disconnecting: 'Déconnexion',
  reconnecting: 'Reconnexion',
  error: 'Erreur'
};

const STAGE_ICONS: Record<ConnectionState, string> = {
  idle: '⏳',
  scanning: '📡',
  selecting: '🎯',
  connecting: '🔗',
  discovering: '🔍',
  configuring: '⚙️',
  connected: '✅',
  disconnecting: '🔌',
  reconnecting: '🔄',
  error: '❌'
};

export function ConnectionProgress({
  progress,
  message,
  stage = 'idle',
  logs = [],
  showLogs = true,
  showStage = true,
  estimatedTimeRemaining,
  className = ''
}: ConnectionProgressProps): JSX.Element {
  const currentStageIndex = STAGE_ORDER.indexOf(stage);
  const completedStages = STAGE_ORDER.slice(0, currentStageIndex + 1);

  const formatTime = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    const s = Math.ceil(ms / 1000);
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return rem > 0 ? `${m}m ${rem}s` : `${m}m`;
  };

  return (
    <div className={`connection-progress ${className}`} style={styles.container}>
      {/* Barre de progression principale */}
      <div style={styles.progressWrapper}>
        <div style={styles.progressHeader}>
          <div style={styles.progressLabel}>
            <span style={{ ...styles.stageIcon, marginRight: '6px' }}>{STAGE_ICONS[stage]}</span>
            <span style={styles.stageLabel}>
              {showStage ? `${STAGE_LABELS[stage]}: ` : ''}
              {message}
            </span>
          </div>
          <div style={styles.progressValue}>
            {Math.round(progress)}%
            {estimatedTimeRemaining && (
              <span style={styles.eta}>· ~{formatTime(estimatedTimeRemaining)} restant</span>
            )}
          </div>
        </div>

        <div style={styles.progressBarContainer}>
          <div
            style={{
              ...styles.progressBar,
              width: `${Math.max(0, Math.min(100, progress))}%`
            }}
            role="progressbar"
            aria-valuenow={Math.round(progress)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Progression connexion: ${Math.round(progress)}%`}
          />
        </div>

        {/* Étapes visuelles */}
        {showStage && (
          <div style={styles.stagesContainer} role="list" aria-label="Étapes de connexion">
            {STAGE_ORDER.map((s, i) => (
              <StageIndicator
                key={s}
                stage={s}
                isCompleted={i < currentStageIndex}
                isCurrent={i === currentStageIndex}
                isError={stage === 'error' && i === currentStageIndex}
              />
            ))}
          </div>
        )}
      </div>

      {/* Logs détaillés */}
      {showLogs && logs.length > 0 && (
        <details style={styles.logsDetails} open>
          <summary style={styles.logsSummary}>
            📋 Logs ({logs.length})
          </summary>
          <div style={styles.logsContainer}>
            {logs.map((log, i) => (
              <div key={i} style={styles.logEntry}>
                <span style={styles.logTime}>[{new Date().toLocaleTimeString()}]</span>
                <span style={styles.logMessage}>{log}</span>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

interface StageIndicatorProps {
  stage: ConnectionState;
  isCompleted: boolean;
  isCurrent: boolean;
  isError: boolean;
}

function StageIndicator({ stage, isCompleted, isCurrent, isError }: StageIndicatorProps): JSX.Element {
  const icon = STAGE_ICONS[stage];
  const label = STAGE_LABELS[stage];

  return (
    <div
      style={{
        ...styles.stageItem,
        opacity: isCompleted || isCurrent ? 1 : 0.4,
        transform: isCurrent ? 'scale(1.02)' : 'none'
      }}
      role="listitem"
    >
      <div
        style={{
          ...styles.stageCircle,
          backgroundColor: isError ? '#ef4444' : isCompleted ? '#10b981' : isCurrent ? '#3b82f6' : 'transparent',
          borderColor: isError ? '#ef4444' : isCompleted ? '#10b981' : isCurrent ? '#3b82f6' : 'rgba(255,255,255,0.3)',
          color: isCompleted || isCurrent ? '#fff' : 'rgba(255,255,255,0.5)'
        }}
      >
        {isCompleted ? '✓' : isCurrent ? '●' : icon}
      </div>
      <span style={{
        ...styles.stageLabelSmall,
        color: isCompleted || isCurrent ? '#fff' : 'rgba(255,255,255,0.6)',
        fontWeight: isCurrent ? 600 : 400
      }}>
        {label}
      </span>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    padding: '16px',
    borderRadius: '12px',
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid rgba(255,255,255,0.1)',
    fontFamily: 'system-ui, sans-serif',
    minWidth: '280px'
  },
  progressWrapper: {
    marginBottom: '12px'
  },
  progressHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '8px'
  },
  progressLabel: {
    display: 'flex',
    alignItems: 'center',
    fontSize: '13px',
    color: '#e5e7eb',
    fontWeight: 500
  },
  stageIcon: {
    fontSize: '14px'
  },
  stageLabel: {
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    maxWidth: '300px'
  },
  progressValue: {
    fontSize: '13px',
    fontWeight: 600,
    color: '#fff',
    fontVariantNumeric: 'tabular-nums'
  },
  eta: {
    fontSize: '11px',
    fontWeight: 400,
    color: '#9ca3af',
    marginLeft: '8px'
  },
  progressBarContainer: {
    height: '6px',
    background: 'rgba(255,255,255,0.1)',
    borderRadius: '3px',
    overflow: 'hidden',
    marginBottom: '12px'
  },
  progressBar: {
    height: '100%',
    background: 'linear-gradient(90deg, #3b82f6, #10b981)',
    borderRadius: '3px',
    transition: 'width 0.3s ease-out',
    boxShadow: '0 0 8px rgba(59,130,246,0.5)'
  },
  stagesContainer: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '8px',
    overflowX: 'auto',
    padding: '4px 0'
  },
  stageItem: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px',
    flex: 1,
    minWidth: '60px',
    transition: 'opacity 0.2s, transform 0.2s'
  },
  stageCircle: {
    width: '28px',
    height: '28px',
    borderRadius: '50%',
    border: '2px solid',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '12px',
    fontWeight: 'bold',
    transition: 'all 0.2s'
  },
  stageLabelSmall: {
    fontSize: '10px',
    textAlign: 'center',
    whiteSpace: 'nowrap',
    maxWidth: '80px',
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  },
  logsDetails: {
    marginTop: '8px',
    borderRadius: '8px',
    background: 'rgba(0,0,0,0.3)',
    border: '1px solid rgba(255,255,255,0.05)'
  },
  logsSummary: {
    padding: '8px 12px',
    cursor: 'pointer',
    fontSize: '12px',
    color: '#9ca3af',
    fontWeight: 500,
    userSelect: 'none'
  },
  logsContainer: {
    padding: '8px 12px',
    maxHeight: '150px',
    overflowY: 'auto',
    fontFamily: 'monospace',
    fontSize: '11px',
    lineHeight: 1.5
  },
  logEntry: {
    display: 'flex',
    gap: '8px',
    padding: '2px 0',
    borderBottom: '1px solid rgba(255,255,255,0.03)'
  },
  logTime: {
    color: '#6b7280',
    flexShrink: 0,
    fontSize: '10px'
  },
  logMessage: {
    color: '#d1d5db',
    wordBreak: 'break-word'
  }
};

export default ConnectionProgress;