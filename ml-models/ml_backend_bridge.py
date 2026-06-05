#!/usr/bin/env python3
"""
ML Backend Integration Module
Bridges the Python ML engine with Node.js backend API
Handles real-time WebSocket updates and prediction streaming
"""

import json
import asyncio
import aiohttp
import pandas as pd
from datetime import datetime
from typing import Dict, Optional
import socketio
from ml_engine import DynamicHealthModelTrainer, WearableDataCollector

# ═══════════════════════════════════════════════════════════════════════════
# REAL-TIME ML INTEGRATION
# ═══════════════════════════════════════════════════════════════════════════

class MLBackendBridge:
    """
    Bridges ML engine with Node.js backend
    - Subscribes to live wearable data via WebSocket
    - Processes data through ML models
    - Sends predictions back via WebSocket
    """
    
    def __init__(self, backend_url: str = 'http://localhost:5000'):
        self.backend_url = backend_url
        self.trainer = DynamicHealthModelTrainer()
        self.collector = WearableDataCollector()
        self.sio = socketio.AsyncClient(async_mode='aiohttp')
        self.connected_patients = {}
        
        # Setup WebSocket handlers
        self._setup_handlers()
    
    def _setup_handlers(self):
        """Setup WebSocket event handlers"""
        
        @self.sio.on('connect')
        async def on_connect():
            print('✅ Connected to backend WebSocket')
            await self.subscribe_to_wearable_updates()
        
        @self.sio.on('disconnect')
        def on_disconnect():
            print('❌ Disconnected from backend')
        
        @self.sio.on('wearable_update')
        async def on_wearable_update(data):
            """Handle incoming wearable data"""
            await self.process_wearable_data(data)
        
        @self.sio.on('telemetry_update')
        async def on_telemetry_update(data):
            """Handle telemetry updates"""
            await self.process_telemetry(data)
    
    async def subscribe_to_wearable_updates(self):
        """Subscribe to real-time wearable updates"""
        patient_ids = await self.get_active_patients()
        
        for patient_id in patient_ids:
            print(f'📡 Subscribing to patient: {patient_id}')
            await self.sio.emit('subscribe:patient', patient_id)
    
    async def process_wearable_data(self, data: Dict):
        """
        Process incoming wearable data and make predictions
        
        Args:
            data: Wearable data from device
        """
        try:
            patient_id = data.get('patientId')
            if not patient_id:
                return
            
            # Prepare data for prediction
            vital_signs = data.get('data', {})
            
            severity_score = self._calculate_severity(vital_signs)
            risk_level = self._assess_risk_level(severity_score)
            
            # Make ML prediction
            if self.trainer.predictor.is_trained:
                df = pd.DataFrame([{
                    'heartRate': vital_signs.get('heartRate'),
                    'systolic': vital_signs.get('bloodPressure', {}).get('systolic'),
                    'diastolic': vital_signs.get('bloodPressure', {}).get('diastolic'),
                    'oxygenLevel': vital_signs.get('oxygenLevel'),
                    'temperature': vital_signs.get('skinTemp'),
                    'stress': vital_signs.get('stressScore'),
                }])
                
                prediction = self.trainer.predictor.predict(df)
            else:
                prediction = {'success': False, 'error': 'Model not trained'}
            
            # Package prediction
            prediction_output = {
                'patientId': patient_id,
                'timestamp': datetime.now().isoformat(),
                'vital_signs': vital_signs,
                'severity_score': severity_score,
                'risk_level': risk_level,
                'ml_prediction': prediction,
                'recommendations': self._get_recommendations(risk_level)
            }
            
            # Send back to backend
            await self.sio.emit('ml_prediction', prediction_output)
            
            print(f'🔮 Prediction for {patient_id}: {risk_level}')
            
        except Exception as e:
            print(f'❌ Error processing data: {str(e)}')
    
    async def process_telemetry(self, data: Dict):
        """Process telemetry updates"""
        patient_id = data.get('patientId')
        if patient_id:
            self.connected_patients[patient_id] = datetime.now()
    
    async def get_active_patients(self) -> list:
        """Get list of active patients"""
        try:
            async with aiohttp.ClientSession() as session:
                async with session.get(
                    f'{self.backend_url}/api/patients/active',
                    timeout=aiohttp.ClientTimeout(total=5)
                ) as resp:
                    if resp.status == 200:
                        data = await resp.json()
                        return data.get('patients', [])
        except:
            pass
        return []
    
    def _calculate_severity(self, vitals: Dict) -> float:
        """Calculate severity score (0-100)"""
        score = 0
        
        # Heart rate severity
        hr = vitals.get('heartRate', 70)
        if hr < 50 or hr > 120:
            score += 25
        elif hr < 60 or hr > 100:
            score += 10
        
        # Blood pressure severity
        sys = vitals.get('bloodPressure', {}).get('systolic', 120)
        if sys > 180:
            score += 30
        elif sys > 140:
            score += 15
        
        # Oxygen severity
        o2 = vitals.get('oxygenLevel', 97)
        if o2 < 90:
            score += 30
        elif o2 < 95:
            score += 15
        
        # Stress severity
        stress = vitals.get('stressScore', 30)
        if stress > 70:
            score += 15
        
        return min(100, score)
    
    def _assess_risk_level(self, severity: float) -> str:
        """Assess risk level from severity score"""
        if severity >= 70:
            return 'CRITICAL'
        elif severity >= 50:
            return 'HIGH'
        elif severity >= 30:
            return 'MODERATE'
        else:
            return 'LOW'
    
    def _get_recommendations(self, risk_level: str) -> list:
        """Get health recommendations based on risk level"""
        recommendations = {
            'CRITICAL': [
                '🚨 Seek immediate medical attention',
                'Call emergency services if experiencing chest pain',
                'Stay calm and rest',
                'Contact your healthcare provider immediately'
            ],
            'HIGH': [
                '🏥 Contact your healthcare provider today',
                'Monitor vital signs closely',
                'Avoid strenuous activity',
                'Take prescribed medications as directed'
            ],
            'MODERATE': [
                '⚕️ Schedule a doctor appointment',
                'Monitor your health metrics',
                'Maintain healthy lifestyle',
                'Continue regular exercise'
            ],
            'LOW': [
                '✅ Continue healthy habits',
                'Regular health checkups recommended',
                'Monitor vital signs weekly',
                'Maintain active lifestyle'
            ]
        }
        return recommendations.get(risk_level, [])
    
    async def connect(self):
        """Connect to backend"""
        try:
            await self.sio.connect(
                self.backend_url,
                wait_timeout=10
            )
            print(f'🔗 Connected to {self.backend_url}')
        except Exception as e:
            print(f'❌ Connection failed: {str(e)}')
    
    async def disconnect(self):
        """Disconnect from backend"""
        await self.sio.disconnect()


