/**
 * Visualization Service
 * Generates charts, graphs, and visual data representations
 */

class VisualizationService {
  /**
   * Generate comprehensive dashboard data for visualization
   * @param {object} aggregatedData - Data from aggregation service
   * @returns {object} - Visualization-ready data
   */
  generateDashboardData(aggregatedData) {
    return {
      vitalsOverview: this.generateVitalsChart(aggregatedData),
      riskGauge: this.generateRiskGauge(aggregatedData),
      environmentalImpact: this.generateEnvironmentalChart(aggregatedData),
      combinedRiskBarChart: this.generateCombinedRiskChart(aggregatedData),
      trendLines: this.generateTrendCharts(aggregatedData),
      heatmap: this.generateDataHeatmap(aggregatedData)
    };
  }

  /**
   * Generate vitals overview chart data
   */
  generateVitalsChart(data) {
    const vitals = data.vitals || {};
    
    return {
      type: 'radar',
      labels: [
        'Heart Rate',
        'Blood Pressure',
        'Oxygen',
        'Stress',
        'Sleep Quality',
        'Activity'
      ],
      datasets: [
        {
          label: 'Patient Data',
          data: [
            this.normalizeHeartRate(vitals.heartRate),
            this.normalizeBP(vitals.systolic, vitals.diastolic),
            this.normalizeOxygen(vitals.oxygenSaturation),
            this.normalizeStress(vitals.stressLevel),
            this.normalizeSleep(vitals.sleepQuality),
            this.normalizeActivity(data.lifestyle?.activeMinutes)
          ],
          borderColor: '#FF6B6B',
          backgroundColor: 'rgba(255, 107, 107, 0.1)',
          fill: true
        },
        {
          label: 'Healthy Range',
          data: [70, 70, 80, 30, 80, 70],
          borderColor: '#51CF66',
          backgroundColor: 'rgba(81, 207, 102, 0.1)',
          fill: true
        }
      ]
    };
  }

  /**
   * Generate risk gauge visualization
   */
  generateRiskGauge(data) {
    const riskScore = this.calculateOverallRisk(data);
    
    return {
      type: 'gauge',
      value: riskScore,
      max: 100,
      min: 0,
      sectors: [
        { min: 0, max: 25, color: '#51CF66', label: 'Low Risk' },
        { min: 25, max: 50, color: '#FFD43B', label: 'Moderate Risk' },
        { min: 50, max: 75, color: '#FF922B', label: 'High Risk' },
        { min: 75, max: 100, color: '#FF6B6B', label: 'Critical Risk' }
      ],
      description: this.getRiskDescription(riskScore)
    };
  }

  /**
   * Generate environmental impact chart
   */
  generateEnvironmentalChart(data) {
    const env = data.environmental || {};
    const airQuality = env.airQuality || {};
    const weather = env.weather || {};
    
    return {
      type: 'bar',
      labels: [
        'Temperature',
        'Humidity',
        'AQI',
        'PM2.5',
        'Ozone'
      ],
      datasets: [
        {
          label: 'Environmental Factors',
          data: [
            (weather.temperature || 25) / 5, // Scale to 0-20
            weather.humidity || 60,
            airQuality.aqi || 50,
            airQuality.pm25 || 25,
            (airQuality.o3 || 100) / 5 // Scale
          ],
          backgroundColor: [
            '#4C6EF5',
            '#748FFC',
            '#B197FC',
            '#E0AAFF',
            '#D4A5FF'
          ],
          borderRadius: 5
        }
      ],
      healthThresholds: {
        temperature: { min: 18, max: 28, level: 'Comfortable' },
        humidity: { min: 40, max: 60, level: 'Optimal' },
        aqi: { max: 50, level: 'Good' }
      }
    };
  }

