#!/usr/bin/env python3
"""
Advanced ML Prediction Service
- Multiple algorithms: Random Forest, XGBoost, Neural Network, SVM, Gradient Boosting
- Ensemble voting
- Confidence scoring
- Risk stratification
"""

import numpy as np
import pandas as pd
import json
import joblib
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier, VotingClassifier
from sklearn.svm import SVC
from sklearn.preprocessing import StandardScaler
from sklearn.neural_network import MLPClassifier
import xgboost as xgb
import warnings
warnings.filterwarnings('ignore')
import os
import sys
from pathlib import Path

class PredictionEngine:
    def __init__(self, model_path=None):
        """Initialize prediction engine with trained models"""
        self.models = {}
        self.scaler = StandardScaler()
        self.feature_names = [
            'heartRate', 'systolic', 'diastolic', 'oxygenSaturation', 
            'bmi', 'age', 'cholesterol', 'bloodSugar', 'smoking', 
            'familyHistory', 'activityLevel', 'temperature', 'aqi', 
            'stressLevel', 'sleepQuality'
        ]
        self.base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        self.model_path = model_path or os.path.join(self.base_dir, 'ml-models', 'models', 'artifacts', 'heart_disease_framingham.joblib')
        self._load_models()
    
    def _load_models(self):
        """Load pre-trained models or initialize new ones"""
        try:
            if os.path.exists(self.model_path):
                artifact = joblib.load(self.model_path)
                self.models = artifact.get('eval_models', {})
                self.ensemble_model = artifact.get('model')
                self.scaler = artifact.get('scaler', StandardScaler())
                print(f"✓ Loaded trained ML ensemble and scaler from {self.model_path}")
            else:
                self.ensemble_model = None
                self._initialize_ensemble_models()
        except Exception as e:
            print(f"⚠ Could not load model: {e}")
            self.ensemble_model = None
            self._initialize_ensemble_models()
    
    def _initialize_ensemble_models(self):
        """Initialize multiple ML models for ensemble"""
        self.models = {
            'rf': RandomForestClassifier(n_estimators=200, max_depth=10, random_state=42),
            'xgb': xgb.XGBClassifier(n_estimators=100, max_depth=5, random_state=42),
            'svm': SVC(kernel='rbf', probability=True, random_state=42),
            'gb': GradientBoostingClassifier(n_estimators=100, max_depth=5, random_state=42),
            'nn': MLPClassifier(hidden_layer_sizes=(100, 50), max_iter=1000, random_state=42)
        }
        print("✓ Initialized ensemble models")
    
    def prepare_features(self, patient_data):
        """
        Prepare and normalize features from aggregated patient data
        
        Args:
            patient_data (dict): Combined patient data including vitals, lifestyle, environmental
        
        Returns:
            np.array: Prepared feature vector
        """
        features = []
        
        # Vital signs
        features.append(patient_data.get('heartRate', 70))
        features.append(patient_data.get('systolic', 120))
        features.append(patient_data.get('diastolic', 80))
        features.append(patient_data.get('oxygenSaturation', 98))
        
        # Body metrics
        features.append(patient_data.get('bmi', 24))
        features.append(patient_data.get('age', 50))
        
        # Blood work
        features.append(patient_data.get('cholesterol', 200))
        features.append(patient_data.get('bloodSugar', 100))
        
        # Lifestyle
        features.append(patient_data.get('smoking', 0))
        features.append(patient_data.get('familyHistory', 0))
        features.append(patient_data.get('activityLevel', 2))
        
        # Environmental & Other
        features.append(patient_data.get('temperature', 37))
        features.append(patient_data.get('aqi', 50))
        features.append(patient_data.get('stressLevel', 5))
        features.append(patient_data.get('sleepQuality', 7))
        
        return np.array(features, dtype=float).reshape(1, -1)
    
    def predict_ensemble(self, patient_data):
        """
        Make prediction using ensemble of multiple algorithms
        
        Returns:
            dict: Comprehensive prediction with confidence, risk level, and algorithm breakdown
        """
        features_raw = self.prepare_features(patient_data)
        
        try:
            # Try to scale the features if the scaler is fitted
            features = self.scaler.transform(features_raw)
        except Exception as e:
            # Scaler might not be fitted if loaded fallback
            features = features_raw
            
        predictions = {}
        probabilities = {}
        
        # Get predictions from each individual model to show model breakdown
        for model_name, model in self.models.items():
            try:
                pred = model.predict(features)[0]
                prob = model.predict_proba(features)[0][1]
                predictions[model_name] = int(pred)
                probabilities[model_name] = float(prob)
            except Exception as e:
                print(f"⚠ Model {model_name} error: {e}")
                continue
        
        # Use True Ensemble Model if available, otherwise just average probabilities
        if self.ensemble_model:
            try:
                ensemble_pred = int(self.ensemble_model.predict(features)[0])
                avg_probability = float(self.ensemble_model.predict_proba(features)[0][1])
            except Exception as e:
                # Fallback to manual voting
                if predictions:
                    ensemble_pred = max(set(predictions.values()), key=list(predictions.values()).count)
                    avg_probability = np.mean(list(probabilities.values()))
                else:
                    ensemble_pred = 1
                    avg_probability = 0.5
        else:
            if predictions:
                ensemble_pred = max(set(predictions.values()), key=list(predictions.values()).count)
                avg_probability = float(np.mean(list(probabilities.values())))
            else:
                # Fallback purely random guessing if complete failure
                ensemble_pred = 0
                avg_probability = 0.2
        
        # Risk stratification
        risk_level = self._calculate_risk_level(avg_probability, patient_data)
        
        return {
            'prediction': ensemble_pred,
            'probability': avg_probability,
            'riskLevel': risk_level,
            'confidence': round(abs(avg_probability - 0.5) * 2 * 100, 2),
            'modelBreakdown': {
                'predictions': predictions,
                'probabilities': probabilities,
                'consensusScore': (len([p for p in predictions.values() if p == ensemble_pred]) / len(predictions) * 100) if predictions else 0
            },
            'recommendation': self._generate_recommendation(ensemble_pred, avg_probability, risk_level)
        }
    
    def _calculate_risk_level(self, probability, patient_data):
        """Calculate risk level based on probability and clinical factors"""
        age = patient_data.get('age', 50)
        smoking = patient_data.get('smoking', 0)
        bmi = patient_data.get('bmi', 24)
        family_history = patient_data.get('familyHistory', 0)
        
        # Clinical risk factors
        risk_factors = 0
        if age > 60:
            risk_factors += 1
        if smoking == 1:
            risk_factors += 2
        if bmi > 30:
            risk_factors += 1
        if family_history == 1:
            risk_factors += 1
        
        # Combined score
        clinical_score = (probability * 100) + (risk_factors * 10)
        
        if clinical_score > 80:
            return 'CRITICAL'
        elif clinical_score > 60:
            return 'HIGH'
        elif clinical_score > 40:
            return 'MODERATE'
        else:
            return 'LOW'
    
    def _generate_recommendation(self, prediction, probability, risk_level):
        """Generate medical recommendations based on prediction"""
        if risk_level == 'CRITICAL':
            return "🔴 URGENT: Immediate cardiology consultation recommended. Consider hospitalization."
        elif risk_level == 'HIGH':
            return "🟠 Schedule cardiology appointment within 1 week. Increase monitoring frequency."
        elif risk_level == 'MODERATE':
            return "🟡 Monitor vital signs closely. Schedule general checkup within 2 weeks."
        else:
            return "🟢 Continue current lifestyle. Regular annual checkups recommended."
    
    def calculate_trend(self, historical_predictions):
        """
        Calculate disease risk trend over time
        
        Args:
            historical_predictions (list): List of past predictions
        
        Returns:
            dict: Trend analysis
        """
        if len(historical_predictions) < 2:
            return {'trend': 'INSUFFICIENT_DATA', 'changePercent': 0}
        
        probs = [p.get('probability', 0.5) for p in historical_predictions[-10:]]
        first_prob = probs[0]
        last_prob = probs[-1]
        
        change = ((last_prob - first_prob) / first_prob * 100) if first_prob > 0 else 0
        
        if change > 10:
            trend = 'WORSENING'
        elif change < -10:
            trend = 'IMPROVING'
        else:
            trend = 'STABLE'
        
        return {
            'trend': trend,
            'changePercent': round(change, 2),
            'historicalProbabilities': probs,
            'averageProbability': round(np.mean(probs), 4)
        }
    
    def generate_report(self, patient_data, historical_predictions=None):
        """
        Generate comprehensive prediction report
        
        Returns:
            dict: Full prediction report for doctor/patient
        """
        prediction = self.predict_ensemble(patient_data)
        
        trend_analysis = {}
        if historical_predictions:
            trend_analysis = self.calculate_trend(historical_predictions)
        
        report = {
            'timestamp': pd.Timestamp.now().isoformat(),
            'prediction': prediction,
            'trendAnalysis': trend_analysis,
            'patientData': {
                'vitals': {
                    'heartRate': patient_data.get('heartRate'),
                    'systolic': patient_data.get('systolic'),
                    'diastolic': patient_data.get('diastolic'),
                    'oxygenSaturation': patient_data.get('oxygenSaturation')
                },
                'environment': {
                    'temperature': patient_data.get('temperature'),
                    'aqi': patient_data.get('aqi')
                },
                'clinical': {
                    'age': patient_data.get('age'),
                    'bmi': patient_data.get('bmi'),
                    'cholesterol': patient_data.get('cholesterol')
                }
            },
            'keyFactors': self._identify_key_factors(patient_data),
            'clinicalImplications': self._generate_clinical_implications(prediction, patient_data)
        }
        
        return report
    
    def _identify_key_factors(self, patient_data):
        """Identify which factors most impact the prediction"""
        factors = []
        
        if patient_data.get('age', 0) > 60:
            factors.append('Advanced age')
        if patient_data.get('smoking') == 1:
            factors.append('Smoking status')
        if patient_data.get('bmi', 0) > 30:
            factors.append('Elevated BMI')
        if patient_data.get('cholesterol', 0) > 240:
            factors.append('High cholesterol')
        if patient_data.get('heartRate', 0) > 100:
            factors.append('Elevated heart rate')
        if patient_data.get('familyHistory') == 1:
            factors.append('Family history of heart disease')
        if patient_data.get('aqi', 0) > 100:
            factors.append('Poor air quality')
        if patient_data.get('stressLevel', 0) > 7:
            factors.append('High stress levels')
        
        return factors
    
    def _generate_clinical_implications(self, prediction, patient_data):
        """Generate clinical implications summary"""
        implications = []
        
        if prediction['riskLevel'] in ['HIGH', 'CRITICAL']:
            implications.append('Consider additional cardiac testing (ECG, Troponin, BNP)')
            implications.append('Assess for acute coronary syndrome if symptomatic')
        
        if patient_data.get('aqi', 50) > 150:
            implications.append('Air quality may be contributing to cardiovascular stress')
        
        if patient_data.get('stressLevel', 0) > 7:
            implications.append('Consider stress management intervention')
        
        if patient_data.get('sleepQuality', 0) < 5:
            implications.append('Poor sleep may increase cardiovascular risk')
        
        return implications


def main():
    """Main execution block"""
    engine = PredictionEngine()
    
    # Check if data is piped via stdin
    if not sys.stdin.isatty():
        try:
            input_data = sys.stdin.read()
            if input_data.strip():
                patient_data = json.loads(input_data)
                report = engine.generate_report(patient_data)
                print(json.dumps(report))
                return
        except Exception as e:
            print(json.dumps({"error": str(e)}))
            return

    # Fallback to test data if run directly from terminal without pipe
    test_data = {
        'heartRate': 95,
        'systolic': 155,
        'diastolic': 100,
        'oxygenSaturation': 92,
        'bmi': 30,
        'age': 65,
        'cholesterol': 260,
        'bloodSugar': 140,
        'smoking': 1,
        'familyHistory': 1,
        'activityLevel': 1,
        'temperature': 37.5,
        'aqi': 85,
        'stressLevel': 8,
        'sleepQuality': 5
    }
    
    report = engine.generate_report(test_data)
    print(json.dumps(report, indent=2))
    return report


if __name__ == '__main__':
    main()
