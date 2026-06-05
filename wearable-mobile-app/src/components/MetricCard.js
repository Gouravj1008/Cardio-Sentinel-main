import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const MetricCard = ({ label, value, unit, icon, status = 'normal' }) => {
  const getStatusColor = () => {
    switch (status) {
      case 'alert':
        return '#ef4444';
      case 'warning':
        return '#f59e0b';
      default:
        return '#10b981';
    }
  };

  const formatValue = (val) => {
    if (typeof val === 'number') {
      return val.toFixed(val > 50 ? 0 : 1);
    }
    return val;
  };

  return (
    <View style={[styles.card, { borderColor: getStatusColor() }]}>
      <Text style={styles.icon}>{icon}</Text>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, { color: getStatusColor() }]}>
        {formatValue(value)}
      </Text>
      <Text style={styles.unit}>{unit}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: '48%',
    backgroundColor: 'rgba(51, 65, 85, 0.5)',
    borderWidth: 2,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 28,
    marginBottom: 4,
  },
  label: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '500',
    marginBottom: 4,
  },
  value: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  unit: {
    color: '#64748b',
    fontSize: 10,
  },
});

export default MetricCard;