  /**
   * Generate combined risk bar chart (all factors)
   */
  generateCombinedRiskChart(data) {
    const vitals = data.vitals || {};
    const clinical = data.clinical || {};
    const env = data.environmental || {};
    
    const factors = [
      {
        name: 'Cardiovascular',
        value: this.calculateCardiovascularRisk(vitals, clinical),
        weight: 40
      },
      {
        name: 'Metabolic',
        value: this.calculateMetabolicRisk(clinical),
        weight: 25
      },
      {
        name: 'Lifestyle',
        value: this.calculateLifestyleRisk(data.lifestyle, clinical),
        weight: 20
      },
      {
        name: 'Environmental',
        value: this.calculateEnvironmentalRisk(env),
        weight: 15
      }
    ];
    
    return {
      type: 'stacked-bar',
      labels: factors.map(f => f.name),
      values: factors.map(f => f.value),
      weights: factors.map(f => f.weight),
      totalRisk: factors.reduce((acc, f) => acc + (f.value * f.weight / 100), 0),
      components: factors.map(f => ({
        name: f.name,
        score: f.value,
        weight: f.weight,
        contribution: (f.value * f.weight / 100).toFixed(1),
        status: this.getScoreStatus(f.value)
      }))
    };
  }

  /**
   * Generate trend charts from historical data
   */
  generateTrendCharts(data) {
    const historical = data.historicalTrend || [];
    
    if (historical.length < 2) {
      return { message: 'Insufficient historical data' };
    }
    
    return {
      heartRateTrend: {
        type: 'line',
        label: 'Heart Rate Trend',
        data: historical.map(h => ({
          timestamp: h.timestamp,
          value: h.heartRate
        })),
        healthRef: { min: 60, max: 100, target: 70 }
      },
      oxygenTrend: {
        type: 'line',
        label: 'Oxygen Saturation Trend',
        data: historical.map(h => ({
          timestamp: h.timestamp,
          value: h.oxygenLevel
        })),
        healthRef: { min: 95, max: 100, target: 98 }
      },
      stressTrend: {
        type: 'line',
        label: 'Stress Level Trend',
        data: historical.map(h => ({
          timestamp: h.timestamp,
          value: h.stressScore
        })),
        healthRef: { min: 0, max: 40, target: 20 }
      },
      summary: {
        heartRateAvg: this.calculateAverage(historical.map(h => h.heartRate)),
        heartRateVariability: this.calculateStdDev(historical.map(h => h.heartRate)),
        trend: this.detectTrend(historical)
      }
    };
  }

  /**
   * Generate data quality heatmap
   */
  generateDataHeatmap(data) {
    const quality = data.dataQuality || {};
    
    return {
      type: 'heatmap',
      title: 'Data Sources & Quality',
      matrix: [
        {
          source: 'Wearable Device',
          available: quality.dataAvailable?.wearable ? 100 : 0,
          reliability: quality.components?.wearablePresent ? 100 : 0,
          timeliness: this.calculateRecentness(data.vitals?.timestamp)
        },
        {
          source: 'Health Records',
          available: quality.dataAvailable?.healthRecords ? 100 : 0,
          reliability: quality.components?.healthRecordsPresent ? 100 : 0,
          timeliness: 80
        },
        {
          source: 'Environmental Data',
          available: quality.dataAvailable?.environmental ? 100 : 0,
          reliability: quality.components?.environmentalPresent ? 100 : 0,
          timeliness: 95
        }
      ],
      overallScore: quality.overallScore
    };
  }

  /**
   * Generate prediction comparison chart
   */
  generatePredictionComparison(predictions) {
    if (!predictions || !predictions.modelBreakdown) {
      return {};
    }
    
    const breakdown = predictions.modelBreakdown;
    
    return {
      type: 'horizontal-bar',
      title: 'Algorithm Consensus',
      algorithms: Object.entries(breakdown.probabilities).map(([name, prob]) => ({
        name: this.formatAlgorithmName(name),
        probability: (prob * 100).toFixed(1),
        prediction: breakdown.predictions[name] === 1 ? 'Disease Risk' : 'Healthy',
        color: breakdown.predictions[name] === 1 ? '#FF6B6B' : '#51CF66'
      })),
      consensusScore: breakdown.consensusScore,
      ensemble: {
        prediction: predictions.prediction === 1 ? 'High Risk' : 'Low Risk',
        confidence: predictions.confidence
      }
    };
  }

  /**
   * Generate comprehensive report visualization
   */
  generateReportVisualization(reportData) {
    return {
      summary: this.generateSummaryCards(reportData),
      keyMetrics: this.generateKeyMetricsChart(reportData),
      riskFactors: this.generateRiskFactorsChart(reportData),
      recommendations: this.generateRecommendationsList(reportData),
      timeline: this.generateTimelineChart(reportData)
    };
  }

