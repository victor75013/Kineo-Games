/**
 * Hiérarchie d'Erreurs BLE Typées
 * Chaque erreur a : code, recoverable, userMessage, context, cause
 */

import type { ErrorCode, BLEError as BLEErrorType, BLEDevice, UUID } from '../types/ble.js';
// BluetoothRequestDeviceFilter is a Web Bluetooth API global type (from lib.dom.d.ts)
interface BluetoothRequestDeviceFilter {
  services?: (string | number)[];
  name?: string;
  namePrefix?: string;
  manufacturerId?: number;
}

// ============================================================================
// Classe de Base
// ============================================================================

/** Erreur BLE de base avec toutes les métadonnées */
export abstract class BLEError extends Error implements BLEErrorType {
  public readonly code: ErrorCode;
  public readonly recoverable: boolean;
  public readonly userMessage: string;
  public readonly timestamp: Date;
  public readonly context: Readonly<Record<string, unknown>>;
  public override readonly cause?: Error;

  constructor(
    code: ErrorCode,
    message: string,
    options: {
      recoverable: boolean;
      userMessage: string;
      context?: Record<string, unknown>;
      cause?: Error;
    }
  ) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.recoverable = options.recoverable;
    this.userMessage = options.userMessage;
    this.timestamp = new Date();
    this.context = options.context ?? {};
    this.cause = options.cause;

    // Maintenir la chaîne de prototypes pour instanceof
    Object.setPrototypeOf(this, new.target.prototype);
  }

  /** Crée une copie avec contexte additionnel */
  public withContext(additionalContext: Record<string, unknown>): this {
    const newError = Object.create(Object.getPrototypeOf(this));
    Object.assign(newError, this);
    newError.context = { ...this.context, ...additionalContext };
    return newError;
  }

  /** Sérialisation pour logging/transport */
  public toJSON(): object {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      recoverable: this.recoverable,
      userMessage: this.userMessage,
      timestamp: this.timestamp.toISOString(),
      context: this.context,
      cause: this.cause?.message,
      stack: this.stack
    };
  }
}

// ============================================================================
// Erreurs Navigateur / Support
// ============================================================================

/** Web Bluetooth API non disponible */
export class UnsupportedBrowserError extends BLEError {
  constructor(cause?: Error) {
    super(
      'UNSUPPORTED_BROWSER',
      'Web Bluetooth API not available in this browser',
      {
        recoverable: false,
        userMessage: 'Votre navigateur ne supporte pas Web Bluetooth. Utilisez Chrome, Edge ou Opera sur Android/Desktop.',
        cause
      }
    );
  }
}

/** Permission refusée par l'utilisateur */
export class PermissionDeniedError extends BLEError {
  constructor(cause?: Error) {
    super(
      'PERMISSION_DENIED',
      'User denied Bluetooth permission',
      {
        recoverable: true,
        userMessage: 'Accès Bluetooth refusé. Autorisez l\'accès dans les paramètres du navigateur.',
        cause
      }
    );
  }
}

// ============================================================================
// Erreurs Scan
// ============================================================================

/** Échec du scan LE */
export class ScanError extends BLEError {
  constructor(
    message: string,
    options: { recoverable?: boolean; cause?: Error; context?: Record<string, unknown> } = {}
  ) {
    super(
      'SCAN_FAILED',
      message,
      {
        recoverable: options.recoverable ?? true,
        userMessage: 'Échec du scan Bluetooth. Vérifiez que le Bluetooth est activé.',
        cause: options.cause,
        context: options.context
      }
    );
  }
}

/** Timeout scan */
export class ScanTimeoutError extends BLEError {
  constructor(durationMs: number, cause?: Error) {
    super(
      'SCAN_TIMEOUT',
      `Scan timeout after ${durationMs}ms`,
      {
        recoverable: true,
        userMessage: `Aucun appareil détecté après ${durationMs / 1000}s. Approchez l'appareil et réessayez.`,
        cause,
        context: { durationMs }
      }
    );
  }
}

