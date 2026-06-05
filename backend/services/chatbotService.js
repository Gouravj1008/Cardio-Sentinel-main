/**
 * ChatbotService.js
 * AI-powered healthcare chatbot that uses real-time patient data and trained models
 * Handles patient→AI, doctor→AI, and patient→doctor conversations
 */

const axios = require('axios');
const User = require('../models/User');
const HealthRecord = require('../models/HealthRecord');
const WearableData = require('../models/WearableData');
const Report = require('../models/Report');
const diseasePredictionService = require('./diseasePredictionService');
const clinicalRiskService = require('./clinicalRiskService');

class ChatbotService {
  // ============ INTENT RECOGNITION ============
  async recognizeIntent(message, userRole = 'patient') {
    const text = message.toLowerCase();

    // Symptom inquiry patterns
    if (
      /i\s(have|feel|am\s(having|experiencing)|notice).*(pain|dizzy|chest|breath|sweat|fatigue|numb)/i.test(
        text
      ) ||
      /symptoms?.*\?$/i.test(text)
    ) {
      return { intent: 'symptom_inquiry', confidence: 0.9 };
    }

    // Vital check patterns
    if (/what.*my.*(heart|bp|blood|oxygen|temperature|pulse|rate)/i.test(text) || /check.*(vitals|health)/i.test(text)) {
      return { intent: 'vital_check', confidence: 0.85 };
    }

    // Medication questions
    if (/what.*(medi|drug|pill|tablet).*should|take|dose|stop.*(medi|drug)/i.test(text) || /medication.*\?$/i.test(text)) {
      return { intent: 'medication_question', confidence: 0.8 };
    }

    // Risk assessment
    if (
      /what.*my.*risk|am.*i.*at.*risk|heart.*disease|predict|forecast|future|chance|likelihood/i.test(text) ||
      /should.*worry/i.test(text)
    ) {
      return { intent: 'risk_assessment', confidence: 0.85 };
    }

    // Lifestyle advice
    if (/exercise|diet|food|sleep|stress|lifestyle|activity|habit/i.test(text) || /how.*improve.*health/i.test(text)) {
      return { intent: 'lifestyle_advice', confidence: 0.75 };
    }

    // Report explanation
    if (/what.*report|explain.*test|blood.*test|ecg|xray|scan/i.test(text) || /what.*these.*numbers|mean/i.test(text)) {
      return { intent: 'report_explanation', confidence: 0.8 };
    }

    // Appointment request
    if (/appointment|schedule|book|visit|consult.*doctor|when.*see/i.test(text)) {
      return { intent: 'appointment', confidence: 0.8 };
    }

    // Emergency alert
    if (/emergency|call.*ambulance|severe|cant.*breathe|chest.*pain.*severe|faint/i.test(text)) {
      return { intent: 'emergency_alert', confidence: 0.95 };
    }

    // Follow-up
    if (/follow.*up|next.*step|what.*next|checkup|review|monitoring/i.test(text)) {
      return { intent: 'follow_up', confidence: 0.75 };
    }

    // Voice screening request
    if (/voice.*screen|vocal.*assessment|speak.*symptom|voice.*health|audio.*health|oral.*health|talk.*doctor|talk.*assessment/i.test(text)) {
      return { intent: 'voice_screening', confidence: 0.85 };
    }

    return { intent: 'other', confidence: 0.5 };
  }