  /**
   * Generate summary cards for dashboard
   */
  generateSummaryCards(data) {
    return [
      {
        title: 'Current Risk Level',
        value: this.getRiskLevel(data.vitals, data.clinical),
        icon: '⚠️',
        color: this.getRiskColor(data.vitals, data.clinical),
        trend: 'stable'
      },
      {
        title: 'Heart Rate',
        value: `${data.vitals?.heartRate || '--'} bpm`,
        icon: '❤️',
        healthRef: '60-100 bpm',
        status: this.getHeartRateStatus(data.vitals?.heartRate)
      },
      {
        title: 'Blood Pressure',
        value: `${data.vitals?.systolic || '--'}/${data.vitals?.diastolic || '--'} mmHg`,
        icon: '🩸',
        healthRef: '<120/80 mmHg',
        status: this.getBPStatus(data.vitals?.systolic, data.vitals?.diastolic)
      },
      {
        title: 'Oxygen Level',
        value: `${data.vitals?.oxygenSaturation || '--'}%`,
        icon: '💨',
        healthRef: '95-100%',
        status: this.getOxygenStatus(data.vitals?.oxygenSaturation)
      },
      {
        title: 'AQI',
        value: `${Math.round(data.environmental?.airQuality?.aqi || 50)}`,
        icon: '🌍',
        status: this.getAQIStatus(data.environmental?.airQuality?.aqi),
        impact: 'Moderate impact on cardiovascular strain'
      },
      {
        title: 'Data Quality',
        value: `${data.dataQuality?.overallScore?.toFixed(0)}%`,
        icon: '📊',
        color: this.getQualityColor(data.dataQuality?.overallScore),
        feedback: 'Excellent data for analysis'
      }
    ];
  }

  /**
   * Generate key metrics chart
   */
  generateKeyMetricsChart(data) {
    return {
      type: 'metric-cards',
      metrics: [
        {
          name: 'BMI',
          value: data.clinical?.bmi?.toFixed(1),
          status: this.getBMIStatus(data.clinical?.bmi),
          healthRange: '18.5 - 24.9'
        },
        {
          name: 'Cholesterol',
          value: `${data.clinical?.cholesterol} mg/dL`,
          status: this.getCholesterolStatus(data.clinical?.cholesterol),
          healthRange: '< 200 mg/dL'
        },
        {
          name: 'Sleep Quality',
          value: `${data.vitals?.sleepQuality || '--'}/10`,
          status: this.getSleepStatus(data.vitals?.sleepQuality),
          recommendation: 'Aim for 7-9 hours'
        },
        {
          name: 'Stress Level',
          value: `${data.vitals?.stressLevel || '--'}/10`,
          status: this.getStressStatus(data.vitals?.stressLevel),
          recommendation: 'Below 5 is optimal'
        }
      ]
    };
  }

  /**
   * Generate risk factors visualization
   */
  generateRiskFactorsChart(reportData) {
    const factors = reportData.keyFactors || [];
    
    return {
      type: 'list',
      title: 'Risk Factors Identified',
      factors: factors.map((factor, index) => ({
        rank: index + 1,
        factor,
        icon: this.getRiskFactorIcon(factor),
        impact: 'High',
        mitigation: this.getMitigationAdvice(factor)
      }))
    };
  }

  /**
   * Generate recommendations visualization
   */
  generateRecommendationsList(reportData) {
    const implications = reportData.clinicalImplications || [];
    
    return {
      type: 'recommendations',
      urgent: implications.filter(i => i.includes('immediate') || i.includes('URGENT')),
      important: implications.filter(i => 
        i.includes('within') && !i.includes('immediate')
      ),
      routine: implications.filter(i => 
        !i.includes('immediate') && !i.includes('within')
      )
    };
  }

  /**
   * Generate timeline chart for historical view
   */
  generateTimelineChart(reportData) {
    return {
      type: 'timeline',
      events: [
        {
          date: new Date(),
          event: 'Current Assessment',
          riskLevel: reportData.prediction?.riskLevel,
          color: this.getRiskColor(reportData.vitals, reportData.clinical)
        },
        // Add more historical events here
      ]
    };
  }

