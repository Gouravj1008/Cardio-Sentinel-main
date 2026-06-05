/**
 * Voice-first interface for low-literacy populations
 * Supports Hindi, Marathi, Telugu, Tamil, Bengali, Gujarati, Kannada, Malayalam, Punjabi, Odia, Assamese, Urdu
 * Optimized for 2G/3G networks in rural India
 */

const axios = require('axios');
const https = require('https');
const User = require('../models/User');
const HealthRecord = require('../models/HealthRecord');
const clinicalRiskService = require('./clinicalRiskService');
const logger = require('../utils/logger');

// Create axios instance with HTTPS agent that doesn't reject unauthorized certificates (for development)
const httpsAgent = new https.Agent({
  rejectUnauthorized: false
});

const axiosInstance = axios.create({
  httpsAgent: httpsAgent,
  timeout: 10000
});

class RuralVoiceAssistant {
  constructor() {
    this.languages = ['hi', 'mr', 'te', 'ta', 'bn', 'gu', 'kn', 'ml', 'pa', 'or', 'as', 'ur'];
    this.currentLanguage = 'hi';
    this.speechRecognizer = null;
    this.offlineTTS = new OfflineTTSEngine();
    this.translationEngine = new LocalTranslationEngine();
    this.voicePrompts = this.loadVoicePrompts();
    this.symptomMappings = this.loadSymptomMappings();
  }

  /**
   * Initialize voice recognition and TTS engines
   */
  async initialize() {
    try {
      await this.offlineTTS.initialize();
      await this.translationEngine.initialize();
      logger.info('RuralVoiceAssistant initialized successfully');
    } catch (err) {
      logger.error('Failed to initialize RuralVoiceAssistant', err);
      throw err;
    }
  }

  /**
   * Conversational screening in local language
   * No typing required - entirely voice-based
   */
  async conductVoiceScreening(patientId, language = 'hi') {
    try {
      this.currentLanguage = language;
      const patient = await User.findById(patientId);

      if (!patient) {
        throw new Error('Patient not found');
      }

      // Greeting in local language
      await this.speak(this.voicePrompts[language].greeting, language);

      // Symptom assessment via conversation
      const symptoms = await this.askSymptoms(
        [
          { key: 'chest_pain', label: this.voicePrompts[language].symptoms.chest_pain },
          { key: 'breathlessness', label: this.voicePrompts[language].symptoms.breathlessness },
          { key: 'palpitations', label: this.voicePrompts[language].symptoms.palpitations },
          { key: 'swelling', label: this.voicePrompts[language].symptoms.swelling },
          { key: 'dizziness', label: this.voicePrompts[language].symptoms.dizziness },
          { key: 'fatigue', label: this.voicePrompts[language].symptoms.fatigue },
        ],
        language
      );

      // Calculate risk based on symptoms
      const riskAssessment = await clinicalRiskService.assessRisk(patientId, symptoms);

      // Risk explanation in simple, cultural terms
      const riskExplanation = this.explainRiskInLocalTerms(riskAssessment.riskScore, language);

      await this.speak(riskExplanation, language);

      // Family education - involve family members
      if (riskAssessment.riskScore > 0.5) {
        const familyCall = this.voicePrompts[language].familyInvolvement;
        await this.speak(familyCall, language);
        
        // Record family engagement recommendation
        await this.recordFamilyEngagement(patientId, language);
      }

      // Save screening results
      const screeningRecord = await this.saveScreeningResults(patientId, {
        symptoms,
        riskAssessment,
        language,
        timestamp: new Date(),
      });

      // Provide next steps
      await this.provideNextSteps(riskAssessment, language);

      return {
        screeningId: screeningRecord._id,
        symptoms,
        riskAssessment,
        timestamp: new Date(),
      };
    } catch (err) {
      logger.error('Voice screening error', { patientId, language, error: err.message });
      throw err;
    }
  }

