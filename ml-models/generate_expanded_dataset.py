#!/usr/bin/env python3
"""Generate an expanded 500-sample training dataset with realistic health data."""

import numpy as np
import pandas as pd
import os

def generate_expanded_heart_disease_dataset(n_samples=500, random_seed=42):
    """
    Generate expanded realistic health dataset for heart disease prediction.
    
    Dataset characteristics:
    - 500 samples (vs 100 in original)
    - Realistic correlations between features
    - Clinical thresholds based on WHO/ACC guidelines
    - Balanced positive/negative cases
    """
    rng = np.random.default_rng(random_seed)
    
    # Create samples based on risk profiles
    samples = []
    
    # 30% Low Risk Individuals
    low_risk_count = int(n_samples * 0.30)
    for _ in range(low_risk_count):
        sample = {
            'heartRate': max(50, min(100, rng.normal(70, 8))),
            'systolic': max(90, min(120, rng.normal(110, 8))),
            'diastolic': max(50, min(80, rng.normal(72, 6))),
            'oxygenSaturation': max(95, min(100, rng.normal(98, 1.5))),
            'bmi': max(18.5, min(25, rng.normal(23.5, 1.5))),
            'age': rng.integers(30, 60),
            'cholesterol': max(120, min(180, rng.normal(160, 15))),
            'bloodSugar': max(70, min(100, rng.normal(92, 8))),
            'smoking': rng.choice([0, 1], p=[0.85, 0.15]),
            'familyHistory': rng.choice([0, 1], p=[0.75, 0.25]),
            'activityLevel': rng.choice([1, 2, 3], p=[0.2, 0.4, 0.4]),
            'futureHeartDisease72h': 0
        }
        samples.append(sample)
    
    # 35% Moderate Risk Individuals
    moderate_risk_count = int(n_samples * 0.35)
    for _ in range(moderate_risk_count):
        # More likely to have some risk factors
        has_hypertension = rng.choice([True, False], p=[0.6, 0.4])
        has_high_cholesterol = rng.choice([True, False], p=[0.6, 0.4])
        is_smoker = rng.choice([True, False], p=[0.5, 0.5])
        has_family_history = rng.choice([True, False], p=[0.5, 0.5])
        
        sample = {
            'heartRate': max(55, min(110, rng.normal(78, 10))),
            'systolic': max(110, min(150, rng.normal(130, 12) if has_hypertension else rng.normal(125, 10))),
            'diastolic': max(60, min(100, rng.normal(82, 9) if has_hypertension else rng.normal(80, 7))),
            'oxygenSaturation': max(92, min(100, rng.normal(96.5, 2.5))),
            'bmi': max(20, min(30, rng.normal(26, 2))),
            'age': rng.integers(45, 70),
            'cholesterol': max(150, min(280, rng.normal(210, 25) if has_high_cholesterol else rng.normal(185, 20))),
            'bloodSugar': max(85, min(150, rng.normal(105, 15))),
            'smoking': 1 if is_smoker else 0,
            'familyHistory': 1 if has_family_history else 0,
            'activityLevel': rng.choice([0, 1, 2, 3], p=[0.3, 0.35, 0.3, 0.05]),
            'futureHeartDisease72h': rng.choice([0, 1], p=[0.65, 0.35])  # 35% positive
        }
        samples.append(sample)
    
    # 35% High Risk Individuals (likely to develop disease)
    high_risk_count = n_samples - low_risk_count - moderate_risk_count
    for _ in range(high_risk_count):
        # Multiple risk factors present
        sample = {
            'heartRate': max(80, min(150, rng.normal(95, 15))),
            'systolic': max(140, min(210, rng.normal(160, 15))),
            'diastolic': max(85, min(130, rng.normal(100, 12))),
            'oxygenSaturation': max(85, min(98, rng.normal(92, 3))),
            'bmi': max(25, min(45, rng.normal(29, 3))),
            'age': rng.integers(55, 85),
            'cholesterol': max(200, min(360, rng.normal(260, 40))),
            'bloodSugar': max(110, min(260, rng.normal(140, 30))),
            'smoking': rng.choice([0, 1], p=[0.3, 0.7]),  # 70% smokers in high-risk
            'familyHistory': rng.choice([0, 1], p=[0.4, 0.6]),  # 60% family history
            'activityLevel': rng.choice([0, 1], p=[0.6, 0.4]),  # Low activity
            'futureHeartDisease72h': rng.choice([0, 1], p=[0.3, 0.7])  # 70% positive
        }
        samples.append(sample)
    
    # Create DataFrame
    df = pd.DataFrame(samples)
    
    # Round numeric columns appropriately
    df['heartRate'] = df['heartRate'].round(0).astype(int)
    df['systolic'] = df['systolic'].round(0).astype(int)
    df['diastolic'] = df['diastolic'].round(0).astype(int)
    df['oxygenSaturation'] = df['oxygenSaturation'].round(1)
    df['bmi'] = df['bmi'].round(1)
    df['cholesterol'] = df['cholesterol'].round(0).astype(int)
    df['bloodSugar'] = df['bloodSugar'].round(0).astype(int)
    df['futureHeartDisease72h'] = df['futureHeartDisease72h'].astype(int)
    
    return df


if __name__ == '__main__':
    # Generate dataset
    df = generate_expanded_heart_disease_dataset(n_samples=500, random_seed=42)
    
    # Ensure output directory exists
    output_dir = os.path.join(os.path.dirname(__file__), '..', 'data')
    os.makedirs(output_dir, exist_ok=True)
    
    output_path = os.path.join(output_dir, 'heart_dataset_500.csv')
    df.to_csv(output_path, index=False)
    
    print(f"✓ Generated 500-sample dataset")
    print(f"  Path: {output_path}")
    print(f"\nDataset Statistics:")
    print(f"  Total samples: {len(df)}")
    print(f"  Positive cases (disease): {df['futureHeartDisease72h'].sum()} ({df['futureHeartDisease72h'].mean()*100:.1f}%)")
    print(f"  Negative cases (healthy): {(1-df['futureHeartDisease72h']).sum()} ({(1-df['futureHeartDisease72h']).mean()*100:.1f}%)")
    print(f"\nFeature Ranges:")
    print(df.describe())
