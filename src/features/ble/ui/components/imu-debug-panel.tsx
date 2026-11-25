/**
 * IMU Debug Panel - Panneau de debug temps réel pour données IMU
 * Graphiques, quaternion, Euler, état capteur
 */

import type { FilteredIMUData, IMUFormat } from '../../../shared/types/imu.js';
import type { ConnectionState } from '../../../shared/types/connection.js';

// Simple canvas-based sparkline
function drawSparkline(
  ctx: CanvasRenderingContext2D,
  data: readonly number[],
  width: number,
  height: number,
  color: string,
  minVal: number,
  maxVal: number
): void {
  if (data.length < 2) return;
  const span = maxVal - minVal || 1;
  const stepX = width / (data.length - 1);

  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();

  data.forEach((value, i) => {
    const x = i * stepX;
    const normalized = (value - minVal) / span;
    const y = height - normalized * height;

    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });

  ctx.stroke();
}

interface IMUDebugPanelProps {
  imuData: FilteredIMUData | null;
  connectionState: ConnectionState;
  history: readonly FilteredIMUData[];
  onCalibrate?: () => void;
  onResetCalibration?: () => void;
  maxHistoryPoints?: number;
  className?: string;
}

export function IMUDebugPanel({
  imuData,
  connectionState,
  history,
  onCalibrate,
  onResetCalibration,
  maxHistoryPoints = 100,
  className = ''
}: IMUDebugPanelProps): JSX.Element {
  const isConnected = connectionState === 'connected';
  const hasData = imuData !== null;

  // Refs pour canvas
  const accelCanvasRef = React.useRef<HTMLCanvasElement>(null);
  const gyroCanvasRef = React.useRef<HTMLCanvasElement>(null);
  const boardRef = React.useRef<HTMLDivElement>(null);

  // Animation frame pour board 3D
  const [targetMatrix, setTargetMatrix] = React.useState<string | null>(null);
  const [currentMatrix, setCurrentMatrix] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!hasData || !imuData) return;
    setTargetMatrix(imuData.matrix3d);
  }, [hasData, imuData?.matrix3d]);

  React.useEffect(() => {
    let frameId: number;
    const animate = () => {
      if (!boardRef.current || !targetMatrix) {
        frameId = requestAnimationFrame(animate);
        return;
      }
      setCurrentMatrix(prev => {
        if (!prev) return targetMatrix;
        return lerpMatrixStrings(prev, targetMatrix, 0.2);
      });
      if (boardRef.current) {
        boardRef.current.style.transform = currentMatrix || targetMatrix;
      }
      frameId = requestAnimationFrame(animate);
    };
    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, [targetMatrix]);

  // Dessiner graphiques
  React.useEffect(() => {
    if (!accelCanvasRef.current || !gyroCanvasRef.current) return;
    const accelCtx = accelCanvasRef.current.getContext('2d');
    const gyroCtx = gyroCanvasRef.current.getContext('2d');
    if (!accelCtx || !gyroCtx) return;

    const w = accelCanvasRef.current.width;
    const h = accelCanvasRef.current.height;
    const recentHistory = history.slice(-maxHistoryPoints);

    if (recentHistory.length < 2) return;

    // Clear
    accelCtx.clearRect(0, 0, w, h);
    gyroCtx.clearRect(0, 0, w, h);

    // Grid
    [accelCtx, gyroCtx].forEach(ctx => {
      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
    });

    // Accel: ±2g
    drawSparkline(accelCtx, recentHistory.map(d => d.ax), w, h, '#ef4444', -2, 2);
    drawSparkline(accelCtx, recentHistory.map(d => d.ay), w, h, '#10b981', -2, 2);
    drawSparkline(accelCtx, recentHistory.map(d => d.az), w, h, '#3b82f6', -2, 2);

    // Gyro: ±300 deg/s
    drawSparkline(gyroCtx, recentHistory.map(d => d.gx), w, h, '#ef4444', -300, 300);
    drawSparkline(gyroCtx, recentHistory.map(d => d.gy), w, h, '#10b981', -300, 300);
    drawSparkline(gyroCtx, recentHistory.map(d => d.gz), w, h, '#3b82f6', -300, 300);
  }, [history, maxHistoryPoints]);

  if (!isConnected && !hasData) {
    return (
      <div className={`imu-debug-panel ${className}`} style={styles.container}>
        <div style={styles.disconnected}>
          <div style={styles.disconnectedIcon}>📡</div>
          <h3 style={styles.disconnectedTitle}>IMU Déconnecté</h3>
          <p style={styles.disconnectedText}>Connectez un appareil pour voir les données temps réel</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`imu-debug-panel ${className}`} style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <h3 style={styles.title}>📊 Debug IMU</h3>
          <ConnectionStateBadge state={connectionState} />
        </div>
        <div style={styles.headerRight}>
          {imuData?.isTareActive && (
            <span style={styles.tareBadge}>🎯 Taré</span>
          )}
          {imuData?.isStationary && (
            <span style={styles.stationaryBadge}>⏸ Stationnaire</span>
          )}
        </div>
      </div>

      {/* Métriques principales */}
      <div style={styles.metricsGrid}>
        <MetricCard label="Roll" value={`${imuData?.roll.toFixed(1) ?? '—'}°`} color="#ef4444" />
        <MetricCard label="Pitch" value={`${imuData?.pitch.toFixed(1) ?? '—'}°`} color="#10b981" />
        <MetricCard label="Yaw" value={`${imuData?.yaw.toFixed(1) ?? '—'}°`} color="#3b82f6" />
        <MetricCard label="Norme" value={`${imuData?.norm.toFixed(2) ?? '—'} g`} color="#f59e0b" />
        <MetricCard label="Format" value={imuData?.format ?? '—'} color="#8b5cf6" mono />
        <MetricCard label="Source" value={imuData?.sourceType ?? '—'} color="#06b6d4" mono />
      </div>

      {/* Board 3D */}
      <div style={styles.boardContainer}>
        <h4 style={styles.sectionTitle}>🎮 Orientation 3D</h4>
        <div
          ref={boardRef}
          style={{
            ...styles.board,
            transform: currentMatrix || targetMatrix || 'none'
          }}
        >
          <div style={styles.boardAxes}>
            <div style={{ ...styles.axis, ...styles.axisX }}>X</div>
            <div style={{ ...styles.axis, ...styles.axisY }}>Y</div>
            <div style={{ ...styles.axis, ...styles.axisZ }}>Z</div>
          </div>
        </div>
      </div>

      {/* Graphiques */}
      <div style={styles.graphsContainer}>
        <div style={styles.graphPanel}>
          <h4 style={styles.sectionTitle}>📈 Accéléromètre (g)</h4>
          <canvas ref={accelCanvasRef} style={styles.canvas} width={400} height={120} />
          <div style={styles.graphLegend}>
            <span style={{ ...styles.legendDot, background: '#ef4444' }} /> X
            <span style={{ ...styles.legendDot, background: '#10b981' }} /> Y
            <span style={{ ...styles.legendDot, background: '#3b82f6' }} /> Z
          </div>
        </div>
        <div style={styles.graphPanel}>
          <h4 style={styles.sectionTitle}>📉 Gyroscope (deg/s)</h4>
          <canvas ref={gyroCanvasRef} style={styles.canvas} width={400} height={120} />
          <div style={styles.graphLegend}>
            <span style={{ ...styles.legendDot, background: '#ef4444' }} /> X
            <span style={{ ...styles.legendDot, background: '#10b981' }} /> Y
            <span style={{ ...styles.legendDot, background: '#3b82f6' }} /> Z
          </div>
        </div>
      </div>

      {/* Détails techniques */}
      <details style={styles.details}>
        <summary style={styles.detailsSummary}>🔧 Détails techniques</summary>
        <div style={styles.detailsGrid}>
          <DetailRow label="Quaternion" value={imuData ? formatQuaternion(imuData.quaternion) : '—'} mono />
          <DetailRow label="Matrix3D" value={imuData?.matrix3d ? '✓ Disponible' : '—'} mono />
          <DetailRow label="Timestamp" value={imuData ? new Date(imuData.timestamp).toISOString() : '—'} mono />
          <DetailRow label="UUID" value={imuData?.uuid ?? '—'} mono />
          <DetailRow label="Stationnaire" value={imuData?.isStationary ? 'Oui' : 'Non'} />
          <DetailRow label="Tarage actif" value={imuData?.isTareActive ? 'Oui' : 'Non'} />
        </div>
      </details>

      {/* Actions */}
      <div style={styles.actions}>
        {onCalibrate && (
          <button style={styles.calibrateButton} onClick={onCalibrate} disabled={!isConnected}>
            🎯 {imuData?.isTareActive ? 'Retaré' : 'Tarer (Zéro)'}
          </button>
        )}
        {onResetCalibration && imuData?.isTareActive && (
          <button style={styles.resetButton} onClick={onResetCalibration}>
            🔄 Réinitialiser tarage
          </button>
        )}
      </div>
    </div>
  );
}

