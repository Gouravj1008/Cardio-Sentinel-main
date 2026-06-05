import React, { useContext, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { WearableContext } from '../context/WearableContext';
import ConnectionStatus from '../components/ConnectionStatus';
import LineChart from '../components/LineChart';
import MetricCard from '../components/MetricCard';

const defaultReading = {
  heartRate: '78',
  spo2: '98',
  steps: '4200',
  systolic: '122',
  diastolic: '78',
  stress: '32',
  skinTemp: '36.6',
};

const DashboardScreen = ({ navigation }) => {
  const {
    session,
    isAuthenticated,
    wearableData,
    history,
    risk,
    error,
    isConnected,
    socketConnected,
    syncing,
    lastSync,
    logout,
    refreshLatest,
    refreshHistory,
    syncToBackend,
  } = useContext(WearableContext);

  const [refreshing, setRefreshing] = useState(false);
  const [manual, setManual] = useState(defaultReading);

  useEffect(() => {
    if (!isAuthenticated) {
      navigation.replace('Login');
    }
  }, [isAuthenticated, navigation]);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshLatest();
    await refreshHistory();
    setRefreshing(false);
  };

  const updateManual = (key, value) => {
    setManual((current) => ({ ...current, [key]: value }));
  };

  const handleUpload = async () => {
    const success = await syncToBackend({
      timestamp: new Date().toISOString(),
      source: 'android-manual-reading',
      heartRate: manual.heartRate,
      spo2: manual.spo2,
      steps: manual.steps,
      stress: manual.stress,
      skinTemp: manual.skinTemp,
      bloodPressure: {
        systolic: manual.systolic,
        diastolic: manual.diastolic,
      },
    });
    Alert.alert(success ? 'Synced' : 'Sync failed', success ? 'Reading saved to backend database' : 'Check backend connection');
  };

  const runRiskTest = async () => {
    const highRiskReading = {
      heartRate: '138',
      spo2: '91',
      steps: manual.steps || '4200',
      systolic: '166',
      diastolic: '98',
      stress: '88',
      skinTemp: '37.8',
    };
    setManual(highRiskReading);
    const success = await syncToBackend({
      timestamp: new Date().toISOString(),
      source: 'android-risk-test',
      heartRate: highRiskReading.heartRate,
      spo2: highRiskReading.spo2,
      steps: highRiskReading.steps,
      stress: highRiskReading.stress,
      skinTemp: highRiskReading.skinTemp,
      bloodPressure: {
        systolic: highRiskReading.systolic,
        diastolic: highRiskReading.diastolic,
      },
    });
    Alert.alert(success ? 'High-risk sample sent' : 'Sample failed', success ? 'Watch the risk card update live' : 'Check backend connection');
  };

  if (!isAuthenticated) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator color="#38bdf8" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#38bdf8" />}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>Live Patient Monitor</Text>
          <Text style={styles.title}>CardioSentinel</Text>
          <Text style={styles.subtitle}>{session.user?.name || session.user?.email}</Text>
        </View>
        <TouchableOpacity onPress={logout} style={styles.logoutButton}>
          <Text style={styles.logoutText}>Log out</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.statusRow}>
        <ConnectionStatus isConnected={isConnected} syncing={syncing} label="Backend" />
        <ConnectionStatus isConnected={socketConnected} syncing={false} label="Live socket" />
      </View>

      {error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <View style={[styles.riskPanel, { borderColor: risk.color }]}>
        <View>
          <Text style={styles.riskLabel}>Heart Disease Risk</Text>
          <Text style={[styles.riskLevel, { color: risk.color }]}>{risk.level}</Text>
        </View>
        <View style={styles.scoreBox}>
          <Text style={[styles.score, { color: risk.color }]}>{risk.score}</Text>
          <Text style={styles.scoreUnit}>/100</Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${risk.score}%`, backgroundColor: risk.color }]} />
        </View>
        <Text style={styles.confidence}>Signal confidence {risk.confidence}%</Text>
        <Text style={styles.factorText}>{risk.factors.join(' | ')}</Text>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Latest Backend Vitals</Text>
        <Text style={styles.sectionHint}>
          {wearableData?.timestamp ? new Date(wearableData.timestamp).toLocaleString() : 'Waiting for data'}
        </Text>
      </View>

      <View style={styles.metricsGrid}>
        <MetricCard label="Heart Rate" value={wearableData?.heartRate ?? '--'} unit="bpm" icon="HR" status={risk.score >= 70 ? 'alert' : 'normal'} />
        <MetricCard label="SpO2" value={wearableData?.spo2 ?? '--'} unit="%" icon="O2" status={wearableData?.spo2 && wearableData.spo2 < 95 ? 'alert' : 'normal'} />
        <MetricCard label="Stress" value={wearableData?.stress ?? '--'} unit="%" icon="ST" status={wearableData?.stress && wearableData.stress > 70 ? 'warning' : 'normal'} />
        <MetricCard label="Steps" value={wearableData?.steps ?? '--'} unit="steps" icon="SP" status="normal" />
        <MetricCard label="Systolic" value={wearableData?.bloodPressure?.systolic ?? '--'} unit="mmHg" icon="BP" status={wearableData?.bloodPressure?.systolic > 140 ? 'alert' : 'normal'} />
        <MetricCard label="Temp" value={wearableData?.skinTemp ?? '--'} unit="C" icon="TP" status="normal" />
      </View>

      <View style={styles.chartSection}>
        <Text style={styles.sectionTitle}>Recent Heart Rate</Text>
        <LineChart values={history.map((item) => item.heartRate).filter(Boolean).slice(0, 18).reverse()} />
      </View>

      <View style={styles.manualPanel}>
        <Text style={styles.sectionTitle}>Manual / Watch Test Upload</Text>
        <Text style={styles.sectionHint}>Use this to verify phone, backend, database, socket, and risk updates.</Text>

        <View style={styles.inputGrid}>
          <Input label="HR" value={manual.heartRate} onChangeText={(v) => updateManual('heartRate', v)} />
          <Input label="SpO2" value={manual.spo2} onChangeText={(v) => updateManual('spo2', v)} />
          <Input label="Sys" value={manual.systolic} onChangeText={(v) => updateManual('systolic', v)} />
          <Input label="Dia" value={manual.diastolic} onChangeText={(v) => updateManual('diastolic', v)} />
          <Input label="Stress" value={manual.stress} onChangeText={(v) => updateManual('stress', v)} />
          <Input label="Temp" value={manual.skinTemp} onChangeText={(v) => updateManual('skinTemp', v)} />
        </View>

        <TouchableOpacity disabled={syncing || !isConnected} style={styles.primaryButton} onPress={handleUpload}>
          <Text style={styles.primaryButtonText}>{syncing ? 'Syncing...' : 'Sync Reading to Database'}</Text>
        </TouchableOpacity>
        <TouchableOpacity disabled={syncing || !isConnected} style={styles.secondaryButton} onPress={runRiskTest}>
          <Text style={styles.secondaryButtonText}>Send High-Risk Test Reading</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity style={styles.secondaryButton} onPress={() => navigation.navigate('History')}>
          <Text style={styles.secondaryButtonText}>View Database History</Text>
        </TouchableOpacity>
        <Text style={styles.lastSync}>Last sync: {lastSync ? new Date(lastSync).toLocaleTimeString() : 'not yet'}</Text>
      </View>
    </ScrollView>
  );
};

const Input = ({ label, value, onChangeText }) => (
  <View style={styles.inputWrap}>
    <Text style={styles.inputLabel}>{label}</Text>
    <TextInput
      value={value}
      onChangeText={onChangeText}
      keyboardType="numeric"
      placeholderTextColor="#64748b"
      style={styles.input}
    />
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#08111f',
    paddingHorizontal: 16,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    paddingTop: 24,
    paddingBottom: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  eyebrow: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  title: {
    color: '#f8fafc',
    fontSize: 30,
    fontWeight: '800',
  },
  subtitle: {
    color: '#94a3b8',
    marginTop: 2,
  },
  logoutButton: {
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  logoutText: {
    color: '#cbd5e1',
    fontSize: 12,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  errorBanner: {
    backgroundColor: '#3b1118',
    borderLeftWidth: 4,
    borderLeftColor: '#ef4444',
    padding: 12,
    borderRadius: 6,
    marginBottom: 12,
  },
  errorText: {
    color: '#fecaca',
  },
  riskPanel: {
    backgroundColor: '#0f172a',
    borderRadius: 8,
    borderWidth: 1,
    padding: 16,
    marginBottom: 18,
  },
  riskLabel: {
    color: '#94a3b8',
    fontSize: 13,
  },
  riskLevel: {
    fontSize: 34,
    fontWeight: '900',
  },
  scoreBox: {
    position: 'absolute',
    right: 16,
    top: 18,
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  score: {
    fontSize: 38,
    fontWeight: '900',
  },
  scoreUnit: {
    color: '#94a3b8',
    marginBottom: 8,
  },
  progressTrack: {
    backgroundColor: '#1e293b',
    borderRadius: 3,
    height: 8,
    overflow: 'hidden',
    marginTop: 12,
  },
  progressFill: {
    height: 8,
  },
  confidence: {
    color: '#cbd5e1',
    marginTop: 12,
    fontWeight: '700',
  },
  factorText: {
    color: '#94a3b8',
    marginTop: 6,
    lineHeight: 18,
  },
  sectionHeader: {
    marginBottom: 10,
  },
  sectionTitle: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '800',
  },
  sectionHint: {
    color: '#94a3b8',
    marginTop: 3,
    fontSize: 12,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  chartSection: {
    marginTop: 18,
    marginBottom: 18,
  },
  manualPanel: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 8,
    padding: 14,
  },
  inputGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  inputWrap: {
    width: '31%',
  },
  inputLabel: {
    color: '#94a3b8',
    fontSize: 11,
    marginBottom: 4,
  },
  input: {
    color: '#f8fafc',
    backgroundColor: '#111c2f',
    borderColor: '#26364f',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  primaryButton: {
    backgroundColor: '#38bdf8',
    borderRadius: 6,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 14,
  },
  primaryButtonText: {
    color: '#02111f',
    fontWeight: '900',
  },
  secondaryButton: {
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 6,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 10,
  },
  secondaryButtonText: {
    color: '#e2e8f0',
    fontWeight: '800',
  },
  actions: {
    marginBottom: 28,
  },
  lastSync: {
    color: '#64748b',
    textAlign: 'center',
    marginTop: 10,
    fontSize: 12,
  },
});

export default DashboardScreen;