/** Aucun device trouvé */
export class DeviceNotFoundError extends BLEError {
  constructor(filters?: readonly BluetoothRequestDeviceFilter[], cause?: Error) {
    super(
      'DEVICE_NOT_FOUND',
      'No matching Bluetooth device found',
      {
        recoverable: true,
        userMessage: 'Aucun appareil IMU compatible trouvé. Vérifiez que l\'appareil est allumé et à portée.',
        cause,
        context: { filters }
      }
    );
  }
}

// ============================================================================
// Erreurs Connexion GATT
// ============================================================================

/** Échec connexion GATT */
export class GATTConnectionError extends BLEError {
  constructor(
    message: string,
    options: { deviceId?: string; recoverable?: boolean; cause?: Error; context?: Record<string, unknown> } = {}
  ) {
    super(
      'CONNECTION_FAILED',
      message,
      {
        recoverable: options.recoverable ?? true,
        userMessage: 'Impossible de se connecter à l\'appareil. Réessayez ou redémarrez l\'appareil.',
        cause: options.cause,
        context: { deviceId: options.deviceId, ...options.context }
      }
    );
  }
}

/** Timeout connexion */
export class ConnectionTimeoutError extends BLEError {
  constructor(timeoutMs: number, deviceId?: string, cause?: Error) {
    super(
      'CONNECTION_TIMEOUT',
      `Connection timeout after ${timeoutMs}ms`,
      {
        recoverable: true,
        userMessage: `Connexion expirée (${timeoutMs / 1000}s). L'appareil est peut-être trop loin ou occupé.`,
        cause,
        context: { timeoutMs, deviceId }
      }
    );
  }
}

/** Déconnexion GATT inattendue */
export class GATTDisconnectedError extends BLEError {
  constructor(
    reason: string,
    options: { deviceId?: string; wasClean?: boolean; cause?: Error } = {}
  ) {
    super(
      'GATT_DISCONNECTED',
      `GATT disconnected: ${reason}`,
      {
        recoverable: true,
        userMessage: 'Connexion perdue avec l\'appareil. Tentative de reconnexion automatique...',
        cause: options.cause,
        context: { reason, deviceId: options.deviceId, wasClean: options.wasClean }
      }
    );
  }
}

// ============================================================================
// Erreurs Services / Caractéristiques
// ============================================================================

/** Échec découverte services */
export class ServiceDiscoveryError extends BLEError {
  constructor(
    message: string,
    options: { targetUUID?: UUID; availableServices?: UUID[]; cause?: Error } = {}
  ) {
    super(
      'SERVICE_DISCOVERY_FAILED',
      message,
      {
        recoverable: true,
        userMessage: 'Service IMU non trouvé sur l\'appareil. Vérifiez la compatibilité.',
        cause: options.cause,
        context: { targetUUID: options.targetUUID, availableServices: options.availableServices }
      }
    );
  }
}

/** Échec configuration caractéristique */
export class CharacteristicConfigError extends BLEError {
  constructor(
    characteristicUUID: UUID,
    operation: 'notify' | 'indicate' | 'read' | 'write',
    cause?: Error
  ) {
    super(
      'CHARACTERISTIC_CONFIG_FAILED',
      `Failed to ${operation} characteristic ${characteristicUUID}`,
      {
        recoverable: operation === 'read', // read failures often non-critical
        userMessage: `Impossible de configurer la caractéristique ${characteristicUUID}.`,
        cause,
        context: { characteristicUUID, operation }
      }
    );
  }
}

/** Échec démarrage notifications */
export class NotificationStartError extends BLEError {
  constructor(characteristicUUID: UUID, cause?: Error) {
    super(
      'NOTIFICATION_START_FAILED',
      `Failed to start notifications on ${characteristicUUID}`,
      {
        recoverable: true,
        userMessage: 'Impossible d\'activer les notifications temps réel.',
        cause,
        context: { characteristicUUID }
      }
    );
  }
}