// Composants internes
function ConnectionStateBadge({ state }: { state: ConnectionState }): JSX.Element {
  const colors: Record<ConnectionState, string> = {
    idle: '#9ca3af', scanning: '#3b82f6', selecting: '#8b5cf6',
    connecting: '#f59e0b', discovering: '#06b6d4', configuring: '#8b5cf6',
    connected: '#10b981', disconnecting: '#f59e0b', reconnecting: '#f97316', error: '#ef4444'
  };
  const labels: Record<ConnectionState, string> = {
    idle: 'Inactif', scanning: 'Scan', selecting: 'Sélection',
    connecting: 'Connexion', discovering: 'Services', configuring: 'Config',
    connected: 'Connecté', disconnecting: 'Déco', reconnecting: 'Reconnexion', error: 'Erreur'
  };
  return (
    <span style={{
      ...styles.stateBadge,
      backgroundColor: colors[state] + '20',
      color: colors[state],
      borderColor: colors[state] + '40'
    }}>
      {labels[state]}
    </span>
  );
}

function MetricCard({ label, value, color, mono = false }: { label: string; value: string; color: string; mono?: boolean }): JSX.Element {
  return (
    <div style={styles.metricCard}>
      <div style={{ ...styles.metricLabel, color: '#9ca3af' }}>{label}</div>
      <div style={{ ...styles.metricValue, color, fontFamily: mono ? 'monospace' : 'inherit' }}>{value}</div>
    </div>
  );
}

function DetailRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }): JSX.Element {
  return (
    <div style={styles.detailRow}>
      <span style={{ color: '#9ca3af' }}>{label}</span>
      <span style={{ color: '#fff', fontFamily: mono ? 'monospace' : 'inherit' }}>{value}</span>
    </div>
  );
}

function formatQuaternion(q: { w: number; x: number; y: number; z: number }): string {
  return `w:${q.w.toFixed(3)} x:${q.x.toFixed(3)} y:${q.y.toFixed(3)} z:${q.z.toFixed(3)}`;
}

function lerpMatrixStrings(a: string, b: string, t: number): string {
  const parse = (s: string) => s.replace('matrix3d(', '').replace(')', '').split(',').map(Number);
  const av = parse(a), bv = parse(b);
  return `matrix3d(${av.map((v, i) => v + (bv[i] - v) * t).join(',')})`;
}

import React, { useRef, useState, useEffect } from 'react';

const styles: Record<string, React.CSSProperties> = {
  container: {
    padding: '16px',
    borderRadius: '12px',
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid rgba(255,255,255,0.1)',
    fontFamily: 'system-ui, sans-serif',
    minWidth: '320px',
    maxWidth: '600px'
  },
  disconnected: {
    textAlign: 'center',
    padding: '32px 16px',
    color: '#9ca3af'
  },
  disconnectedIcon: { fontSize: '48px', marginBottom: '12px' },
  disconnectedTitle: { margin: '0 0 8px', fontSize: '18px', color: '#fff' },
  disconnectedText: { margin: 0, fontSize: '14px' },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '16px'
  },
  headerLeft: { display: 'flex', alignItems: 'center', gap: '12px' },
  headerRight: { display: 'flex', gap: '8px' },
  title: { margin: 0, fontSize: '18px', fontWeight: 600, color: '#fff' },
  stateBadge: {
    padding: '4px 10px',
    borderRadius: '20px',
    fontSize: '11px',
    fontWeight: 600,
    border: '1px solid',
    textTransform: 'uppercase',
    letterSpacing: '0.5px'
  },
  tareBadge: {
    padding: '2px 8px',
    borderRadius: '12px',
    fontSize: '10px',
    background: '#f59e0b20',
    color: '#f59e0b',
    fontWeight: 600
  },
  stationaryBadge: {
    padding: '2px 8px',
    borderRadius: '12px',
    fontSize: '10px',
    background: '#10b98120',
    color: '#10b981',
    fontWeight: 600
  },
  metricsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))',
    gap: '10px',
    marginBottom: '16px'
  },
  metricCard: {
    padding: '10px 12px',
    borderRadius: '8px',
    background: 'rgba(255,255,255,0.05)',
    border: '1px solid rgba(255,255,255,0.05)',
    textAlign: 'center'
  },
  metricLabel: { fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' },
  metricValue: { fontSize: '16px', fontWeight: 600 },
  boardContainer: { marginBottom: '16px' },
  sectionTitle: { margin: '0 0 10px', fontSize: '13px', fontWeight: 600, color: '#e5e7eb' },
  board: {
    width: '100%',
    aspectRatio: '1',
    maxWidth: '200px',
    margin: '0 auto',
    borderRadius: '12px',
    background: 'linear-gradient(135deg, rgba(59,130,246,0.1), rgba(16,185,129,0.1))',
    border: '1px solid rgba(255,255,255,0.1)',
    position: 'relative',
    overflow: 'hidden',
    transformStyle: 'preserve-3d',
    transition: 'transform 0.1s ease-out'
  },
  boardAxes: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  axis: {
    position: 'absolute',
    padding: '2px 8px',
    borderRadius: '4px',
    fontSize: '11px',
    fontWeight: 600,
    color: '#fff',
    textShadow: '0 1px 2px rgba(0,0,0,0.5)'
  },
  axisX: { background: '#ef4444', top: '10px', left: '50%', transform: 'translateX(-50%)' },
  axisY: { background: '#10b981', bottom: '10px', left: '50%', transform: 'translateX(-50%)' },
  axisZ: { background: '#3b82f6', top: '50%', right: '10px', transform: 'translateY(-50%)' },
  graphsContainer: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '16px',
    marginBottom: '16px'
  },
  graphPanel: {
    background: 'rgba(255,255,255,0.02)',
    borderRadius: '8px',
    padding: '12px',
    border: '1px solid rgba(255,255,255,0.05)'
  },
  canvas: {
    width: '100%',
    height: '120px',
    display: 'block',
    borderRadius: '4px',
    background: 'rgba(0,0,0,0.2)'
  },
  graphLegend: {
    display: 'flex',
    justifyContent: 'center',
    gap: '16px',
    marginTop: '8px',
    fontSize: '11px'
  },
  legendDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    display: 'inline-block',
    marginRight: '4px',
    verticalAlign: 'middle'
  },
  details: {
    marginBottom: '16px',
    background: 'rgba(255,255,255,0.02)',
    borderRadius: '8px',
    border: '1px solid rgba(255,255,255,0.05)'
  },
  detailsSummary: {
    padding: '10px 12px',
    cursor: 'pointer',
    fontSize: '12px',
    color: '#9ca3af',
    fontWeight: 500,
    userSelect: 'none',
    listStyle: 'none'
  },
  detailsGrid: {
    padding: '0 12px 12px',
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '8px',
    fontSize: '12px'
  },
  detailRow: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '4px 0',
    borderBottom: '1px solid rgba(255,255,255,0.03)'
  },
  actions: {
    display: 'flex',
    gap: '8px',
    flexWrap: 'wrap'
  },
  calibrateButton: {
    padding: '10px 16px',
    borderRadius: '8px',
    border: 'none',
    background: 'linear-gradient(135deg, #f59e0b, #f97316)',
    color: '#fff',
    fontWeight: 600,
    fontSize: '13px',
    cursor: 'pointer',
    transition: 'opacity 0.2s'
  },
  resetButton: {
    padding: '10px 16px',
    borderRadius: '8px',
    border: '1px solid rgba(255,255,255,0.2)',
    background: 'transparent',
    color: '#fff',
    fontWeight: 500,
    fontSize: '13px',
    cursor: 'pointer'
  }
};

export default IMUDebugPanel;