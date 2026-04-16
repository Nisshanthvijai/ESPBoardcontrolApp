// screens/HomeScreen.tsx
// Main dashboard: connection status, manual ON/OFF, live device state

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { useStore } from '../store/useStore';
import { sendOn, sendOff } from '../services/deviceApi';

export default function HomeScreen() {
  const { ipAddress, isConnected, deviceStatus, lastSeen, setDeviceStatus } = useStore();
  const [loading, setLoading] = useState<'on' | 'off' | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2500);
  };

  const handleOn = async () => {
    if (!ipAddress) return showFeedback('⚠️ No device IP configured');
    setLoading('on');
    const ok = await sendOn(ipAddress);
    setLoading(null);
    if (ok) {
      setDeviceStatus('ON');
      showFeedback('✅ Motor started');
    } else {
      showFeedback('❌ Command failed — check connection');
    }
  };

  const handleOff = async () => {
    if (!ipAddress) return showFeedback('⚠️ No device IP configured');
    setLoading('off');
    const ok = await sendOff(ipAddress);
    setLoading(null);
    if (ok) {
      setDeviceStatus('OFF');
      showFeedback('✅ Motor stopped');
    } else {
      showFeedback('❌ Command failed — check connection');
    }
  };

  const statusColor =
    deviceStatus === 'ON' ? '#00E5FF' : deviceStatus === 'OFF' ? '#FF3D57' : '#666';

  const connColor = isConnected ? '#00E676' : '#FF3D57';

  const lastSeenStr = lastSeen
    ? new Date(lastSeen).toLocaleTimeString()
    : 'Never';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      {/* Device Header Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>ESP32 Motor Controller</Text>
          <View style={[styles.connDot, { backgroundColor: connColor }]} />
        </View>

        <Text style={styles.ipText}>
          {ipAddress ? `http://${ipAddress}` : 'No device configured'}
        </Text>

        <View style={styles.connRow}>
          <Text style={[styles.connLabel, { color: connColor }]}>
            {isConnected ? '● ONLINE' : '● OFFLINE'}
          </Text>
          <Text style={styles.lastSeen}>Last seen: {lastSeenStr}</Text>
        </View>
      </View>

      {/* Status Display */}
      <View style={styles.statusCard}>
        <Text style={styles.statusLabel}>DEVICE STATUS</Text>
        <Text style={[styles.statusValue, { color: statusColor }]}>
          {deviceStatus}
        </Text>
        <View style={[styles.statusIndicator, { backgroundColor: statusColor }]} />
      </View>

      {/* Manual Control Buttons */}
      <Text style={styles.sectionTitle}>MANUAL CONTROL</Text>

      <View style={styles.buttonRow}>
        {/* ON Button */}
        <TouchableOpacity
          style={[
            styles.controlButton,
            styles.onButton,
            deviceStatus === 'ON' && styles.activeButton,
          ]}
          onPress={handleOn}
          disabled={!!loading}
          activeOpacity={0.8}
        >
          {loading === 'on' ? (
            <ActivityIndicator color="#000" />
          ) : (
            <>
              <Text style={styles.controlIcon}>▶</Text>
              <Text style={styles.controlLabel}>START</Text>
            </>
          )}
        </TouchableOpacity>

        {/* OFF Button */}
        <TouchableOpacity
          style={[
            styles.controlButton,
            styles.offButton,
            deviceStatus === 'OFF' && styles.activeOffButton,
          ]}
          onPress={handleOff}
          disabled={!!loading}
          activeOpacity={0.8}
        >
          {loading === 'off' ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Text style={styles.controlIcon}>■</Text>
              <Text style={styles.controlLabel}>STOP</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Feedback Toast */}
      {feedback && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{feedback}</Text>
        </View>
      )}

      {/* Info Card */}
      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>HOW IT WORKS</Text>
        <Text style={styles.infoText}>
          The app polls your ESP32 every 10 seconds. Manual buttons send instant
          HTTP commands. Go to <Text style={styles.highlight}>Schedules</Text> to
          automate timed operations, or <Text style={styles.highlight}>Settings</Text> to
          configure the device IP address.
        </Text>
      </View>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0F' },
  content: { padding: 16, paddingBottom: 40 },

  card: {
    backgroundColor: '#12121A',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1E1E30',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardTitle: { color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 0.5 },
  connDot: { width: 10, height: 10, borderRadius: 5 },
  ipText: { color: '#888', fontSize: 13, marginBottom: 8, fontFamily: 'monospace' },
  connRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  connLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  lastSeen: { color: '#555', fontSize: 11 },

  statusCard: {
    backgroundColor: '#12121A',
    borderRadius: 12,
    padding: 24,
    marginBottom: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1E1E30',
  },
  statusLabel: { color: '#555', fontSize: 11, letterSpacing: 2, marginBottom: 12 },
  statusValue: { fontSize: 52, fontWeight: '900', letterSpacing: 4 },
  statusIndicator: {
    width: 60,
    height: 3,
    borderRadius: 2,
    marginTop: 12,
    opacity: 0.7,
  },

  sectionTitle: {
    color: '#555',
    fontSize: 11,
    letterSpacing: 2,
    marginBottom: 12,
    marginTop: 4,
  },

  buttonRow: { flexDirection: 'row', gap: 12, marginBottom: 20 },

  controlButton: {
    flex: 1,
    paddingVertical: 22,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  onButton: {
    backgroundColor: '#00E5FF',
  },
  offButton: {
    backgroundColor: '#1A1A2E',
    borderWidth: 1,
    borderColor: '#FF3D57',
  },
  activeButton: { backgroundColor: '#00B8D4' },
  activeOffButton: { backgroundColor: '#2A0A10' },

  controlIcon: { fontSize: 22, color: '#000', marginBottom: 4 },
  controlLabel: { color: '#000', fontWeight: '800', fontSize: 14, letterSpacing: 2 },

  toast: {
    backgroundColor: '#1A1A2E',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2A2A44',
  },
  toastText: { color: '#fff', fontSize: 14 },

  infoCard: {
    backgroundColor: '#0F0F1A',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1A1A2E',
  },
  infoTitle: { color: '#444', fontSize: 10, letterSpacing: 2, marginBottom: 8 },
  infoText: { color: '#666', fontSize: 13, lineHeight: 20 },
  highlight: { color: '#00E5FF', fontWeight: '600' },
});
