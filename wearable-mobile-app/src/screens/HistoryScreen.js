import React, { useContext, useEffect } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { WearableContext } from '../context/WearableContext';

const HistoryScreen = ({ navigation }) => {
  const { history, isAuthenticated, loading, refreshHistory } = useContext(WearableContext);

  useEffect(() => {
    if (!isAuthenticated) {
      navigation.replace('Login');
      return;
    }
    refreshHistory();
  }, [isAuthenticated, navigation, refreshHistory]);

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Database History</Text>
        <Text style={styles.subtitle}>Latest wearable rows stored in MongoDB</Text>
      </View>

      {loading ? (
        <ActivityIndicator color="#38bdf8" style={styles.loader} />
      ) : null}

      {!history.length ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No wearable records found yet</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {history.map((item, index) => (
            <View key={item.id || `${item.timestamp}-${index}`} style={styles.row}>
              <View style={styles.rowTop}>
                <Text style={styles.time}>{new Date(item.timestamp).toLocaleString()}</Text>
                <Text style={styles.source}>{item.source || item.deviceType}</Text>
              </View>
              <View style={styles.metrics}>
                <Cell label="HR" value={item.heartRate} unit="bpm" />
                <Cell label="SpO2" value={item.spo2} unit="%" />
                <Cell label="BP" value={`${item.bloodPressure?.systolic || '--'}/${item.bloodPressure?.diastolic || '--'}`} unit="" />
                <Cell label="Stress" value={item.stress} unit="%" />
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
};

const Cell = ({ label, value, unit }) => (
  <View style={styles.cell}>
    <Text style={styles.cellLabel}>{label}</Text>
    <Text style={styles.cellValue}>{value ?? '--'}{unit}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#08111f',
  },
  header: {
    padding: 16,
    borderBottomColor: '#1e293b',
    borderBottomWidth: 1,
  },
  back: {
    color: '#38bdf8',
    fontWeight: '800',
    marginBottom: 10,
  },
  title: {
    color: '#f8fafc',
    fontSize: 26,
    fontWeight: '900',
  },
  subtitle: {
    color: '#94a3b8',
    marginTop: 4,
  },
  loader: {
    marginTop: 28,
  },
  empty: {
    padding: 30,
    alignItems: 'center',
  },
  emptyText: {
    color: '#94a3b8',
  },
  list: {
    padding: 14,
  },
  row: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
  },
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  time: {
    color: '#e2e8f0',
    fontWeight: '700',
    flex: 1,
  },
  source: {
    color: '#38bdf8',
    fontSize: 12,
  },
  metrics: {
    flexDirection: 'row',
    gap: 8,
  },
  cell: {
    flex: 1,
    backgroundColor: '#111c2f',
    borderRadius: 6,
    padding: 8,
  },
  cellLabel: {
    color: '#94a3b8',
    fontSize: 11,
  },
  cellValue: {
    color: '#f8fafc',
    fontWeight: '800',
    marginTop: 3,
  },
});

export default HistoryScreen;