# ═══════════════════════════════════════════════════════════════════════════
# ASYNC PREDICTION SERVICE
# ═══════════════════════════════════════════════════════════════════════════

class AsyncPredictionService:
    """Asynchronous prediction service for handling multiple patient streams"""
    
    def __init__(self, bridge: MLBackendBridge):
        self.bridge = bridge
        self.prediction_tasks = {}
    
    async def start_continuous_prediction(self, patient_id: str):
        """Start continuous prediction stream for patient"""
        if patient_id in self.prediction_tasks:
            return  # Already running
        
        async def predict_loop():
            try:
                while patient_id in self.prediction_tasks:
                    # Get latest patient data
                    if self.bridge.collector.db:
                        data = self.bridge.collector.get_patient_wearable_data(patient_id, hours=6)
                        
                        if not data.empty:
                            latest = data.iloc[0:1]
                            prediction = self.bridge.trainer.predictor.predict(latest)
                            
                            # Send prediction
                            await self.bridge.sio.emit('ml_prediction', {
                                'patientId': patient_id,
                                'prediction': prediction,
                                'timestamp': datetime.now().isoformat()
                            })
                    
                    # Check every 10 seconds
                    await asyncio.sleep(10)
            except Exception as e:
                print(f'❌ Prediction loop error: {str(e)}')
            finally:
                del self.prediction_tasks[patient_id]
        
        task = asyncio.create_task(predict_loop())
        self.prediction_tasks[patient_id] = task
        print(f'▶️ Started prediction stream for {patient_id}')
    
    async def stop_continuous_prediction(self, patient_id: str):
        """Stop prediction stream for patient"""
        if patient_id in self.prediction_tasks:
            self.prediction_tasks[patient_id].cancel()
            del self.prediction_tasks[patient_id]
            print(f'⏹️ Stopped prediction stream for {patient_id}')


# ═══════════════════════════════════════════════════════════════════════════
# MAIN ASYNC SERVER
# ═══════════════════════════════════════════════════════════════════════════

async def start_bridge():
    """Start the ML-Backend bridge"""
    bridge = MLBackendBridge()
    service = AsyncPredictionService(bridge)
    
    # Connect to backend
    await bridge.connect()
    
    try:
        # Keep running
        while True:
            await asyncio.sleep(1)
    except KeyboardInterrupt:
        print('\n🛑 Shutting down...')
        await bridge.disconnect()


if __name__ == '__main__':
    try:
        asyncio.run(start_bridge())
    except ImportError:
        print('⚠️ Required packages not installed.')
        print('   Install with: pip install -r requirements-ml.txt')