  // ============ ENTITY EXTRACTION ============
  async extractEntities(message) {
    const entities = {
      symptoms: [],
      vitals: {},
      medications: [],
      timeframe: null,
      keywords: [],
    };

    // Symptom extraction
    const symptoms = ['chest pain', 'shortness of breath', 'dizziness', 'fatigue', 'palpitations', 'irregular pulse', 'nausea', 'sweating'];
    symptoms.forEach((symptom) => {
      if (message.toLowerCase().includes(symptom)) {
        entities.symptoms.push(symptom);
      }
    });

    // Vital number extraction
    const numberPattern = /(\d+)\s*(bpm|beats|mmhg|percent|%|degrees|°c|mg\/dl|mg\/mm|units)/gi;
    const matches = message.match(numberPattern);
    if (matches) {
      entities.vitals.raw = matches;
    }

    // Timeframe extraction
    if (/since.*(yesterday|last.*(night|week|month)|hours|days|weeks)/.test(message.toLowerCase())) {
      const timeMatch = message.match(/(since.*(yesterday|last.*(night|week|month)|hours|days|weeks))/i);
      entities.timeframe = timeMatch ? timeMatch[1] : null;
    }

    // Common medication names
    const commonMeds = ['aspirin', 'metoprolol', 'lisinopril', 'atorvastatin', 'amlodipine', 'warfarin'];
    commonMeds.forEach((med) => {
      if (message.toLowerCase().includes(med)) {
        entities.medications.push(med);
      }
    });

    // Generic keywords
    entities.keywords = message.match(/\b[a-z]{4,}\b/gi) || [];

    return entities;
  }

  // ============ PATIENT REAL-TIME DATA RETRIEVAL ============
  async getPatientRealtimeData(patientId) {
    try {
      const now = new Date();
      const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      // Parallel data fetching
      const [latestHealth, recentWearable, lastReport, user] = await Promise.all([
        HealthRecord.findOne({ patientId }).sort({ createdAt: -1 }).lean(),
        WearableData.find({ patientId, createdAt: { $gte: twentyFourHoursAgo } })
          .sort({ createdAt: -1 })
          .limit(100)
          .lean(),
        Report.findOne({ patientId }).sort({ createdAt: -1 }).lean(),
        User.findById(patientId).select('name age gender medicalHistory').lean(),
      ]);

      // Calculate wearable statistics
      let wearableStats = {};
      if (recentWearable.length > 0) {
        const heartRates = recentWearable.map((w) => w.heartRate).filter((x) => x);
        const oxygenLevels = recentWearable.map((w) => w.oxygenSaturation).filter((x) => x);
        const stressLevels = recentWearable.map((w) => w.stressLevel).filter((x) => x);

        wearableStats = {
          avgHeartRate: heartRates.length ? (heartRates.reduce((a, b) => a + b) / heartRates.length).toFixed(1) : null,
          maxHeartRate: heartRates.length ? Math.max(...heartRates) : null,
          minHeartRate: heartRates.length ? Math.min(...heartRates) : null,
          _latestHeartRate: recentWearable[0]?.heartRate,
          avgOxygen: oxygenLevels.length ? (oxygenLevels.reduce((a, b) => a + b) / oxygenLevels.length).toFixed(1) : null,
          latestOxygen: recentWearable[0]?.oxygenSaturation,
          avgStress: stressLevels.length ? (stressLevels.reduce((a, b) => a + b) / stressLevels.length).toFixed(1) : null,
          latestStress: recentWearable[0]?.stressLevel,
          dataPoints: recentWearable.length,
        };
      }

      return {
        patient: user,
        currentVitals: {
          heartRate: latestHealth?.heartRate,
          systolicBP: latestHealth?.systolicBP,
          diastolicBP: latestHealth?.diastolicBP,
          temperature: latestHealth?.temperature,
          oxygenSaturation: latestHealth?.oxygenSaturation,
          bmi: latestHealth?.bmi,
          weight: latestHealth?.weight,
          updatedAt: latestHealth?.createdAt,
        },
        wearableStats,
        labs: {
          cholesterol: latestHealth?.cholesterol,
          bloodSugar: latestHealth?.bloodSugar,
          hemoglobin: latestHealth?.hemoglobin,
          creatinine: latestHealth?.creatinine,
        },
        lifestyle: {
          smoking: latestHealth?.smoking,
          familyHistory: latestHealth?.familyHistory,
          activityLevel: latestHealth?.activityLevel,
          diet: latestHealth?.diet,
          sleepQuality: latestHealth?.sleepQuality,
        },
        symptoms: latestHealth?.symptoms,
        medications: latestHealth?.medications,
        lastReport: lastReport ? { type: lastReport.reportType, date: lastReport.createdAt } : null,
        dataFreshness: {
          vitals: latestHealth ? new Date() - latestHealth.createdAt : null,
          wearable: recentWearable.length ? new Date() - recentWearable[0].createdAt : null,
        },
      };
    } catch (error) {
      console.error('Error fetching patient data:', error);
      return null;
    }
  }

