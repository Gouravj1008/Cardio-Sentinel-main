/**
 * Model Status Service
 * Tracks availability and metadata of ML models
 */

const fs = require('fs');
const path = require('path');

// Model paths
const LIVE_FUTURE_MODEL_PATH = path.join(__dirname, '..', '..', 'ml-models', 'models', 'artifacts', 'future_disease_live_model.joblib');
const LIVE_MODEL_METADATA_PATH = path.join(__dirname, '..', '..', 'ml-models', 'models', 'artifacts', 'future_disease_live_model.json');
const LIGHTWEIGHT_MODEL_PATH = path.join(__dirname, '..', 'cardio_sentinel_ai.joblib');

// Global state tracker
let modelLoadState = {
  liveModel: {
    loaded: false,
    lastCheckTime: null,
    lastLoadError: null,
    loadAttempts: 0
  }
};

/**
 * Check if live future disease model file exists
 */
function isLiveModelPresent() {
  return fs.existsSync(LIVE_FUTURE_MODEL_PATH);
}

/**
 * Get file metadata for live model
 */
function getLiveModelMetadata() {
  if (!isLiveModelPresent()) {
    return null;
  }

  try {
    const stats = fs.statSync(LIVE_FUTURE_MODEL_PATH);
    return {
      path: LIVE_FUTURE_MODEL_PATH,
      sizeBytes: stats.size,
      sizeLabel: formatBytes(stats.size),
      createdAt: stats.birthtime,
      lastModified: stats.mtime,
      exists: true
    };
  } catch (error) {
    return null;
  }
}

/**
 * Get training metrics if available
 */
