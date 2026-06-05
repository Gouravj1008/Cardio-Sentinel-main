import numpy as np
import pandas as pd
import json
import joblib
import os
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier, VotingClassifier
from sklearn.svm import SVC
from sklearn.preprocessing import StandardScaler
from sklearn.neural_network import MLPClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, classification_report
import xgboost as xgb
import warnings
warnings.filterwarnings('ignore')

def generate_realistic_synthetic_data(num_samples=5000):
    np.random.seed(42)
    # Generate features
    age = np.random.normal(55, 12, num_samples).clip(20, 90)
    heartRate = np.random.normal(75, 15, num_samples).clip(40, 150)
    systolic = np.random.normal(125, 20, num_samples).clip(90, 200)
    diastolic = np.random.normal(80, 15, num_samples).clip(60, 130)
    oxygenSaturation = np.random.normal(97, 2, num_samples).clip(85, 100)
    bmi = np.random.normal(26, 5, num_samples).clip(15, 50)
    cholesterol = np.random.normal(200, 40, num_samples).clip(100, 400)
    bloodSugar = np.random.normal(100, 25, num_samples).clip(70, 300)
    smoking = np.random.choice([0, 1], p=[0.7, 0.3], size=num_samples)
    familyHistory = np.random.choice([0, 1], p=[0.6, 0.4], size=num_samples)
    activityLevel = np.random.choice([0, 1, 2], p=[0.3, 0.5, 0.2], size=num_samples) # 0: Sedentary, 1: Moderate, 2: Active
    temperature = np.random.normal(37, 0.5, num_samples).clip(36, 40)
    aqi = np.random.normal(50, 20, num_samples).clip(10, 300)
    stressLevel = np.random.normal(5, 2, num_samples).clip(0, 10)
    sleepQuality = np.random.normal(7, 1.5, num_samples).clip(2, 10)
    
    # Create DataFrame
    data = pd.DataFrame({
        'heartRate': heartRate,
        'systolic': systolic,
        'diastolic': diastolic,
        'oxygenSaturation': oxygenSaturation,
        'bmi': bmi,
        'age': age,
        'cholesterol': cholesterol,
        'bloodSugar': bloodSugar,
        'smoking': smoking,
        'familyHistory': familyHistory,
        'activityLevel': activityLevel,
        'temperature': temperature,
        'aqi': aqi,
        'stressLevel': stressLevel,
        'sleepQuality': sleepQuality
    })
    
    # Calculate probability of heart disease using a hidden non-linear function
    risk_score = (
        (age / 90) * 1.5 + 
        (systolic > 140) * 1.2 + 
        (diastolic > 90) * 1.0 + 
        (cholesterol > 240) * 0.8 + 
        smoking * 1.5 + 
        familyHistory * 1.0 + 
        (bmi > 30) * 0.5 - 
        (activityLevel) * 0.4 + 
        (stressLevel / 10) * 0.6 - 
        (sleepQuality / 10) * 0.5 +
        (bloodSugar > 126) * 1.1 +
        ((100 - oxygenSaturation) / 10) * 0.8
    )
    
    # Normalize risk to probabilities between 0 to 1
    probabilities = 1 / (1 + np.exp(-(risk_score - 3))) # sigmoid
    
    # Introduce some noise to make the dataset challenging but realistic
    noise = np.random.normal(0, 0.1, num_samples)
    probabilities = (probabilities + noise).clip(0, 1)
    
    # Create target based on probabilities
    # Let's say ~15-20% overall positivity
    threshold = np.percentile(probabilities, 75)
    data['target'] = (probabilities > threshold).astype(int)
    
    return data

def train_and_evaluate_models():
    print("🚀 Generating realistic synthetic clinical dataset (5000 patients) for Heart Disease prediction...")
    df = generate_realistic_synthetic_data()
    
    features = [
        'heartRate', 'systolic', 'diastolic', 'oxygenSaturation', 
        'bmi', 'age', 'cholesterol', 'bloodSugar', 'smoking', 
        'familyHistory', 'activityLevel', 'temperature', 'aqi', 
        'stressLevel', 'sleepQuality'
    ]
    
    X = df[features]
    y = df['target']
    
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)
    
    print(f"📊 Dataset: {len(df)} samples. Training size: {len(X_train)}, Testing size: {len(X_test)}")
    print("⚙️ Initializing High-Accuracy Machine Learning Models...")
    
    # Data scaling is crucial for NN and SVM
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)
    
    # Initialize component models
    eval_models = {
        'rf': RandomForestClassifier(n_estimators=300, max_depth=12, min_samples_split=5, class_weight='balanced', random_state=42),
        'xgb': xgb.XGBClassifier(n_estimators=150, max_depth=6, learning_rate=0.05, enable_categorical=False, random_state=42),
        'gb': GradientBoostingClassifier(n_estimators=200, max_depth=5, random_state=42),
        'svm': SVC(kernel='rbf', probability=True, C=1.0, random_state=42),
        'nn': MLPClassifier(hidden_layer_sizes=(128, 64), max_iter=500, alpha=0.001, early_stopping=True, random_state=42)
    }
    
    best_accuracy = 0
    best_model_name = None
    
    for name, model in eval_models.items():
        print(f"[{name.upper()}] Training model...")
        model.fit(X_train_scaled, y_train)
        preds = model.predict(X_test_scaled)
        acc = accuracy_score(y_test, preds)
        print(f"[{name.upper()}] Accuracy: {acc*100:.2f}%")
    
    print("📈 Creating Soft-Voting Ensemble (Combines probabilities for highest clinical accuracy)...")
    ensemble = VotingClassifier(
        estimators=[(name, model) for name, model in eval_models.items()],
        voting='soft'
    )
    
    ensemble.fit(X_train_scaled, y_train)
    ensemble_preds = ensemble.predict(X_test_scaled)
    ensemble_acc = accuracy_score(y_test, ensemble_preds)
    
    print("\n" + "="*50)
    print("🏆 FINAL ENSEMBLE CLASSIFICATION REPORT")
    print("="*50)
    print(f"Ensemble Accuracy: {ensemble_acc*100:.2f}%\n")
    print(classification_report(y_test, ensemble_preds, target_names=["Low Risk (0)", "High Risk (1)"]))
    
    # Save the pipeline
    output_dir = 'ml-models/models/artifacts'
    os.makedirs(output_dir, exist_ok=True)
    
    model_path = os.path.join(output_dir, 'heart_disease_framingham.joblib')
    
    # We save a dictionary containing both the scaler and the trained ensemble
    model_artifact = {
        'model': ensemble,
        'scaler': scaler,
        'features': features,
        'eval_models': eval_models # Saving individual models for fallback or explanation if needed
    }
    
    joblib.dump(model_artifact, model_path)
    print(f"✅ Trained High-Accuracy ML Pipeline saved to: {model_path}")

if __name__ == '__main__':
    train_and_evaluate_models()
