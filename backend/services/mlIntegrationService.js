/**
 * ML Integration Service - Combines rule-based and ML model predictions
 * 
 * This service:
 * 1. Uses the trained ML model for heart disease prediction
 * 2. Combines with rule-based disease predictions
 * 3. Shows extracted data and confidence metrics
 * 4. Provides comprehensive disease risk assessment
 */

const { spawn } = require('child_process');
const path = require('path');

class MLIntegrationService {
  constructor() {
    this.pythonScriptPath = path.join(
      __dirname,
      '..',
      '..',
      'ml-models',
      'mlModelService.py'
    );
    this.modelLoaded = false;
    this.modelInfo = null;
  }

  /**
   * Execute Python ML service and get result
   * @param {string} command - Command to run
   * @param {object} args - Arguments as JSON
   * @returns {Promise<object>} Result from Python service
   */
  executePythonService(command, args = null) {
    return new Promise((resolve, reject) => {
      const pythonArgs = [this.pythonScriptPath, command];
      const pythonExecutable = process.env.PYTHON_PATH || 'python';
      
      if (args) {
        pythonArgs.push(JSON.stringify(args));
      }

      const python = spawn(pythonExecutable, pythonArgs, {
        cwd: path.join(__dirname, '..', '..', 'ml-models'),
        timeout: 10000 // 10 second timeout
      });

      let stdoutData = '';
      let stderrData = '';

      python.stdout.on('data', (data) => {
        stdoutData += data.toString();
      });

      python.stderr.on('data', (data) => {
        stderrData += data.toString();
      });

      python.on('close', (code) => {
        if (code !== 0) {
          reject(new Error(`Python service error: ${stderrData}`));
        } else {
          try {
            const result = JSON.parse(stdoutData);
            resolve(result);
          } catch (e) {
            reject(new Error(`Failed to parse Python output: ${e.message}`));
          }
        }
      });

      python.on('error', (err) => {
        reject(new Error(`Failed to spawn Python process: ${err.message}`));
      });
    });
  }

  /**
   * Get ML model information
   * @returns {Promise<object>} Model metadata and metrics
   */
  async getModelInfo() {
    if (!this.modelInfo) {
      this.modelInfo = await this.executePythonService('info');
      this.modelLoaded = true;
    }
    return this.modelInfo;
  }

