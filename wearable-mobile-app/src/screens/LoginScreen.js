import React, { useContext, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { WearableContext } from '../context/WearableContext';

const LoginScreen = ({ navigation }) => {
  const { apiUrl, error, isAuthenticated, loading, login } = useContext(WearableContext);
  const [url, setUrl] = useState(apiUrl);
  const [email, setEmail] = useState('patient@demo.com');
  const [password, setPassword] = useState('password123');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setUrl(apiUrl);
  }, [apiUrl]);

  useEffect(() => {
    if (isAuthenticated) {
      navigation.replace('Dashboard');
    }
  }, [isAuthenticated, navigation]);

  const handleLogin = async () => {
    try {
      setSubmitting(true);
      await login({ url, email, password });
      navigation.replace('Dashboard');
    } catch (err) {
      Alert.alert('Login failed', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator color="#38bdf8" size="large" />
        <Text style={styles.muted}>Preparing secure connection</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <View style={styles.panel}>
        <Text style={styles.brand}>CardioSentinel</Text>
        <Text style={styles.title}>Android Live Watch</Text>

        <Text style={styles.label}>Backend URL</Text>
        <TextInput
          value={url}
          onChangeText={setUrl}
          autoCapitalize="none"
          keyboardType="url"
          placeholder="http://192.168.1.10:5000"
          placeholderTextColor="#64748b"
          style={styles.input}
        />

        <Text style={styles.label}>Patient Email</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="patient@example.com"
          placeholderTextColor="#64748b"
          style={styles.input}
        />

        <Text style={styles.label}>Password</Text>
        <TextInput
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="Password"
          placeholderTextColor="#64748b"
          style={styles.input}
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <TouchableOpacity
          disabled={submitting}
          onPress={handleLogin}
          style={[styles.button, submitting && styles.buttonDisabled]}
        >
          {submitting ? (
            <ActivityIndicator color="#02111f" />
          ) : (
            <Text style={styles.buttonText}>Connect Phone</Text>
          )}
        </TouchableOpacity>

        <Text style={styles.note}>
          Use your computer IPv4 address in the URL when testing on a real phone.
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#08111f',
    padding: 20,
    justifyContent: 'center',
  },
  centered: {
    alignItems: 'center',
  },
  panel: {
    backgroundColor: '#0f172a',
    borderRadius: 8,
    borderColor: '#1e293b',
    borderWidth: 1,
    padding: 18,
  },
  brand: {
    color: '#38bdf8',
    fontSize: 18,
    fontWeight: '700',
  },
  title: {
    color: '#f8fafc',
    fontSize: 30,
    fontWeight: '800',
    marginBottom: 22,
  },
  label: {
    color: '#cbd5e1',
    fontSize: 13,
    marginBottom: 6,
  },
  input: {
    color: '#f8fafc',
    backgroundColor: '#111c2f',
    borderColor: '#26364f',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 14,
  },
  button: {
    backgroundColor: '#38bdf8',
    borderRadius: 6,
    alignItems: 'center',
    paddingVertical: 14,
    marginTop: 6,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#02111f',
    fontWeight: '800',
    fontSize: 16,
  },
  muted: {
    color: '#94a3b8',
    marginTop: 12,
  },
  error: {
    color: '#fca5a5',
    marginBottom: 10,
  },
  note: {
    color: '#94a3b8',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 14,
  },
});

export default LoginScreen;