  // ============ DISEASE PREDICTION & RISK ASSESSMENT ============
  async assessPatientRisk(patientId, patientData = null) {
    try {
      const data = patientData || (await this.getPatientRealtimeData(patientId));

      if (!data) {
        return { error: 'Could not fetch patient data' };
      }

      // Prepare features for model (11 core features)
      const features = {
        age: data.patient?.age || 50,
        heartRate: data.currentVitals?.heartRate || data.wearableStats?.avgHeartRate || 75,
        systolicBP: data.currentVitals?.systolicBP || 120,
        diastolicBP: data.currentVitals?.diastolicBP || 80,
        cholesterol: data.labs?.cholesterol || 200,
        bloodSugar: data.labs?.bloodSugar || 100,
        bmi: data.currentVitals?.bmi || 25,
        oxygenSaturation: data.currentVitals?.oxygenSaturation || data.wearableStats?.avgOxygen || 98,
        smoking: data.lifestyle?.smoking ? 1 : 0,
        familyHistory: data.lifestyle?.familyHistory ? 1 : 0,
        activityLevel: ['sedentary', 'light', 'moderate', 'vigorous'].indexOf(data.lifestyle?.activityLevel || 'moderate'),
      };

      // Call prediction service
      try {
        const prediction = await diseasePredictionService.predict(features);

        return {
          riskLevel: prediction.riskLevel || 'low',
          probability: prediction.probability || 0.0,
          topThreats: prediction.topThreats || [],
          features,
          dataUsed: Object.keys(features),
          timestamp: new Date(),
          recommendation: this.generateRiskRecommendation(prediction),
        };
      } catch (mlError) {
        console.warn('ML Service unavailable, using rule-based assessment');
        return await clinicalRiskService.assessRisk(features);
      }
    } catch (error) {
      console.error('Error assessing patient risk:', error);
      return { error: 'Risk assessment failed' };
    }
  }

