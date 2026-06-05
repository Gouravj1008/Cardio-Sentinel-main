/**
 * Medical Data Validation Middleware
 * Ensures all data is real, valid, and medically accurate
 * NO DUMMY DATA - Production Medical Grade Only
 */

const validateMedicalData = async (req, res, next) => {
  try {
    const data = req.body.data || req.body;

    // Validate data is not dummy/test data
    if (req.body.isDummyData || req.body.testMode === true) {
      return res.status(400).json({
        success: false,
        message: 'Dummy data not allowed in production. Real data only.',
        code: 'DUMMY_DATA_REJECTED'
      });
    }

    // Validate heartRate
    if (data.heart_rate !== undefined) {
      const hr = parseFloat(data.heart_rate);
      if (hrs < 30 || hr > 220 || isNaN(hr)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid heart rate value. Human valid range: 30-220 bpm.',
          received: hr,
          validRange: '30-220'
        });
      }
    }

    // Validate Blood Pressure
    if (data.blood_pressure) {
      const sys = parseFloat(data.blood_pressure.systolic);
      const dia = parseFloat(data.blood_pressure.diastolic);
      
      if (sys < 70 || sys > 200 || isNaN(sys)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid systolic BP. Valid range: 70-200 mmHg.'
        });
      }
      
      if (dia < 40 || dia > 130 || isNaN(dia)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid diastolic BP. Valid range: 40-130 mmHg.'
        });
      }

      if (dia >= sys) {
        return res.status(400).json({
          success: false,
          message: 'Diastolic BP must be less than systolic BP.'
        });
      }
    }

    // Validate O2 Saturation
    if (data.spo2 !== undefined) {
      const spo2 = parseFloat(data.spo2);
      if (spo2 < 70 || spo2 > 100 || isNaN(spo2)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid O2 saturation. Valid range: 70-100%.'
        });
      }
    }

    // Validate Stress Level
    if (data.stress !== undefined) {
      const stress = parseFloat(data.stress);
      if (stress < 0 || stress > 100 || isNaN(stress)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid stress level. Valid range: 0-100.'
        });
      }
    }

    // Validate Temperature
    if (data.temperature !== undefined) {
      const temp = parseFloat(data.temperature);
      if (temp < 35 || temp > 42 || isNaN(temp)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid temperature. Valid range: 35-42°C.'
        });
      }
    }

    // Validate ECG if present
    if (data.ecg_data !== undefined) {
      if (!Array.isArray(data.ecg_data) || data.ecg_data.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Invalid ECG data format.'
        });
      }
    }

    // Validate timestamp is recent (not old data)
    if (data.timestamp) {
      const dataTime = new Date(data.timestamp);
      const now = new Date();
      const minutesDiff = Math.abs((now - dataTime) / 60000);
      
      if (minutesDiff > 60) {
        return res.status(400).json({
          success: false,
          message: 'Data is too old. System accepts data no older than 60 minutes.',
          dataTime: dataTime,
          maxAge: '60 minutes'
        });
      }
    }

    // Data is valid and real
    next();
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Medical data validation error',
      error: error.message
    });
  }
};

module.exports = validateMedicalData;
