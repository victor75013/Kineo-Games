/**
 * Codes d'erreur standardisés avec métadonnées
 * Utilisés pour i18n, logging structuré, monitoring
 */

import type { ErrorCode } from '../types/ble.js';

/** Métadonnées par code d'erreur */
export interface ErrorCodeMetadata {
  readonly code: ErrorCode;
  readonly category: 'browser' | 'permission' | 'scan' | 'connection' | 'gatt' | 'data' | 'reconnection' | 'internal';
  readonly severity: 'info' | 'warning' | 'error' | 'critical';
  readonly defaultUserMessage: string;
  readonly defaultRecoverable: boolean;
  readonly suggestedActions: readonly string[];
  readonly docsUrl?: string;
}

/** Registre des codes d'erreur */
export const ERROR_CODE_REGISTRY: Readonly<Record<ErrorCode, ErrorCodeMetadata>> = {
  UNSUPPORTED_BROWSER: {
    code: 'UNSUPPORTED_BROWSER',
    category: 'browser',
    severity: 'critical',
    defaultUserMessage: 'Votre navigateur ne supporte pas Web Bluetooth. Utilisez Chrome, Edge ou Opera.',
    defaultRecoverable: false,
    suggestedActions: ['Changer de navigateur', 'Mettre à jour le navigateur', 'Utiliser l\'application native'],
    docsUrl: 'https://developer.mozilla.org/en-US/docs/Web/API/Web_Bluetooth_API'
  },

  PERMISSION_DENIED: {
    code: 'PERMISSION_DENIED',
    category: 'permission',
    severity: 'error',
    defaultUserMessage: 'Accès Bluetooth refusé. Autorisez dans les paramètres du navigateur.',
    defaultRecoverable: true,
    suggestedActions: ['Autoriser dans la popup', 'Vérifier paramètres site', 'Réessayer après autorisation'],
    docsUrl: 'https://web.dev/bluetooth/'
  },

  DEVICE_NOT_FOUND: {
    code: 'DEVICE_NOT_FOUND',
    category: 'scan',
    severity: 'warning',
    defaultUserMessage: 'Aucun appareil IMU compatible trouvé. Vérifiez l\'appareil et la portée.',
    defaultRecoverable: true,
    suggestedActions: ['Allumer l\'appareil', 'Approcher l\'appareil', 'Vérifier mode pairing', 'Réessayer le scan']
  },

  SCAN_FAILED: {
    code: 'SCAN_FAILED',
    category: 'scan',
    severity: 'error',
    defaultUserMessage: 'Échec du scan Bluetooth. Vérifiez que le Bluetooth est activé.',
    defaultRecoverable: true,
    suggestedActions: ['Activer Bluetooth système', 'Redémarrer Bluetooth', 'Réessayer', 'Vérifier permissions OS']
  },

  SCAN_TIMEOUT: {
    code: 'SCAN_TIMEOUT',
    category: 'scan',
    severity: 'warning',
    defaultUserMessage: 'Aucun appareil détecté. Approchez l\'appareil et réessayez.',
    defaultRecoverable: true,
    suggestedActions: ['Approcher l\'appareil', 'Augmenter durée scan', 'Vérifier alimentation appareil']
  },

  CONNECTION_FAILED: {
    code: 'CONNECTION_FAILED',
    category: 'connection',
    severity: 'error',
    defaultUserMessage: 'Impossible de se connecter. Réessayez ou redémarrez l\'appareil.',
    defaultRecoverable: true,
    suggestedActions: ['Réessayer', 'Redémarrer appareil', 'Vérifier distance', 'Oublier appareil dans OS']
  },

  CONNECTION_TIMEOUT: {
    code: 'CONNECTION_TIMEOUT',
    category: 'connection',
    severity: 'warning',
    defaultUserMessage: 'Connexion expirée. L\'appareil est peut-être trop loin ou occupé.',
    defaultRecoverable: true,
    suggestedActions: ['Approcher l\'appareil', 'Augmenter timeout', 'Réessayer', 'Redémarrer appareil']
  },

  GATT_DISCONNECTED: {
    code: 'GATT_DISCONNECTED',
    category: 'gatt',
    severity: 'warning',
    defaultUserMessage: 'Connexion perdue. Tentative de reconnexion automatique...',
    defaultRecoverable: true,
    suggestedActions: ['Attendre reconnexion auto', 'Réessayer manuellement', 'Vérifier batterie appareil']
  },

  SERVICE_DISCOVERY_FAILED: {
    code: 'SERVICE_DISCOVERY_FAILED',
    category: 'gatt',
    severity: 'error',
    defaultUserMessage: 'Service IMU non trouvé. Vérifiez la compatibilité de l\'appareil.',
    defaultRecoverable: true,
    suggestedActions: ['Vérifier firmware appareil', 'Tester avec app constructeur', 'Contacter support']
  },

  CHARACTERISTIC_CONFIG_FAILED: {
    code: 'CHARACTERISTIC_CONFIG_FAILED',
    category: 'gatt',
    severity: 'error',
    defaultUserMessage: 'Impossible de configurer les caractéristiques. Fonctionnalités limitées.',
    defaultRecoverable: true,
    suggestedActions: ['Réessayer connexion', 'Redémarrer appareil', 'Vérifier firmware']
  },

  NOTIFICATION_START_FAILED: {
    code: 'NOTIFICATION_START_FAILED',
    category: 'gatt',
    severity: 'error',
    defaultUserMessage: 'Impossible d\'activer les notifications temps réel.',
    defaultRecoverable: true,
    suggestedActions: ['Réessayer', 'Vérifier permissions', 'Redémarrer appareil']
  },

  READ_VALUE_FAILED: {
    code: 'READ_VALUE_FAILED',
    category: 'gatt',
    severity: 'warning',
    defaultUserMessage: 'Lecture valeur initiale échouée (non bloquant).',
    defaultRecoverable: true,
    suggestedActions: ['Ignorer (non critique)', 'Réessayer', 'Vérifier caractéristique']
  },

  INVALID_DATA_FORMAT: {
    code: 'INVALID_DATA_FORMAT',
    category: 'data',
    severity: 'warning',
    defaultUserMessage: 'Format de données inattendu. Mise à jour firmware nécessaire ?',
    defaultRecoverable: true,
    suggestedActions: ['Mettre à jour firmware', 'Vérifier configuration', 'Contacter support']
  },

  RECONNECTION_EXHAUSTED: {
    code: 'RECONNECTION_EXHAUSTED',
    category: 'reconnection',
    severity: 'critical',
    defaultUserMessage: 'Reconnexion impossible après plusieurs tentatives. Intervention requise.',
    defaultRecoverable: false,
    suggestedActions: ['Vérifier appareil', 'Redémarrer appareil', 'Réessayer manuellement', 'Contacter support']
  },

  INTERNAL_ERROR: {
    code: 'INTERNAL_ERROR',
    category: 'internal',
    severity: 'critical',
    defaultUserMessage: 'Erreur inattendue. Veuillez réessayer.',
    defaultRecoverable: false,
    suggestedActions: ['Réessayer', 'Recharger page', 'Signaler le bug', 'Contacter support']
  }
} as const;

/** Récupère les métadonnées d'un code */
export function getErrorMetadata(code: ErrorCode): ErrorCodeMetadata {
  return ERROR_CODE_REGISTRY[code];
}

/** Vérifie si un code est critique */
export function isCriticalError(code: ErrorCode): boolean {
  return ERROR_CODE_REGISTRY[code].severity === 'critical';
}

/** Vérifie si un code est récupérable par défaut */
export function isDefaultRecoverable(code: ErrorCode): boolean {
  return ERROR_CODE_REGISTRY[code].defaultRecoverable;
}

/** Obtient les actions suggérées pour un code */
export function getSuggestedActions(code: ErrorCode): readonly string[] {
  return ERROR_CODE_REGISTRY[code].suggestedActions;
}

/** Catégories pour regroupement dans monitoring */
export const ERROR_CATEGORIES = [
  'browser',
  'permission',
  'scan',
  'connection',
  'gatt',
  'data',
  'reconnection',
  'internal'
] as const;

export type ErrorCategory = typeof ERROR_CATEGORIES[number];