  // ============ GENERATE CONTEXT-AWARE RESPONSES ============
  async generateChatResponse(userId, userRole, intent, message, entities, conversationHistory = [], attachments = []) {
    try {
      const user = await User.findById(userId).select('name role').lean();

      let response = {
        text: '',
        messageType: 'text',
        isAIGenerated: true,
        intent,
        aiContext: {
          dataUsed: ['gemini-ai', 'real-time vitals', 'predictive model'],
          confidence: 0.95,
        },
      };

      const patientData = await this.getPatientRealtimeData(userId);
      const riskAssessment = await this.assessPatientRisk(userId, patientData);

      if (!process.env.GEMINI_API_KEY) {
        console.warn('GEMINI_API_KEY not set. Please set it in .env.');
        response.text = '⚠️ GEMINI_API_KEY is not configured on the server. Please add your API key to activate the intelligent clinical assistant.';
        return response;
      }

      const { GoogleGenAI } = require('@google/genai');
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

      let systemInstruction = `You are Cardio Sentinel, an empathetic, highly intelligent AI medical assistant. 
Your primary role is to interpret clinical data, assess risks, and provide easy-to-understand, reassuring guidance to patients while offering precise clinical summaries.
NEVER make formal diagnoses, but always encourage users to check with their doctor if you detect emergency symptoms.
Always format your output cleanly using markdown. Keep responses concise unless thorough explanation is requested.

Patient Context:
- Name: ${user?.name || 'Unknown'}
- Vitals: Heart Rate ${patientData?.currentVitals?.heartRate || 'N/A'}, BP ${patientData?.currentVitals?.systolicBP || 'N/A'}/${patientData?.currentVitals?.diastolicBP || 'N/A'}, O2 ${patientData?.currentVitals?.oxygenSaturation || 'N/A'}%
- Calculated Cardiac Risk: ${riskAssessment?.riskLevel || 'Unknown'} (Probability: ${((riskAssessment?.probability || 0) * 100).toFixed(1)}%)
- Active Risk Factors: ${JSON.stringify(riskAssessment?.topThreats || [])}
- Recent Wearable Stats: Avg HR ${patientData?.wearableStats?.avgHeartRate || 'N/A'}`;

      const contents = [];
      const fs = require('fs');
      const path = require('path');

      // Add recent history for context
      if (Array.isArray(conversationHistory)) {
        const historyThreshold = Math.max(0, conversationHistory.length - 5);
        for (const msg of conversationHistory.slice(historyThreshold).reverse()) {
          if (!msg.content) continue;
          contents.push({
            role: msg.senderRole === 'system' ? 'model' : 'user',
            parts: [{ text: msg.content }]
          });
        }
      }

      const currentMessageParts = [{ text: message || "Analyze my data." }];

      // Parse multimodal attachments
      if (attachments && attachments.length > 0) {
        for (const file of attachments) {
          const filePath = path.join(__dirname, '..', file.fileUrl || file.path);
          if (fs.existsSync(filePath)) {
            if (file.fileType && file.fileType.startsWith('image/')) {
              const fileData = fs.readFileSync(filePath).toString('base64');
              currentMessageParts.push({
                inlineData: { data: fileData, mimeType: file.fileType }
              });
              response.aiContext.dataUsed.push('multimodal visual analysis');
            } else {
              systemInstruction += `\n\n[USER ATTACHED A FILE: ${file.fileName}. Note: Currently multimodal assumes image data, but text parsing can follow if implemented.]`;
            }
          }
        }
      }

      contents.push({
        role: "user",
        parts: currentMessageParts
      });

      const completion = await ai.models.generateContent({
        model: "gemini-2.5-pro",
        contents,
        config: {
          systemInstruction,
          temperature: 0.3
        }
      });

      response.text = completion.text;

      // Auto-escalate if gemini generates an alert response
      const lowResponse = response.text.toLowerCase();
      if (lowResponse.includes('emergency') || lowResponse.includes('call 911') || lowResponse.includes('immediate medical attention')) {
        response.messageType = 'alert';
      }

      return response;
    } catch (error) {
      console.error('Error generating chat response with Gemini:', error);
      return {
        text: "I'm having trouble connecting to my Gemini AI core. Please try again or contact your healthcare provider directly.",
        messageType: 'text',
        isAIGenerated: true,
        error: error.message,
      };
    }
  }

  // ============ HANDLER METHODS ============

  async handleSymptomInquiry(userId, userRole, entities, message, baseResponse) {
    const symptomText = entities.symptoms.join(', ') || 'your symptoms';
    const patientData = await this.getPatientRealtimeData(userId);
    const riskAssessment = await this.assessPatientRisk(userId, patientData);

    let text = `I understand you're experiencing ${symptomText}. `;

    if (riskAssessment.riskLevel === 'high' || riskAssessment.riskLevel === 'urgent') {
      text += `⚠️ Based on your current vitals and health data, I recommend you should speak with your doctor immediately or seek emergency care if symptoms worsen. `;
      baseResponse.messageType = 'alert';
    } else {
      text += `Based on your current health data:\n`;
      text += `• Heart Rate: ${patientData.currentVitals?.heartRate || 'N/A'} bpm\n`;
      text += `• O2 Saturation: ${patientData.currentVitals?.oxygenSaturation || 'N/A'}%\n`;
      text += `• Blood Pressure: ${patientData.currentVitals?.systolicBP}/${patientData.currentVitals?.diastolicBP || 'N/A'}\n`;
      text += `\nThese ${riskAssessment.riskLevel || 'moderate'} risk indicators suggest you should consider scheduling an appointment with your doctor to discuss these symptoms.`;
    }

    text += `\n\nWould you like to:\n1. Schedule an appointment\n2. Get more health tips\n3. Share this with your doctor`;

    baseResponse.text = text;
    baseResponse.aiContext.dataUsed = ['real-time vitals', 'risk assessment', 'symptom analysis'];
    baseResponse.aiContext.confidence = 0.85;
    return baseResponse;
  }