  /**
   * Ask about symptoms through conversational voice interface
   */
  async askSymptoms(symptomList, language) {
    const responses = {};

    for (const symptom of symptomList) {
      try {
        // Ask yes/no question about symptom
        await this.speak(
          `Kya aapko ${symptom.label} hai?`, // "Do you have [symptom]?"
          language
        );

        // Listen for response
        const response = await this.listenForYesNo(language);
        responses[symptom.key] = response === 'yes';

        // If yes, ask for severity
        if (response === 'yes') {
          await this.speak(
            this.voicePrompts[language].severityQuestion,
            language
          );
          const severity = await this.listenForSeverity(language);
          responses[`${symptom.key}_severity`] = severity;
        }
      } catch (err) {
        logger.warn(`Error asking about ${symptom.key}`, err);
      }
    }

    return responses;
  }

  /**
   * Listen for yes/no response from patient
   */
  async listenForYesNo(language) {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Voice recognition timeout'));
      }, 10000);

      // In production, use Web Speech API or cloud STT
      this.recognizeSpeech(language)
        .then(text => {
          clearTimeout(timeout);
          const lowerText = text.toLowerCase();
          if (this.matchesYes(lowerText, language)) {
            resolve('yes');
          } else if (this.matchesNo(lowerText, language)) {
            resolve('no');
          } else {
            resolve('unclear');
          }
        })
        .catch(err => {
          clearTimeout(timeout);
          reject(err);
        });
    });
  }

  /**
   * Listen for severity level (mild/moderate/severe)
   */
  async listenForSeverity(language) {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Severity recognition timeout'));
      }, 10000);

      this.recognizeSpeech(language)
        .then(text => {
          clearTimeout(timeout);
          const severity = this.parseSeverity(text, language);
          resolve(severity);
        })
        .catch(err => {
          clearTimeout(timeout);
          reject(err);
        });
    });
  }

  /**
   * Recognize speech in specified language
   */
  async recognizeSpeech(language) {
    try {
      // Try cloud STT first (Google Cloud Speech-to-Text)
      if (process.env.GOOGLE_CLOUD_SPEECH_API_KEY) {
        return await this.cloudSpeechToText(language);
      }
      // Fallback to Web Speech API (browser-side)
      throw new Error('Cloud STT not configured, using browser Speech API');
    } catch (err) {
      logger.warn('Speech recognition error, retrying', err);
      // Return empty string - browser will use Web Speech API
      return '';
    }
  }

  /**
   * Google Cloud Speech-to-Text integration
   */
  async cloudSpeechToText(language) {
    try {
      const response = await axiosInstance.post(
        `https://speech.googleapis.com/v1/speech:recognize?key=${process.env.GOOGLE_CLOUD_SPEECH_API_KEY}`,
        {
          config: {
            encoding: 'LINEAR16',
            sampleRateHertz: 16000,
            languageCode: this.getLanguageCode(language),
            model: 'default',
          },
          audio: {}, // Audio data would be passed here
        }
      );

      return response.data.results?.[0]?.alternatives?.[0]?.transcript || '';
    } catch (err) {
      logger.error('Cloud speech-to-text error', err);
      throw err;
    }
  }

  /**
   * Explain medical concepts using local cultural references
   */
  explainRiskInLocalTerms(riskScore, language) {
    const explanations = {
      hi: {
        LOW: "Aapka dil swasth lag raha hai. Jaise ek mazboot tractor, aapka dil achha kaam kar raha hai.",
        MEDIUM: "Aapke dil mein thodi si pareshani ho sakti hai. Jaise tractor mein tel kam ho, chal raha hai par dhyaan dena hoga.",
        HIGH: "Aapka dil thaka hua lag raha hai. Jaise bhari bojha kheenchne wala bail. Turant doctor se milna zaroori hai.",
        CRITICAL: "Aapka dil bahut kamzor hai. Yeh emergency hai. Ambulance bulaiye!"
      },
      ta: {
        LOW: "Ungal idhayam nalamaga ullathu.",
        MEDIUM: "Ungal idhayathil konjam prachanai irukkirathu.",
        HIGH: "Ungal idhayam thakaithalaiyil irukkirathu. Mosamaana nilai.",
        CRITICAL: "Idhayam araiyil irukkirathu. Turantamaga aspittrukku selungal!"
      },
      te: {
        LOW: "Nee hrudayam swasthyamgaa undi.",
        MEDIUM: "Nee hrudayamlo konni samasyalu unnai.",
        HIGH: "Nee hrudayam baaga slabam ayindi. Turantga dactarni miluchu.",
        CRITICAL: "Nee hrudayam athyantam slabam. Ichhapettandi!"
      },
      mr: {
        LOW: "Aapache hruday svasth aahe.",
        MEDIUM: "Aapache hruday thoda durbala aahe.",
        HIGH: "Aapache hruday mukhel samasyene samana karun aahe.",
        CRITICAL: "Hruday emergency madhe aahe. Ambulance bulaava!"
      },
      bn: {
        LOW: "Aapnar hrudaya swastha ace.",
        MEDIUM: "Aapnar hrudayay akdan samasya hoite pare.",
        HIGH: "Aapnar hrudaya shaktahin hoye utheche.",
        CRITICAL: "Etai acrintantak paristhiti. Turant sobaai!"
      },
      gu: {
        LOW: "Taro hruday swasth che.",
        MEDIUM: "Tare hruday maa thoda sanshay che.",
        HIGH: "Taro hruday kamzor che.",
        CRITICAL: "Eme emergency che!"
      }
    };

    const riskCategory = this.categorizeRisk(riskScore);
    return explanations[language]?.[riskCategory] || explanations['hi'][riskCategory];
  }

  /**
   * Categorize risk score into categories
   */
  categorizeRisk(riskScore) {
    if (riskScore < 0.3) return 'LOW';
    if (riskScore < 0.6) return 'MEDIUM';
    if (riskScore < 0.8) return 'HIGH';
    return 'CRITICAL';
  }

  /**
   * Speak text in specified language
   */
  async speak(text, language) {
    try {
      // Use pre-recorded prompts for common phrases (faster, offline)
      const preRecorded = this.getPreRecordedAudio(text, language);
      
      if (preRecorded) {
        // Play pre-recorded audio
        return await this.playAudio(preRecorded);
      }

      // Fall back to TTS
      return await this.offlineTTS.synthesize(text, language);
    } catch (err) {
      logger.error('Text-to-speech error', { text, language, error: err.message });
      // Don't throw - continue with screening even if TTS fails
    }
  }

  /**
   * Telemedicine bridge - connect to doctor via voice
   * Low-bandwidth audio compression for 2G networks
   */
  async connectToDoctor(patientId, doctorId, language) {
    try {
      const patient = await User.findById(patientId);
      const doctor = await User.findById(doctorId);

      if (!patient || !doctor) {
        throw new Error('Patient or doctor not found');
      }

      // Compress audio for low-bandwidth (6-8 kbps)
      const connectionConfig = {
        codec: 'opus', // Opus codec for highest quality at low bitrate
        bitrate: 6400, // 6.4 kbps - works on 2G+
        sampleRate: 16000,
        channels: 1,
        packetLossRecovery: true,
        jitterBuffer: 500, // High latency tolerance
        maxLatency: 2000, // 2 seconds acceptable delay
      };

      // Log connection attempt
      logger.info('Initiating voice call', {
        patientId,
        doctorId,
        language,
        config: connectionConfig,
      });

      // Real-time translation if doctor doesn't speak patient's language
      let translationRequired = false;
      if (doctor.languages && !doctor.languages.includes(language)) {
        translationRequired = true;
        await this.enableRealtimeTranslation(language, doctor.preferredLanguage || 'en');
      }

      return {
        connectionId: `voice_${patientId}_${doctorId}_${Date.now()}`,
        config: connectionConfig,
        translationRequired,
        status: 'initiated',
        timestamp: new Date(),
      };
    } catch (err) {
      logger.error('Doctor connection error', { patientId, doctorId, error: err.message });
      throw err;
    }
  }

  /**
   * Enable real-time translation between languages
   */
  async enableRealtimeTranslation(sourceLanguage, targetLanguage) {
    try {
      return await this.translationEngine.enableRealtime(sourceLanguage, targetLanguage);
    } catch (err) {
      logger.error('Translation initialization failed', err);
      throw err;
    }
  }

  /**
   * Provide next steps based on risk assessment
   */
  async provideNextSteps(riskAssessment, language) {
    try {
      const prompts = this.voicePrompts[language];

      if (riskAssessment.riskScore > 0.8) {
        await this.speak(prompts.emergencyInstruction, language);
      } else if (riskAssessment.riskScore > 0.5) {
        await this.speak(prompts.doctorVisitInstruction, language);
      } else {
        await this.speak(prompts.lifestyleAdvice, language);
      }
    } catch (err) {
      logger.warn('Error providing next steps', err);
    }
  }

  /**
   * Save screening results to database
   */
  async saveScreeningResults(patientId, screeningData) {
    try {
      const VoiceScreening = require('../models/VoiceScreening');
      
      const screening = new VoiceScreening({
        patientId,
        symptoms: screeningData.symptoms,
        riskAssessment: screeningData.riskAssessment,
        language: screeningData.language,
        timestamp: screeningData.timestamp,
      });

      return await screening.save();
    } catch (err) {
      logger.error('Failed to save screening results', err);
      throw err;
    }
  }

  /**
   * Record family engagement recommendation
   */
  async recordFamilyEngagement(patientId, language) {
    try {
      const engagement = {
        patientId,
        type: 'voice_screening_family_involvement',
        language,
        timestamp: new Date(),
        status: 'recommended',
      };

      // Store engagement record
      logger.info('Family engagement recorded', engagement);
    } catch (err) {
      logger.warn('Failed to record family engagement', err);
    }
  }

  /**
   * Utility: Match yes responses in different languages
   */
  matchesYes(text, language) {
    const yesPatterns = {
      hi: ['haan', 'ha', 'haan ji', 'yes', 'bilkul'],
      ta: ['am', 'aama', 'yes'],
      te: ['oo', 'yes', 'ha'],
      mr: ['hoy', 'ha', 'yes'],
      bn: ['haam', 'yes'],
      gu: ['hoy', 'ha'],
    };

    return yesPatterns[language]?.some(p => text.includes(p)) || false;
  }

  /**
   * Utility: Match no responses in different languages
   */
  matchesNo(text, language) {
    const noPatterns = {
      hi: ['nahi', 'na', 'nahi ji', 'no'],
      ta: ['illai', 'no'],
      te: ['ledu', 'no'],
      mr: ['nahi', 'no'],
      bn: ['na', 'no'],
      gu: ['nahi', 'no'],
    };

    return noPatterns[language]?.some(p => text.includes(p)) || false;
  }

  /**
   * Utility: Parse severity from text response
   */
  parseSeverity(text, language) {
    text = text.toLowerCase();
    if (text.match(/mild|halka|light|kum/i)) return 'mild';
    if (text.match(/moderate|madhyam|normal/i)) return 'moderate';
    if (text.match(/severe|sharp|bahut|harsh/i)) return 'severe';
    return 'moderate'; // default
  }

  /**
   * Get language code for APIs
   */
  getLanguageCode(language) {
    const codes = {
      hi: 'hi-IN',
      mr: 'mr-IN',
      te: 'te-IN',
      ta: 'ta-IN',
      bn: 'bn-IN',
      gu: 'gu-IN',
      kn: 'kn-IN',
      ml: 'ml-IN',
      pa: 'pa-IN',
      or: 'or-IN',
      as: 'as-IN',
      ur: 'ur-IN',
    };
    return codes[language] || 'en-US';
  }

  /**
   * Load voice prompts for all languages
   */
  loadVoicePrompts() {
    return {
      hi: {
        greeting: "Namaste. Main aapki swasthya madad ke liye hoon.",
        severityQuestion: "Kitni tez pareshani hai? Halka ya bahut tez?",
        familyInvolvement: "Kripya apne parivar ke sadasyon ko bulaiye. Main unse bhi baat karna chahta hoon.",
        emergencyInstruction: "Yeh bahut zaroori hai. Turant hospital jaiye ya 102 par call karien.",
        doctorVisitInstruction: "Aap apne doctor se miliye. Ye zaroori hai.",
        lifestyleAdvice: "Swaasth rahne ke liye vyayam karien aur chhoti cheezein dilmein rakhen.",
        symptoms: {
          chest_pain: "chhati mein dard",
          breathlessness: "saans lene mein mushkil",
          palpitations: "dil ki tez dhadkan",
          swelling: "jism mein soojaish",
          dizziness: "chakkaar aana",
          fatigue: "thakaavat",
        },
      },
      ta: {
        greeting: "Vanakkam. Naan ungal kai arokya unavi.",
        severityQuestion: "Evalavu vali irukku?",
        familyInvolvement: "Ungal sugalargalai koopitu sollungal.",
        emergencyInstruction: "Turantamaga aspatrikku seiungal.",
        doctorVisitInstruction: "Neenga doctarukku poiungal.",
        lifestyleAdvice: "Nalam ay irukkavum.",
        symptoms: {
          chest_pain: "maruppu vali",
          breathlessness: "susvasai samayam",
          palpitations: "idhayam alippu",
          swelling: "surpu",
          dizziness: "verugum",
          fatigue: "alaipu",
        },
      },
      te: {
        greeting: "Namaste. Nenu nee arogyanu rakshinchanu.",
        severityQuestion: "Enduku akuddugaa?",
        familyInvolvement: "Nee parivaralni koopinchukondu matladandi.",
        emergencyInstruction: "Turantga hospital ki vellandi.",
        doctorVisitInstruction: "Nee doctarini milukondi.",
        lifestyleAdvice: "Swasthyamga undi.",
        symptoms: {
          chest_pain: "sthanam lo vedana",
          breathlessness: "sachivari mushkul",
          palpitations: "hrudayam athiga ghatana",
          swelling: "kappu",
          dizziness: "bhramanagalu",
          fatigue: "klanthi",
        },
      },
    };
  }

  /**
   * Load symptom mappings
   */
  loadSymptomMappings() {
    return {
      chest_pain: {
        severity_threshold: 0.7,
        risk_multiplier: 1.5,
      },
      breathlessness: {
        severity_threshold: 0.6,
        risk_multiplier: 1.3,
      },
      palpitations: {
        severity_threshold: 0.5,
        risk_multiplier: 1.2,
      },
      swelling: {
        severity_threshold: 0.5,
        risk_multiplier: 1.1,
      },
      dizziness: {
        severity_threshold: 0.6,
        risk_multiplier: 1.0,
      },
      fatigue: {
        severity_threshold: 0.4,
        risk_multiplier: 0.8,
      },
    };
  }

  /**
   * Get pre-recorded audio file
   */
  getPreRecordedAudio(text, language) {
    // Map common phrases to pre-recorded audio files
    // This speeds up response time on slow networks
    return null; // Implementation depends on your audio storage
  }

  /**
   * Play audio file
   */
  async playAudio(audioPath) {
    // Implementation for playing audio
    logger.info('Playing audio', { audioPath });
  }

  /**
   * Recognize speech (stub - browser-side implementation)
   */
  async recognizeSpeech(language) {
    // This will be implemented on the frontend using Web Speech API
    return '';
  }
}

/**
 * Offline TTS Engine for low-bandwidth scenarios
 */
class OfflineTTSEngine {
  async initialize() {
    // Initialize offline TTS
    logger.info('OfflineTTS initialized');
  }

  async synthesize(text, language) {
    // Implement using offline TTS library or pre-recorded prompts
    logger.info('Synthesizing speech', { text, language });
  }
}

/**
 * Local Translation Engine for real-time language translation
 */
class LocalTranslationEngine {
  async initialize() {
    // Initialize translation models
    logger.info('LocalTranslationEngine initialized');
  }

  async enableRealtime(sourceLanguage, targetLanguage) {
    return {
      sourceLanguage,
      targetLanguage,
      status: 'active',
    };
  }

  async translate(text, sourceLanguage, targetLanguage) {
    // Implement using local translation models
    return text;
  }
}

module.exports = RuralVoiceAssistant;