/** Échec lecture valeur */
export class ReadValueError extends BLEError {
  constructor(characteristicUUID: UUID, cause?: Error) {
    super(
      'READ_VALUE_FAILED',
      `Failed to read value from ${characteristicUUID}`,
      {
        recoverable: true,
        userMessage: 'Lecture de la valeur initiale échouée (non bloquant).',
        cause,
        context: { characteristicUUID }
      }
    );
  }
}

// ============================================================================
// Erreurs Données / Format
// ============================================================================

/** Format de données invalide */
export class InvalidDataFormatError extends BLEError {
  constructor(
    message: string,
    options: { format?: string; bytes?: readonly number[]; cause?: Error } = {}
  ) {
    super(
      'INVALID_DATA_FORMAT',
      message,
      {
        recoverable: true,
        userMessage: 'Données reçues dans un format inattendu. Mise à jour du firmware nécessaire ?',
        cause: options.cause,
        context: { format: options.format, byteLength: options.bytes?.length }
      }
    );
  }
}

// ============================================================================
// Erreurs Reconnexion
// ============================================================================

/** Échec reconnexion après épuisement tentatives */
export class ReconnectionExhaustedError extends BLEError {
  constructor(
    attempts: number,
    lastError: BLEError,
    cause?: Error
  ) {
    super(
      'RECONNECTION_EXHAUSTED',
      `Reconnection failed after ${attempts} attempts`,
      {
        recoverable: false, // Nécessite intervention utilisateur
        userMessage: `Reconnexion impossible après ${attempts} tentatives. Vérifiez l'appareil et réessayez manuellement.`,
        cause,
        context: { attempts, lastErrorCode: lastError.code, lastErrorMessage: lastError.message }
      }
    );
  }
}

// ============================================================================
// Erreur Interne / Inattendue
// ============================================================================

/** Erreur interne non catégorisée */
export class InternalBLEError extends BLEError {
  constructor(message: string, cause?: Error, context?: Record<string, unknown>) {
    super(
      'INTERNAL_ERROR',
      message,
      {
        recoverable: false,
        userMessage: 'Une erreur inattendue s\'est produite. Veuillez réessayer.',
        cause,
        context
      }
    );
  }
}

// ============================================================================
// Factory & Utilitaires
// ============================================================================

/** Mappe une erreur DOM/Bluetooth vers erreur typée */
export function mapDOMError(error: Error, context?: Record<string, unknown>): BLEError {
  const name = error.name;
  const message = error.message;

  switch (name) {
    case 'NotAllowedError':
      return new PermissionDeniedError(error);
    case 'NotFoundError':
      return new DeviceNotFoundError(undefined, error);
    case 'NetworkError':
      return new GATTConnectionError(message, { cause: error, context });
    case 'SecurityError':
      return new GATTConnectionError(message, { recoverable: false, cause: error, context });
    case 'AbortError':
      return new InternalBLEError('Operation aborted', error, context);
    case 'InvalidStateError':
      return new GATTConnectionError(message, { cause: error, context });
    default:
      return new InternalBLEError(message, error, context);
  }
}

/** Vérifie si une erreur est une BLEError typée */
export function isBLEError(error: unknown): error is BLEError {
  return error instanceof BLEError;
}

/** Extrait le code d'erreur si disponible */
export function getErrorCode(error: unknown): ErrorCode | null {
  if (isBLEError(error)) return error.code;
  if (error instanceof DOMException) {
    switch (error.name) {
      case 'NotAllowedError': return 'PERMISSION_DENIED';
      case 'NotFoundError': return 'DEVICE_NOT_FOUND';
      case 'NetworkError': return 'CONNECTION_FAILED';
      case 'SecurityError': return 'CONNECTION_FAILED';
      case 'AbortError': return 'INTERNAL_ERROR';
      case 'InvalidStateError': return 'CONNECTION_FAILED';
    }
  }
  return null;
}

/** Vérifie si une erreur est récupérable */
export function isRecoverable(error: unknown): boolean {
  if (isBLEError(error)) return error.recoverable;
  const code = getErrorCode(error);
  return code !== 'UNSUPPORTED_BROWSER' && code !== 'INTERNAL_ERROR' && code !== 'RECONNECTION_EXHAUSTED';
}