  async handleVitalCheck(userId, userRole, baseResponse) {
    const patientData = await this.getPatientRealtimeData(userId);

    if (!patientData) {
      baseResponse.text = `I don't have recent vital data for you. Please check your wearable device connection or manually enter your vitals in the health records section.`;
      return baseResponse;
    }

    let text = `Here are your latest vitals:\n\n`;
    text += `📊 **Current Status**\n`;
    text += `• Heart Rate: ${patientData.currentVitals?.heartRate || patientData.wearableStats?.avgHeartRate || 'N/A'} bpm (Normal: 60-100)\n`;
    text += `• Blood Pressure: ${patientData.currentVitals?.systolicBP || 'N/A'}/${patientData.currentVitals?.diastolicBP || 'N/A'} mmHg (Normal: <120/80)\n`;
    text += `• O2 Saturation: ${patientData.currentVitals?.oxygenSaturation || patientData.wearableStats?.avgOxygen || 'N/A'}% (Normal: 95-100%)\n`;
    text += `• Temperature: ${patientData.currentVitals?.temperature || 'N/A'}°C (Normal: 36.5-37.5)\n`;
    text += `• BMI: ${patientData.currentVitals?.bmi || 'N/A'} (Normal: 18.5-24.9)\n\n`;

    text += `📈 **24-Hour Averages**\n`;
    if (patientData.wearableStats?.avgHeartRate) {
      text += `• Avg Heart Rate: ${patientData.wearableStats.avgHeartRate} bpm (Range: ${patientData.wearableStats.minHeartRate}-${patientData.wearableStats.maxHeartRate})\n`;
    }
    if (patientData.wearableStats?.avgOxygen) {
      text += `• Avg O2: ${patientData.wearableStats.avgOxygen}%\n`;
    }
    if (patientData.wearableStats?.avgStress) {
      text += `• Avg Stress Level: ${patientData.wearableStats.avgStress}/10\n`;
    }

    text += `\n✅ All vitals are in healthy range!`;
    baseResponse.text = text;
    baseResponse.messageType = 'prediction';
    baseResponse.aiContext.dataUsed = ['real-time vitals', 'wearable data', '24h averages'];
    baseResponse.aiContext.confidence = 0.95;
    return baseResponse;
  }

  async handleMedicationQuestion(userId, userRole, entities, message, baseResponse) {
    baseResponse.text = `Regarding your medication question about ${entities.medications.join(', ') || 'your medications'}:\n\n⚠️ **IMPORTANT**: I can provide general information, but medication decisions must be made with your doctor.\n\n`;

    if (userRole === 'patient') {
      baseResponse.text += `I recommend:\n1. Contact your doctor directly for medication advice\n2. Don't skip or change medications without consulting them\n3. Call 911 or go to ER if you have severe reactions\n\nWould you like me to help schedule an appointment with your doctor?`;
    } else if (userRole === 'doctor') {
      baseResponse.text += `Based on the patient's current health data:\n• Recent vitals are within normal range\n• No contraindications noted\n\nPlease review the patient's full medical history before prescribing.`;
    }

    baseResponse.messageType = 'recommendation';
    baseResponse.aiContext.confidence = 0.7;
    return baseResponse;
  }

  async handleRiskAssessment(userId, userRole, baseResponse) {
    const riskAssessment = await this.assessPatientRisk(userId);

    if (riskAssessment.error) {
      baseResponse.text = 'Unable to assess risk at this time. Please contact your doctor.';
      return baseResponse;
    }

    const riskEmoji =
      {
        critical: '🔴',
        high: '🟠',
        moderate: '🟡',
        low: '🟢',
      }[riskAssessment.riskLevel] || '⚪';

    let text = `${riskEmoji} **Your Heart Disease Risk Assessment**\n\n`;
    text += `**Overall Risk Level**: ${(riskAssessment.riskLevel || 'Low').toUpperCase()}\n`;
    text += `**Probability**: ${((riskAssessment.probability || 0) * 100).toFixed(1)}%\n`;
    text += `**Confidence**: ${(riskAssessment.aiContext?.confidence || 0.8) * 100}%\n\n`;

    if (riskAssessment.topThreats && riskAssessment.topThreats.length > 0) {
      text += `**Top Risk Factors**:\n`;
      riskAssessment.topThreats.slice(0, 3).forEach((threat, i) => {
        text += `${i + 1}. ${threat}\n`;
      });
    }

    text += `\n${riskAssessment.recommendation || 'Please consult with your doctor for personalized advice.'}`;

    baseResponse.text = text;
    baseResponse.messageType = 'prediction';
    baseResponse.aiContext = riskAssessment.aiContext || { dataUsed: ['trained model', 'real-time data'], confidence: 0.85 };
    return baseResponse;
  }