  // Helper Methods
  calculateOverallRisk(data) {
    const cardio = this.calculateCardiovascularRisk(data.vitals, data.clinical);
    const metabolic = this.calculateMetabolicRisk(data.clinical);
    const lifestyle = this.calculateLifestyleRisk(data.lifestyle, data.clinical);
    const environmental = this.calculateEnvironmentalRisk(data.environmental);
    
    return (cardio * 0.4 + metabolic * 0.25 + lifestyle * 0.2 + environmental * 0.15);
  }

  calculateCardiovascularRisk(vitals, clinical) {
    let risk = 0;
    if ((vitals?.heartRate || 70) > 100) risk += 20;
    if ((vitals?.systolic || 120) > 140) risk += 25;
    if ((vitals?.oxygenSaturation || 98) < 95) risk += 30;
    if ((clinical?.age || 50) > 60) risk += 15;
    return Math.min(100, risk);
  }

  calculateMetabolicRisk(clinical) {
    let risk = 0;
    if ((clinical?.bmi || 24) > 30) risk += 30;
    if ((clinical?.cholesterol || 200) > 240) risk += 25;
    if ((clinical?.bloodSugar || 100) > 126) risk += 25;
    if (clinical?.smoking === 1) risk += 20;
    return Math.min(100, risk);
  }

  calculateLifestyleRisk(lifestyle, clinical) {
    let risk = 0;
    if ((lifestyle?.activeMinutes || 0) < 30) risk += 25;
    if ((lifestyle?.sleepDuration || 7) < 6) risk += 20;
    if ((lifestyle?.stressScore || 50) > 70) risk += 30;
    if (clinical?.familyHistory === 1) risk += 25;
    return Math.min(100, risk);
  }

  calculateEnvironmentalRisk(env) {
    let risk = 0;
    if ((env?.airQuality?.aqi || 50) > 100) risk += 40;
    if ((env?.weather?.temperature || 25) > 35) risk += 20;
    if ((env?.weather?.humidity || 60) > 80) risk += 15;
    return Math.min(100, risk);
  }

  // Normalization methods
  normalizeHeartRate(hr) {
    if (!hr) return 50;
    return Math.min(100, (hr / 120) * 100);
  }

  normalizeBP(systolic, diastolic) {
    if (!systolic) return 50;
    return Math.min(100, (systolic / 180) * 100);
  }

  normalizeOxygen(o2) {
    if (!o2) return 80;
    return Math.min(100, o2);
  }

  normalizeStress(stress) {
    if (!stress) return 50;
    return Math.min(100, stress * 10);
  }

  normalizeSleep(sleep) {
    if (!sleep) return 60;
    return Math.min(100, (sleep / 10) * 100);
  }

  normalizeActivity(minutes) {
    if (!minutes) return 50;
    return Math.min(100, (minutes / 120) * 100);
  }

  // Status helpers
  getScoreStatus(score) {
    if (score < 25) return 'Low Risk';
    if (score < 50) return 'Moderate Risk';
    if (score < 75) return 'High Risk';
    return 'Critical Risk';
  }

  getRiskLevel(vitals, clinical) {
    const risk = this.calculateCardiovascularRisk(vitals, clinical);
    if (risk > 75) return 'CRITICAL';
    if (risk > 50) return 'HIGH';
    if (risk > 25) return 'MODERATE';
    return 'LOW';
  }

  getRiskColor(vitals, clinical) {
    const level = this.getRiskLevel(vitals, clinical);
    const colors = {
      'LOW': '#51CF66',
      'MODERATE': '#FFD43B',
      'HIGH': '#FF922B',
      'CRITICAL': '#FF6B6B'
    };
    return colors[level] || '#999';
  }

  getRiskDescription(score) {
    if (score < 25) return 'Your cardiovascular health is good. Maintain current lifestyle.';
    if (score < 50) return 'Moderate risk detected. Consider lifestyle modifications.';
    if (score < 75) return 'High risk detected. Seek medical consultation.';
    return 'Critical risk detected. Immediate medical attention recommended.';
  }

  getRiskFactorIcon(factor) {
    const icons = {
      'Advanced age': '👴',
      'Smoking status': '🚭',
      'Elevated BMI': '⚖️',
      'High cholesterol': '🩸',
      'Elevated heart rate': '❤️',
      'Family history': '👨‍👩‍👧',
      'Poor air quality': '🌫️',
      'High stress levels': '😰'
    };
    return icons[factor] || '⚠️';
  }