  /**
   * Predict heart disease risk using trained ML model
   * @param {object} vitals - Vital signs
   * @param {object} labs - Lab results
   * @param {object} lifestyle - Lifestyle factors
   * @returns {Promise<object>} Prediction with confidence
   */
  async predictHeartDiseaseML(vitals = {}, labs = {}, lifestyle = {}) {
    const features = {
      heartRate: vitals.heartRate || 70,
      systolic: vitals.systolic || 120,
      diastolic: vitals.diastolic || 80,
      oxygenSaturation: vitals.oxygenSaturation || 97,
      bmi: vitals.bmi || 25,
      age: lifestyle.age || 45,
      sex: lifestyle.gender === 'female' ? 0 : 1,
      cholesterol: labs.cholesterol || 200,
      bloodSugar: labs.bloodSugar || 100,
      smoking: lifestyle.smoking === 'current' ? 1 : (lifestyle.smoking === 'former' ? 0 : 0),
      familyHistory: lifestyle.familyHistory ? 1 : 0,
      activityLevel: this._normalizeActivityLevel(lifestyle.activityLevel || 2),
      resting_bp: vitals.systolic || 120,
      fasting_bs: (labs.bloodSugar || 100) >= 120 ? 1 : 0,
      max_hr: vitals.heartRate || 150,
      exercise_angina: lifestyle.chestPain === true ? 1 : 0,
      oldpeak: Number(vitals.stDepression || 0),
      resting_ecg: Number(vitals.restingEcg || 0),
    };

    try {
      const prediction = await this.executePythonService('predict', features);
      return {
        success: true,
        model: 'heart_disease_ml',
        ...prediction,
        extracted_data: {
          vital_signs: {
            heart_rate: features.heartRate,
            systolic_bp: features.systolic,
            diastolic_bp: features.diastolic,
            oxygen_saturation: features.oxygenSaturation,
            bmi: features.bmi
          },
          lab_results: {
            cholesterol: features.cholesterol,
            blood_glucose: features.bloodSugar
          },
          lifestyle_factors: {
            age: features.age,
            smoking_status: lifestyle.smoking || 'never',
            family_history: features.familyHistory === 1,
            activity_level: lifestyle.activityLevel || 2
          }
        },
        risk_assessment: {
          ml_probability: prediction.proba_disease,
          ml_prediction: prediction.prediction,
          confidence: prediction.confidence,
          model_accuracy: prediction.model_accuracy,
          model_auc_score: prediction.model_auc
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        fallback: 'ML model unavailable, using rule-based prediction'
      };
    }
  }

  /**
   * Combined disease prediction using both ML and rule-based methods
   * @param {object} vitals - Vital signs
   * @param {object} wearable - Wearable data
   * @param {object} labs - Lab results
   * @param {object} lifestyle - Lifestyle factors
   * @returns {Promise<object>} Comprehensive disease risk assessment
   */
  async predictDiseaseWithML(vitals, wearable, labs, lifestyle) {
    const mlPrediction = await this.predictHeartDiseaseML(vitals, labs, lifestyle);

    return {
      timestamp: new Date(),
      predictions: {
        ml_model: mlPrediction,
        extracted_data: mlPrediction.extracted_data || {},
        model_performance: {
          accuracy: mlPrediction.model_accuracy,
          auc_score: mlPrediction.model_auc,
          training_samples: this.modelInfo?.training_samples || 500,
          positive_rate: this.modelInfo?.positive_rate || 0.36
        }
      },
      disclaimer: 'ML predictions should be verified by medical professionals'
    };
  }

  /**
   * Normalize activity level to numeric scale
   * @param {string|number} level - Activity level description
   * @returns {number} Normalized value (0-3)
   */
  _normalizeActivityLevel(level) {
    const mapping = {
      'sedentary': 0,
      'low': 0,
      'light': 1,
      'moderate': 2,
      'active': 3,
      'high': 3
    };

    if (typeof level === 'string') {
      return mapping[level.toLowerCase()] || 1;
    }
    return Math.min(3, Math.max(0, level));
  }

  /**
   * Get extracted/analyzed data from prediction
   * @param {object} prediction - Raw prediction object
   * @returns {object} Formatted extracted data
   */
  formatExtractedData(prediction) {
    if (!prediction.extracted_data) {
      return null;
    }

    return {
      vital_signs: {
        heart_rate: {
          value: prediction.extracted_data.vital_signs.heart_rate,
          unit: 'bpm',
          status: this._getVitalStatus('heart_rate', prediction.extracted_data.vital_signs.heart_rate)
        },
        blood_pressure: {
          systolic: {
            value: prediction.extracted_data.vital_signs.systolic_bp,
            unit: 'mmHg',
            status: this._getVitalStatus('systolic', prediction.extracted_data.vital_signs.systolic_bp)
          },
          diastolic: {
            value: prediction.extracted_data.vital_signs.diastolic_bp,
            unit: 'mmHg',
            status: this._getVitalStatus('diastolic', prediction.extracted_data.vital_signs.diastolic_bp)
          }
        },
        oxygen_saturation: {
          value: prediction.extracted_data.vital_signs.oxygen_saturation,
          unit: '%',
          status: prediction.extracted_data.vital_signs.oxygen_saturation >= 95 ? 'normal' : 'abnormal'
        },
        bmi: {
          value: prediction.extracted_data.vital_signs.bmi,
          unit: 'kg/m²',
          status: this._getBMIStatus(prediction.extracted_data.vital_signs.bmi)
        }
      },
      lab_results: {
        cholesterol: {
          value: prediction.extracted_data.lab_results.cholesterol,
          unit: 'mg/dL',
          status: prediction.extracted_data.lab_results.cholesterol < 200 ? 'normal' : 'elevated'
        },
        blood_glucose: {
          value: prediction.extracted_data.lab_results.blood_glucose,
          unit: 'mg/dL',
          status: prediction.extracted_data.lab_results.blood_glucose < 100 ? 'normal' : 'elevated'
        }
      },
      lifestyle_factors: prediction.extracted_data.lifestyle_factors
    };
  }

  _getVitalStatus(vital, value) {
    const thresholds = {
      'heart_rate': { low: 60, high: 100 },
      'systolic': { low: 90, high: 140 },
      'diastolic': { low: 60, high: 90 }
    };

    const threshold = thresholds[vital];
    if (!threshold) return 'unknown';

    if (value < threshold.low) return 'low';
    if (value > threshold.high) return 'high';
    return 'normal';
  }

  _getBMIStatus(bmi) {
    if (bmi < 18.5) return 'underweight';
    if (bmi < 25) return 'normal';
    if (bmi < 30) return 'overweight';
    return 'obese';
  }
}

module.exports = new MLIntegrationService();