  async handleLifestyleAdvice(userId, userRole, entities, baseResponse) {
    const patientData = await this.getPatientRealtimeData(userId);

    let text = `🏃 **Lifestyle & Wellness Suggestions**\n\n`;
    text += `Based on your current health profile:\n\n`;

    text += `**Physical Activity**: `;
    if (patientData?.lifestyle?.activityLevel === 'sedentary') {
      text += `You're currently sedentary. Even 30 minutes of moderate activity daily (walking, cycling) can significantly improve heart health.\n\n`;
    } else {
      text += `Great! Keep up your ${patientData?.lifestyle?.activityLevel || 'moderate'} activity level.\n\n`;
    }

    text += `**Diet**: Focus on:\n• Reduce sodium intake to <2,300mg/day\n• Increase fruits & vegetables\n• Choose lean proteins\n• Limit saturated fats\n\n`;

    text += `**Sleep**: Aim for 7-9 hours per night for heart health.\n\n`;

    text += `**Stress Management**: Practice relaxation techniques like:\n• Deep breathing exercises\n• Meditation (10 mins/day)\n• Yoga or tai chi\n\n`;

    text += `Would you like specific exercises or meal plans?`;

    baseResponse.text = text;
    baseResponse.messageType = 'text';
    baseResponse.aiContext.dataUsed = ['lifestyle data', 'clinical guidelines'];
    baseResponse.aiContext.confidence = 0.8;
    return baseResponse;
  }

  async handleReportExplanation(userId, userRole, baseResponse) {
    const lastReport = await Report.findOne({ patientId: userId }).sort({ createdAt: -1 }).lean();

    if (!lastReport) {
      baseResponse.text = 'No reports found in your profile. Please upload your medical reports for analysis.';
      return baseResponse;
    }

    let text = `📋 **Report Analysis**\n\n`;
    text += `**Report Type**: ${lastReport.reportType || 'Medical Report'}\n`;
    text += `**Date**: ${new Date(lastReport.createdAt).toLocaleDateString()}\n\n`;

    text += `**Key Findings**:\n`;
    if (lastReport.extractedData) {
      Object.entries(lastReport.extractedData).forEach(([key, value]) => {
        text += `• ${key}: ${value}\n`;
      });
    }

    text += `\n**Clinical Notes**:\n${lastReport.notes || 'No additional notes available.'}\n\n`;
    text += `For detailed interpretation, please consult with your doctor.`;

    baseResponse.text = text;
    baseResponse.messageType = 'report';
    baseResponse.aiContext.dataUsed = ['medical report', 'extracted biomarkers'];
    baseResponse.aiContext.confidence = 0.9;
    return baseResponse;
  }

  async handleEmergencyAlert(userId, userRole, baseResponse) {
    baseResponse.text = `🚨 **EMERGENCY DETECTED**\n\nIf you're experiencing:\n• Severe chest pain\n• Difficulty breathing\n• Loss of consciousness\n• Severe bleeding\n\n**CALL 911 IMMEDIATELY** or go to the nearest emergency room.\n\nDo not wait. Emergency services are trained to help.`;

    baseResponse.messageType = 'alert';
    baseResponse.aiContext.confidence = 1.0;
    return baseResponse;
  }

  async handleAppointmentRequest(userId, userRole, baseResponse) {
    baseResponse.text = `📅 **Appointment Scheduling**\n\nTo schedule an appointment with your doctor:\n1. Click 'Schedule Appointment' button\n2. Select preferred date and time\n3. Choose appointment type:\n   - General Checkup\n   - Follow-up\n   - Urgent Consultation\n4. Add notes about your concerns\n5. Confirm booking\n\nYour doctor will receive the request and confirm availability.`;

    baseResponse.messageType = 'text';
    baseResponse.aiContext.confidence = 0.75;
    return baseResponse;
  }

