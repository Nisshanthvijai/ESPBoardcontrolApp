// screens/SettingsScreen.tsx
// Configure device IP address, test connection, app preferences

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useStore } from '../store/useStore';
import { pingDevice } from '../services/deviceApi';

export default function SettingsScreen() {
  const { ipAddress, setIpAddress, isConnected, schedules } = useStore();
  const [inputIp, setInputIp] = useState(ipAddress);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<'success' | 'fail' | null>(null);

  const handleSaveIp = () => {
    const trimmed = inputIp.trim();
    if (!trimmed) {
      Alert.alert('Invalid', 'Please enter an IP address');
      return;
    }
    setIpAddress(trimmed);
    Alert.alert('Saved', `Device IP set to ${trimmed}`);
  };

  const handleTestConnection = async () => {
    const trimmed = inputIp.trim();
    if (!trimmed) return;
    setTesting(true);
    setTestResult(null);
    const ok = await pingDevice(trimmed);
    setTesting(false);
    setTestResult(ok ? 'success' : 'fail');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      {/* Device Configuration */}
      <Text style={styles.sectionTitle}>DEVICE CONFIGURATION</Text>
      <View style={styles.card}>
        <Text style={styles.label}>ESP32 IP ADDRESS</Text>
        <TextInput
          style={styles.input}
          value={inputIp}
          onChangeText={setInputIp}
          placeholder="e.g. 192.168.1.105"
          placeholderTextColor="#444"
          keyboardType="decimal-pad"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Text style={styles.hint}>
          Find the IP in your Arduino Serial Monitor after the ESP32 boots.
          Make sure your phone and ESP32 are on the same Wi-Fi network.
        </Text>

        <View style={styles.btnRow}>
          <TouchableOpacity style={styles.testBtn} onPress={handleTestConnection} disabled={testing}>
            {testing ? (
              <ActivityIndicator color="#00E5FF" size="small" />
            ) : (
              <Text style={styles.testBtnText}>TEST CONNECTION</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity style={styles.saveBtn} onPress={handleSaveIp}>
            <Text style={styles.saveBtnText}>SAVE</Text>
          </TouchableOpacity>
        </View>

        {testResult === 'success' && (
          <Text style={styles.successText}>✅ Device is reachable!</Text>
        )}
        {testResult === 'fail' && (
          <Text style={styles.errorText}>❌ Could not reach device. Check IP and network.</Text>
        )}
      </View>

      {/* Connection Status Summary */}
      <Text style={styles.sectionTitle}>STATUS</Text>
      <View style={styles.card}>
        <Row label="Device IP" value={ipAddress || '—'} mono />
        <Row label="Connection" value={isConnected ? 'Online' : 'Offline'} accent={isConnected} />
        <Row label="Active Schedules" value={String(schedules.filter((s) => s.enabled).length)} />
        <Row label="Total Schedules" value={String(schedules.length)} />
      </View>

      {/* API Endpoints Reference */}
      <Text style={styles.sectionTitle}>API ENDPOINTS</Text>
      <View style={styles.card}>
        <Text style={styles.endpointNote}>
          These are the REST endpoints the app uses to talk to your ESP32:
        </Text>
        <EndpointRow method="GET" path="/status" desc="Get current device state" />
        <EndpointRow method="GET" path="/on" desc="Turn motor ON" />
        <EndpointRow method="GET" path="/off" desc="Turn motor OFF" />
      </View>

      {/* Setup Guide */}
      <Text style={styles.sectionTitle}>QUICK SETUP GUIDE</Text>
      <View style={styles.card}>
        {[
          '1. Open the .ino firmware in Arduino IDE.',
          '2. Set your Wi-Fi SSID and password in the firmware.',
          '3. Connect your relay module to GPIO 26 on the ESP32.',
          '4. Upload the firmware to the ESP32.',
          '5. Open Serial Monitor (115200 baud) — note the IP address printed.',
          '6. Enter that IP here and tap SAVE.',
          '7. Tap TEST CONNECTION to verify.',
          '8. Use Dashboard for manual control, Schedules for automation.',
        ].map((step, i) => (
          <Text key={i} style={styles.stepText}>{step}</Text>
        ))}
      </View>

    </ScrollView>
  );
}

function Row({
  label,
  value,
  mono,
  accent,
}: {
  label: string;
  value: string;
  mono?: boolean;
  accent?: boolean;
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text
        style={[
          styles.rowValue,
          mono && { fontFamily: 'monospace' },
          accent !== undefined && { color: accent ? '#00E676' : '#FF3D57' },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

function EndpointRow({
  method,
  path,
  desc,
}: {
  method: string;
  path: string;
  desc: string;
}) {
  return (
    <View style={styles.endpointRow}>
      <Text style={styles.method}>{method}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.endpointPath}>{path}</Text>
        <Text style={styles.endpointDesc}>{desc}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0F' },
  content: { padding: 16, paddingBottom: 40 },

  sectionTitle: {
    color: '#555',
    fontSize: 10,
    letterSpacing: 2,
    marginBottom: 8,
    marginTop: 16,
  },

  card: {
    backgroundColor: '#12121A',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1E1E30',
    marginBottom: 4,
  },

  label: { color: '#888', fontSize: 11, letterSpacing: 1, marginBottom: 8 },
  input: {
    backgroundColor: '#1A1A2E',
    borderRadius: 8,
    padding: 12,
    color: '#00E5FF',
    fontSize: 18,
    fontWeight: '700',
    fontFamily: 'monospace',
    borderWidth: 1,
    borderColor: '#2A2A44',
    marginBottom: 8,
  },
  hint: { color: '#444', fontSize: 12, lineHeight: 18, marginBottom: 16 },

  btnRow: { flexDirection: 'row', gap: 10 },
  testBtn: {
    flex: 1,
    backgroundColor: '#1A1A2E',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#00E5FF',
    minHeight: 44,
    justifyContent: 'center',
  },
  testBtnText: { color: '#00E5FF', fontWeight: '700', fontSize: 12, letterSpacing: 1 },
  saveBtn: {
    flex: 1,
    backgroundColor: '#00E5FF',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  saveBtnText: { color: '#000', fontWeight: '800', fontSize: 12, letterSpacing: 1 },

  successText: { color: '#00E676', fontSize: 13, marginTop: 10 },
  errorText: { color: '#FF3D57', fontSize: 13, marginTop: 10 },

  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A2A',
  },
  rowLabel: { color: '#666', fontSize: 14 },
  rowValue: { color: '#fff', fontSize: 14, fontWeight: '600' },

  endpointNote: { color: '#555', fontSize: 12, marginBottom: 12 },
  endpointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A2A',
  },
  method: {
    color: '#00E5FF',
    fontFamily: 'monospace',
    fontSize: 11,
    fontWeight: '700',
    backgroundColor: '#003A4D',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 2,
  },
  endpointPath: {
    color: '#fff',
    fontFamily: 'monospace',
    fontSize: 14,
    fontWeight: '600',
  },
  endpointDesc: { color: '#555', fontSize: 12, marginTop: 2 },

  stepText: {
    color: '#777',
    fontSize: 13,
    lineHeight: 22,
  },
});