function getLiveModelMetrics() {
  if (!fs.existsSync(LIVE_MODEL_METADATA_PATH)) {
    return null;
  }

  try {
    const raw = fs.readFileSync(LIVE_MODEL_METADATA_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    const stats = fs.statSync(LIVE_MODEL_METADATA_PATH);
    return normalizeLiveModelMetrics(parsed, stats);
  } catch (error) {
    console.warn('⚠️  Could not parse live model metadata:', error.message);
    return null;
  }
}

function normalizeMetricNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function normalizeLiveModelMetrics(rawMetrics, metadataStats = null) {
  if (!rawMetrics || typeof rawMetrics !== 'object') {
    return null;
  }

  const cvMetrics = rawMetrics.cv || {};
  const validationMetrics = rawMetrics.validation || {};
  const testMetrics = rawMetrics.test || {};
  const features = Array.isArray(rawMetrics.features)
    ? rawMetrics.features
    : Array.isArray(rawMetrics.feature_columns)
      ? rawMetrics.feature_columns
      : [];

  return {
    modelType: rawMetrics.model_type || rawMetrics.modelType || null,
    threshold: normalizeMetricNumber(rawMetrics.threshold),
    trainingRows: Number.isFinite(rawMetrics.rows) ? rawMetrics.rows : null,
    positiveClassRatio: normalizeMetricNumber(rawMetrics.positive_ratio ?? rawMetrics.positive_class_ratio),
    featureCount: Number.isFinite(rawMetrics.feature_count)
      ? rawMetrics.feature_count
      : (features.length || null),
    features,
    sourceBreakdown: rawMetrics.source_breakdown || null,
    strategy: rawMetrics.strategy || null,
    syntheticDataUsed: typeof rawMetrics.synthetic_data_used === 'boolean'
      ? rawMetrics.synthetic_data_used
      : (typeof rawMetrics.syntheticDataUsed === 'boolean' ? rawMetrics.syntheticDataUsed : null),
    validation: {
      rocAuc: normalizeMetricNumber(validationMetrics.roc_auc ?? cvMetrics.val_roc_auc),
      averagePrecision: normalizeMetricNumber(validationMetrics.average_precision ?? cvMetrics.val_average_precision),
      thresholdF1: normalizeMetricNumber(validationMetrics.threshold_f1 ?? cvMetrics.val_threshold_f1),
    },
    test: {
      accuracy: normalizeMetricNumber(testMetrics.accuracy ?? rawMetrics.testing_accuracy),
      precision: normalizeMetricNumber(testMetrics.precision ?? rawMetrics.precision),
      recall: normalizeMetricNumber(testMetrics.recall ?? rawMetrics.recall),
      f1Score: normalizeMetricNumber(testMetrics.f1 ?? rawMetrics.f1_score),
      rocAuc: normalizeMetricNumber(testMetrics.roc_auc ?? rawMetrics.roc_auc),
      averagePrecision: normalizeMetricNumber(testMetrics.average_precision ?? rawMetrics.average_precision),
    },
    crossValidation: {
      accuracy: normalizeMetricNumber(cvMetrics.cv_accuracy ?? rawMetrics.training_accuracy),
      precision: normalizeMetricNumber(cvMetrics.cv_precision),
      recall: normalizeMetricNumber(cvMetrics.cv_recall),
      f1Score: normalizeMetricNumber(cvMetrics.cv_f1),
      rocAuc: normalizeMetricNumber(cvMetrics.cv_roc_auc),
      averagePrecision: normalizeMetricNumber(cvMetrics.cv_average_precision),
    },
    candidates: rawMetrics.candidates || {},
    lastTrainedAt: rawMetrics.timestamp
      || rawMetrics.last_trained_at
      || (metadataStats?.mtime instanceof Date ? metadataStats.mtime.toISOString() : null),
  };
}

/**
 * Get lightweight model status (existing baseline model)
 */
function getLightweightModelStatus() {
  if (!fs.existsSync(LIGHTWEIGHT_MODEL_PATH)) {
    return {
      present: false,
      path: LIGHTWEIGHT_MODEL_PATH
    };
  }

  try {
    const stats = fs.statSync(LIGHTWEIGHT_MODEL_PATH);
    return {
      present: true,
      path: LIGHTWEIGHT_MODEL_PATH,
      sizeBytes: stats.size,
      sizeLabel: formatBytes(stats.size),
      lastModified: stats.mtime
    };
  } catch (error) {
    return {
      present: false,
      path: LIGHTWEIGHT_MODEL_PATH,
      error: error.message
    };
  }
}

/**
 * Full model status report
 */
function getFullModelStatus() {
  const liveModelPresent = isLiveModelPresent();
  const liveMetadata = getLiveModelMetadata();
  const liveMetrics = getLiveModelMetrics();
  const lightweightStatus = getLightweightModelStatus();

  return {
    timestamp: new Date().toISOString(),
    liveModel: {
      present: liveModelPresent,
      loaded: modelLoadState.liveModel.loaded && liveModelPresent,
      metadata: liveMetadata,
      metrics: liveMetrics,
      lastCheckTime: modelLoadState.liveModel.lastCheckTime,
      loadAttempts: modelLoadState.liveModel.loadAttempts,
      lastError: modelLoadState.liveModel.lastLoadError
    },
    legacyModel: lightweightStatus,
    readiness: {
      mlEnhancedPredictions: liveModelPresent ? 'enabled' : 'disabled',
      fallbackAvailable: lightweightStatus.present,
      ruleBasedPredictions: 'always_available'
    }
  };
}

/**
 * Update model load state
 */
function updateModelLoadState(modelName, loaded, error = null) {
  if (modelName === 'live') {
    modelLoadState.liveModel.loaded = loaded;
    modelLoadState.liveModel.lastCheckTime = new Date().toISOString();
    if (error) {
      modelLoadState.liveModel.lastLoadError = error.message || String(error);
    } else {
      modelLoadState.liveModel.lastLoadError = null;
    }
    modelLoadState.liveModel.loadAttempts++;
  }
}

/**
 * Format bytes to human readable
 */
function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value.toFixed(unitIndex === 0 ? 0 : 2)} ${units[unitIndex]}`;
}

/**
 * Reset model load state (useful after restart)
 */
function resetModelState() {
  modelLoadState = {
    liveModel: {
      loaded: false,
      lastCheckTime: null,
      lastLoadError: null,
      loadAttempts: 0
    }
  };
}

module.exports = {
  isLiveModelPresent,
  getLiveModelMetadata,
  getLiveModelMetrics,
  getLightweightModelStatus,
  getFullModelStatus,
  updateModelLoadState,
  resetModelState,
  formatBytes
};