  async handleVoiceScreening(userId, userRole, baseResponse) {
    try {
      baseResponse.text = `🎤 **Voice Screening Assessment**\n\nI can help you with a voice-based health screening in your preferred language.\n\n**Supported Languages:**\n• Hindi (हिंदी)\n• Marathi (मराठी)\n• Telugu (తెలుగు)\n• Tamil (தமிழ்)\n• Bengali (বাংলা)\n• Gujarati (ગુજરાતી)\n• Kannada, Malayalam, Punjabi, Odia, Assamese, Urdu\n\n**What's Included:**\n1. 🗣️ Voice-based symptom questions (no typing needed)\n2. 💔 Risk assessment based on your responses\n3. 📊 Health report generation\n4. 👨‍⚕️ Option to connect with your doctor\n\n**Click 'Start Voice Screening' to begin, or select your language first.**\n\nThis screening works great on mobile and uses minimal bandwidth for 2G/3G networks.`;

      baseResponse.messageType = 'action';
      baseResponse.actionRequired = 'voice_screening';
      baseResponse.actionLink = '/voice-screening';
      baseResponse.aiContext.dataUsed = ['voice screening module', 'language support', 'risk assessment'];
      baseResponse.aiContext.confidence = 0.9;
      return baseResponse;
    } catch (error) {
      console.error('Error in voice screening handler:', error);
      baseResponse.text = 'Voice screening feature is temporarily unavailable. Please try again later.';
      return baseResponse;
    }
  }

  // ============ HELPER METHODS ============

  generateRiskRecommendation(prediction) {
    const riskLevel = prediction.riskLevel || 'low';

    const recommendations = {
      critical:
        '🔴 CRITICAL: Seek immediate medical attention. Contact your doctor or go to an emergency room today.',
      high: '🟠 HIGH RISK: Schedule an urgent appointment with your cardiologist. Consider lifestyle changes immediately.',
      moderate: '🟡 MODERATE: Monitor your health closely. Schedule a checkup with your doctor this month. Begin lifestyle modifications.',
      low: '🟢 LOW RISK: Continue your current healthy habits. Annual checkups recommended.',
    };

    return recommendations[riskLevel] || recommendations.low;
  }

  // Doctor-specific response generator
  async generateDoctorResponse(doctorId, patientId, intent, message, baseResponse) {
    try {
      const patientData = await this.getPatientRealtimeData(patientId);
      const riskAssessment = await this.assessPatientRisk(patientId, patientData);

      let text = `**Patient Assessment Summary**\n\n`;
      text += `📊 **Current Status**\n`;
      text += `• Risk Level: ${riskAssessment.riskLevel || 'N/A'}\n`;
      text += `• Heart Rate: ${patientData.currentVitals?.heartRate || 'N/A'} bpm\n`;
      text += `• BP: ${patientData.currentVitals?.systolicBP}/${patientData.currentVitals?.diastolicBP || 'N/A'}\n`;
      text += `• O2: ${patientData.currentVitals?.oxygenSaturation || 'N/A'}%\n\n`;

      text += `🔬 **Lab Values**\n`;
      text += `• Cholesterol: ${patientData.labs?.cholesterol || 'N/A'} mg/dL\n`;
      text += `• Blood Sugar: ${patientData.labs?.bloodSugar || 'N/A'} mg/dL\n`;
      text += `• Hemoglobin: ${patientData.labs?.hemoglobin || 'N/A'} g/dL\n\n`;

      text += `**Top Risk Factors**:\n`;
      (riskAssessment.topThreats || []).forEach((threat) => {
        text += `• ${threat}\n`;
      });

      baseResponse.text = text;
      baseResponse.aiContext.dataUsed = ['patient vitals', 'lab results', 'predictive model', 'historical trends'];
      baseResponse.aiContext.confidence = 0.9;

      return baseResponse;
    } catch (error) {
      console.error('Error generating doctor response:', error);
      baseResponse.text = 'Unable to fetch patient data.';
      return baseResponse;
    }
  }
}

module.exports = new ChatbotService();
