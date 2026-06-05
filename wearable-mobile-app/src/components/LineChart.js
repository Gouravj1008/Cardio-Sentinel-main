import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

const LineChart = ({ values = [] }) => {
  const numeric = values.map(Number).filter((value) => Number.isFinite(value) && value > 0);
  const data = numeric.length ? numeric : [72, 74, 78, 76, 81, 79, 77, 75];
  const min = Math.min(...data);
  const max = Math.max(...data);
  const spread = Math.max(1, max - min);

  return (
    <View style={styles.container}>
      <View style={styles.chart}>
        {data.map((value, index) => {
          const height = 28 + ((value - min) / spread) * 92;
          return (
            <View key={`${value}-${index}`} style={styles.barWrap}>
              <View style={[styles.bar, { height }]} />
            </View>
          );
        })}
      </View>
      <View style={styles.footer}>
        <Text style={styles.caption}>Min {Math.round(min)} bpm</Text>
        <Text style={styles.caption}>Max {Math.round(max)} bpm</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: '#1e293b',
    borderRadius: 8,
    padding: 12,
    marginTop: 10,
  },
  chart: {
    height: 130,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 5,
  },
  barWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  bar: {
    width: '78%',
    borderRadius: 3,
    backgroundColor: '#38bdf8',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  caption: {
    color: '#94a3b8',
    fontSize: 12,
  },
});

export default LineChart;
