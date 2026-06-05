const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const Report = require('../models/Report');
const User = require('../models/User');

async function exportData() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log("Connected to MongoDB for extracting uploaded reports...");

        const reports = await Report.find({}).populate('patient');

        // We will extract structured signals to train our Python model
        const trainingData = [];

        reports.forEach(report => {
            const extracted = report.extractedData || {};
            const metrics = extracted.metrics || {};

            const rawText = (report.extractedData?.rawText || "").toLowerCase();
            const summaryText = (report.extractedData?.summaryText || "").toLowerCase();
            const fullText = rawText + " " + summaryText;

            // Extract specific clinical anomalies from the report text
            const hasStAbnormality = fullText.includes('st depression') || fullText.includes('st elevation') ? 1 : 0;
            const hasArrhythmia = fullText.includes('arrhythmia') || fullText.includes('atrial fibrillation') ? 1 : 0;
            const hasIschemia = fullText.includes('ischemia') || fullText.includes('ischemic') ? 1 : 0;
            const hasLowEf = fullText.includes('ejection fraction') && (fullText.includes('35') || fullText.includes('40')) ? 1 : 0;
            const hasHypertrophy = fullText.includes('hypertrophy') || fullText.includes('lvh') ? 1 : 0;

            // If the report detected anomalies, the target risk is 1 (high risk)
            const isHighRisk = (hasStAbnormality || hasArrhythmia || hasIschemia || hasLowEf || hasHypertrophy) ? 1 : 0;

            // Try to get numerical vitals from the report metrics
            const systolic_bp = metrics.bloodPressure ? parseFloat(metrics.bloodPressure.split('/')[0]) : null;
            const diastolic_bp = metrics.bloodPressure ? parseFloat(metrics.bloodPressure.split('/')[1]) : null;
            const cholesterol = metrics.cholesterol ? parseFloat(metrics.cholesterol) : null;
            const hdl = metrics.hdl ? parseFloat(metrics.hdl) : null;
            const heartRate = metrics.heartRate ? parseFloat(metrics.heartRate) : null;

            trainingData.push({
                patientId: report.patient ? report.patient._id : "unknown",
                target: isHighRisk,
                systolic_bp: systolic_bp || (isHighRisk ? 145 : 115), // fallback heuristics if missing
                diastolic_bp: diastolic_bp || (isHighRisk ? 92 : 75),
                cholesterol: cholesterol || (isHighRisk ? 230 : 180),
                hdl: hdl || (isHighRisk ? 35 : 55),
                pulse_pressure: (systolic_bp && diastolic_bp) ? (systolic_bp - diastolic_bp) : (isHighRisk ? 53 : 40),
                chol_hdl_ratio: (cholesterol && hdl) ? (cholesterol / hdl) : (isHighRisk ? 6.5 : 3.2),
                hasStAbnormality,
                hasArrhythmia,
                hasIschemia,
                hasLowEf,
                hasHypertrophy,
                age: report.patient?.healthProfile?.lifestyle?.age || (isHighRisk ? 65 : 45),
                male: report.patient?.healthProfile?.lifestyle?.gender === 'male' ? 1 : 0
            });
        });

        const outputDir = path.join(__dirname, '../ml-models/data');
        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }

        const outputPath = path.join(outputDir, 'uploaded_reports_training.json');
        fs.writeFileSync(outputPath, JSON.stringify(trainingData, null, 2));

        console.log(`Successfully extracted ${trainingData.length} uploaded report vectors to JSON.`);
        console.log("READY FOR PYTHON MODEL RETRAINING.");

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

exportData();