  getMitigationAdvice(factor) {
    const advice = {
      'Advanced age': 'Regular health checkups recommended',
      'Smoking status': 'Consider smoking cessation program',
      'Elevated BMI': 'Focus on diet and exercise',
      'High cholesterol': 'Dietary changes or medication may be needed',
      'Elevated heart rate': 'Reduce caffeine, increase relaxation',
      'Family history': 'Increase preventive care frequency',
      'Poor air quality': 'Use air purifier, spend time in clean areas',
      'High stress levels': 'Try meditation, yoga, or counseling'
    };
    return advice[factor] || 'Monitor and discuss with healthcare provider';
  }

  // Status getters
  getHeartRateStatus(hr) {
    if (!hr) return 'Unknown';
    if (hr < 60 || hr > 100) return 'Abnormal';
    return 'Normal';
  }

  getBPStatus(systolic, diastolic) {
    if (!systolic) return 'Unknown';
    if (systolic < 120 && diastolic < 80) return 'Normal';
    if (systolic < 130 && diastolic < 80) return 'Elevated';
    return 'High';
  }

  getOxygenStatus(o2) {
    if (!o2) return 'Unknown';
    if (o2 >= 95) return 'Normal';
    if (o2 >= 90) return 'Low';
    return 'Critical';
  }

  getAQIStatus(aqi) {
    if (!aqi) return 'Unknown';
    if (aqi <= 50) return 'Good';
    if (aqi <= 100) return 'Moderate';
    if (aqi <= 150) return 'Unhealthy for Sensitive';
    return 'Unhealthy';
  }

  getQualityColor(score) {
    if (score >= 80) return '#51CF66';
    if (score >= 60) return '#FFD43B';
    return '#FF922B';
  }

  formatAlgorithmName(name) {
    const names = {
      'rf': 'Random Forest',
      'xgb': 'XGBoost',
      'svm': 'Support Vector Machine',
      'gb': 'Gradient Boosting',
      'nn': 'Neural Network'
    };
    return names[name] || name.toUpperCase();
  }

  calculateAverage(arr) {
    if (!arr || arr.length === 0) return 0;
    return arr.reduce((a, b) => a + b, 0) / arr.length;
  }

  calculateStdDev(arr) {
    const avg = this.calculateAverage(arr);
    const sq = arr.map(v => Math.pow(v - avg, 2));
    return Math.sqrt(this.calculateAverage(sq));
  }

  detectTrend(historical) {
    if (historical.length < 3) return 'Insufficient';
    const recent = historical.slice(-3).map(h => h.heartRate);
    const avg1 = this.calculateAverage(recent.slice(0, 1));
    const avg2 = this.calculateAverage(recent.slice(-2));
    if (avg2 > avg1 * 1.05) return 'Increasing';
    if (avg2 < avg1 * 0.95) return 'Decreasing';
    return 'Stable';
  }

  calculateRecentness(timestamp) {
    if (!timestamp) return 0;
    const diff = Date.now() - new Date(timestamp);
    const hoursOld = diff / (1000 * 60 * 60);
    if (hoursOld < 1) return 100;
    if (hoursOld < 24) return 80;
    if (hoursOld < 72) return 60;
    return 30;
  }

  getBMIStatus(bmi) {
    if (!bmi) return 'Unknown';
    if (bmi < 18.5) return 'Underweight';
    if (bmi < 25) return 'Normal';
    if (bmi < 30) return 'Overweight';
    return 'Obese';
  }

  getCholesterolStatus(chol) {
    if (!chol) return 'Unknown';
    if (chol < 200) return 'Desirable';
    if (chol < 240) return 'Borderline';
    return 'High';
  }

  getSleepStatus(sleep) {
    if (!sleep) return 'Unknown';
    if (sleep < 5) return 'Insufficient';
    if (sleep < 7) return 'Below Optimal';
    if (sleep <= 9) return 'Optimal';
    return 'Excessive';
  }

  getStressStatus(stress) {
    if (!stress) return 'Unknown';
    if (stress < 3) return 'Low';
    if (stress < 6) return 'Moderate';
    return 'High';
  }
}

module.exports = new VisualizationService();
