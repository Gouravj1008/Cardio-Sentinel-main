import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';

const ConnectionStatus = ({ isConnected, syncing, label = 'Status' }) => {
  return (
    <View style={styles.container}>
      <View style={[styles.statusDot, { backgroundColor: isConnected ? '#10b981' : '#ef4444' }]} />
      <Text style={styles.statusText}>
        {label}: {syncing ? 'Syncing...' : isConnected ? 'Connected' : 'Offline'}
      </Text>
      {syncing && <ActivityIndicator size="small" color="#3b82f6" style={styles.spinner} />}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 6,
    padding: 10,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    color: '#94a3b8',
    fontSize: 12,
  },
  spinner: {
    marginLeft: 4,
  },
});

export default ConnectionStatus;
