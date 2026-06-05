"""ML Model Service for disease prediction using trained heart disease model."""

import json
import joblib
import os
import sys

class MLModelPredictor:
    """Service to load and use trained ML models for disease prediction."""
    
    def __init__(self, model_path=None):
        """Initialize the predictor with trained model."""
        if model_path is None:
            artifacts_dir = os.path.join(os.path.dirname(__file__), 'models', 'artifacts')
            low_space_mode = os.getenv('LOW_SPACE_MODEL', '').lower() in {'1', 'true', 'yes'}
            if low_space_mode:
                preferred_models = [
                    os.path.join(artifacts_dir, 'heart_low_space_model.joblib'),
                    os.path.join(artifacts_dir, 'heart_94_percent_model.joblib'),
                    os.path.join(artifacts_dir, 'future_disease_live_model.joblib'),
                    os.path.join(artifacts_dir, 'heart_disease_framingham.joblib'),
                ]
            else:
                preferred_models = [
                    os.path.join(artifacts_dir, 'heart_94_percent_model.joblib'),
                    os.path.join(artifacts_dir, 'heart_low_space_model.joblib'),
                    os.path.join(artifacts_dir, 'future_disease_live_model.joblib'),
                    os.path.join(artifacts_dir, 'heart_disease_framingham.joblib'),
                ]
            model_path = next((path for path in preferred_models if os.path.exists(path)), preferred_models[-1])
        
        self.model_path = model_path
        self.artifact = None
        self.model = None
        self.features = None
        self.metrics = None
        self.threshold = None
        
        self._load_model()
    
    def _load_model(self):
        """Load model artifact from disk."""
        if not os.path.exists(self.model_path):
            raise FileNotFoundError(f"Model not found at {self.model_path}")
        
        self.artifact = joblib.load(self.model_path)
        self.model = self.artifact['model']
        self.features = self.artifact.get('features') or self.artifact.get('feature_names') or []
        # Support both legacy metrics payloads and newer cv/test metrics payloads.
        if 'metrics' in self.artifact:
            self.metrics = self.artifact.get('metrics', {})
        else:
            self.metrics = self.artifact.get('test_metrics', {})
        self.threshold = self.artifact.get('threshold', 0.5)

    def _build_model_input(self, features_dict):
        import pandas as pd

        # Accept legacy camelCase keys from existing backend services.
        alias_map = {
            'heartRate': 'max_hr',
            'systolic': 'resting_bp',
            'bloodSugar': 'fasting_bs',
            'familyHistory': 'exercise_angina',
            'gender': 'sex',
        }

        normalized = dict(features_dict or {})
        for src, dst in alias_map.items():
            if src in normalized and dst not in normalized:
                normalized[dst] = normalized[src]

        # Provide conservative defaults for model-required features.
        defaults = {
            'age': 45,
            'sex': 1,
            'resting_bp': 120,
            'cholesterol': 200,
            'fasting_bs': 0,
            'resting_ecg': 0,
            'max_hr': 150,
            'exercise_angina': 0,
            'oldpeak': 0,
        }

        row = {}
        for feature in self.features:
            value = normalized.get(feature, defaults.get(feature, 0))
            try:
                row[feature] = float(value)
            except (TypeError, ValueError):
                row[feature] = float(defaults.get(feature, 0))

        return pd.DataFrame([row])
    
    def predict(self, features_dict):
        """
        Make a prediction given a dictionary of features.
        
        Args:
            features_dict (dict): Dictionary with keys matching model feature names
            
        Returns:
            dict: Prediction results with probability and classification
        """
        x = self._build_model_input(features_dict)
        
        # Get probability prediction
        if hasattr(self.model, 'predict_proba'):
            proba = self.model.predict_proba(x)[0]
            prob_disease = proba[1]
            prob_no_disease = proba[0]
            confidence = float(max(proba))
        else:
            pred = int(self.model.predict(x)[0])
            prob_disease = float(pred)
            prob_no_disease = float(1 - pred)
            confidence = 0.5
        
        # Make binary prediction using threshold
        prediction = 1 if prob_disease >= self.threshold else 0
        
        return {
            'prediction': int(prediction),
            'probability': float(prob_disease),
            'threshold': float(self.threshold),
            'proba_no_disease': float(prob_no_disease),
            'proba_disease': float(prob_disease),
            'interpretation': 'High risk of heart disease' if prediction == 1 else 'Low risk',
            'confidence': confidence,
            'features_used': self.features,
            'model_accuracy': float(self.metrics.get('accuracy', 0)),
            'model_auc': float(self.metrics.get('roc_auc', 0)),
        }
    
    def predict_batch(self, features_list):
        """
        Make predictions for multiple samples.
        
        Args:
            features_list (list): List of feature dictionaries
            
        Returns:
            list: List of prediction results
        """
        results = []
        for features in features_list:
            results.append(self.predict(features))
        return results
    
    def get_model_info(self):
        """Get information about the trained model."""
        return {
            'model_path': self.model_path,
            'threshold': float(self.threshold),
            'features': self.features,
            'metrics': {
                'accuracy': float(self.metrics.get('accuracy', 0)),
                'roc_auc': float(self.metrics.get('roc_auc', 0)),
                'f1_score': float(self.metrics.get('f1', 0)),
                'brier_score': float(self.metrics.get('brier_score', 0)),
            },
            'training_samples': int(self.artifact.get('n_train', self.metrics.get('rows', 0))),
            'positive_rate': float(self.metrics.get('positive_rate', 0)),
        }


def main():
    """CLI interface for model prediction."""
    if len(sys.argv) < 2:
        print("Usage: python mlModelService.py <command> [args]")
        print("Commands:")
        print("  info                  - Show model information")
        print("  predict <json>        - Make prediction with JSON features")
        print("  predict-batch <json>  - Batch predictions with JSON list")
        sys.exit(1)
    
    command = sys.argv[1]
    
    try:
        predictor = MLModelPredictor()
        
        if command == 'info':
            print(json.dumps(predictor.get_model_info(), indent=2))
        
        elif command == 'predict' and len(sys.argv) > 2:
            features = json.loads(sys.argv[2])
            result = predictor.predict(features)
            print(json.dumps(result, indent=2))
        
        elif command == 'predict-batch' and len(sys.argv) > 2:
            features_list = json.loads(sys.argv[2])
            results = predictor.predict_batch(features_list)
            print(json.dumps(results, indent=2))
        
        else:
            print(f"Unknown command: {command}")
            sys.exit(1)
    
    except Exception as e:
        print(json.dumps({'error': str(e)}, indent=2))
        sys.exit(1)


if __name__ == '__main__':
    main()
