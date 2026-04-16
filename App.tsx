// App.tsx
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  Switch,
  Modal,
  Alert,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ─── TYPES ───────────────────────────────────────────────────────────────────
type Screen = 'home' | 'schedules' | 'settings';
type DeviceStatus = 'ON' | 'OFF' | 'UNKNOWN';
type Recurrence = 'once' | 'daily' | 'weekly';

interface Schedule {
  id: string;
  label: string;
  startTime: string;
  stopTime: string;
  recurrence: Recurrence;
  days: number[];
  enabled: boolean;
}

// ─── API HELPERS ─────────────────────────────────────────────────────────────
async function fetchWithTimeout(url: string, ms = 4000): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

async function pingDevice(ip: string): Promise<boolean> {
  try {
    const r = await fetchWithTimeout(`http://${ip}/status`, 3000);
    return r.ok;
  } catch { return false; }
}

async function getStatus(ip: string): Promise<DeviceStatus> {
  try {
    const r = await fetchWithTimeout(`http://${ip}/status`);
    const d = await r.json();
    return d.state === 'ON' ? 'ON' : 'OFF';
  } catch { return 'UNKNOWN'; }
}

async function sendCommand(ip: string, cmd: 'on' | 'off'): Promise<boolean> {
  try {
    const r = await fetchWithTimeout(`http://${ip}/${cmd}`);
    const d = await r.json();
    return d.success === true;
  } catch { return false; }
}

// ─── SCHEDULER ───────────────────────────────────────────────────────────────
const lastFired: Record<string, string> = {};

function nowHHMM(): string {
  const n = new Date();
  return `${String(n.getHours()).padStart(2,'0')}:${String(n.getMinutes()).padStart(2,'0')}`;
}

function formatTime(t: string): string {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2,'0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

async function runSchedules(schedules: Schedule[], ip: string) {
  if (!ip) return;
  const now = nowHHMM();
  const today = new Date().getDay();
  for (const s of schedules) {
    if (!s.enabled) continue;
    if (s.recurrence === 'weekly' && !s.days.includes(today)) continue;
    if (s.startTime === now && lastFired[s.id + '_on'] !== now) {
      lastFired[s.id + '_on'] = now;
      await sendCommand(ip, 'on');
    }
    if (s.stopTime === now && lastFired[s.id + '_off'] !== now) {
      lastFired[s.id + '_off'] = now;
      await sendCommand(ip, 'off');
    }
  }
}

const DAY_SHORT = ['S','M','T','W','T','F','S'];
const DAY_NAMES = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

function genId() { return Math.random().toString(36).slice(2,10); }

// ─── ROOT APP ─────────────────────────────────────────────────────────────────
export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [ip, setIp] = useState('');
  const [connected, setConnected] = useState(false);
  const [status, setStatus] = useState<DeviceStatus>('UNKNOWN');
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [lastSeen, setLastSeen] = useState<string | null>(null);

  // Load from storage
  useEffect(() => {
    AsyncStorage.getItem('esp32_data').then(raw => {
      if (raw) {
        const d = JSON.parse(raw);
        if (d.ip) setIp(d.ip);
        if (d.schedules) setSchedules(d.schedules);
      }
    });
  }, []);

  // Save to storage whenever ip or schedules change
  useEffect(() => {
    AsyncStorage.setItem('esp32_data', JSON.stringify({ ip, schedules }));
  }, [ip, schedules]);

  // Polling
  useEffect(() => {
    if (!ip) return;
    const poll = async () => {
      const s = await getStatus(ip);
      setStatus(s);
      setConnected(s !== 'UNKNOWN');
      if (s !== 'UNKNOWN') setLastSeen(new Date().toLocaleTimeString());
      await runSchedules(schedules, ip);
    };
    poll();
    const interval = setInterval(poll, 10000);
    return () => clearInterval(interval);
  }, [ip, schedules]);

  const saveSchedules = (updated: Schedule[]) => {
    setSchedules(updated);
  };

  return (
    <SafeAreaView style={styles.root}>
      {/* Content */}
      <View style={styles.content}>
        {screen === 'home' && (
          <HomeScreen ip={ip} connected={connected} status={status} lastSeen={lastSeen} setStatus={setStatus} />
        )}
        {screen === 'schedules' && (
          <SchedulesScreen schedules={schedules} setSchedules={saveSchedules} />
        )}
        {screen === 'settings' && (
          <SettingsScreen ip={ip} setIp={setIp} connected={connected} schedules={schedules} />
        )}
      </View>

      {/* Bottom Tab Bar */}
      <View style={styles.tabBar}>
        {(['home','schedules','settings'] as Screen[]).map(s => (
          <TouchableOpacity key={s} style={styles.tabItem} onPress={() => setScreen(s)}>
            <Text style={styles.tabIcon}>
              {s === 'home' ? '⚡' : s === 'schedules' ? '🕐' : '⚙️'}
            </Text>
            <Text style={[styles.tabLabel, screen === s && styles.tabLabelActive]}>
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}

// ─── HOME SCREEN ──────────────────────────────────────────────────────────────
function HomeScreen({ ip, connected, status, lastSeen, setStatus }: {
  ip: string; connected: boolean; status: DeviceStatus;
  lastSeen: string | null; setStatus: (s: DeviceStatus) => void;
}) {
  const [loading, setLoading] = useState<'on'|'off'|null>(null);
  const [toast, setToast] = useState<string|null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const handleOn = async () => {
    if (!ip) return showToast('⚠️ No device IP — go to Settings');
    setLoading('on');
    const ok = await sendCommand(ip, 'on');
    setLoading(null);
    if (ok) { setStatus('ON'); showToast('✅ Motor started'); }
    else showToast('❌ Command failed');
  };

  const handleOff = async () => {
    if (!ip) return showToast('⚠️ No device IP — go to Settings');
    setLoading('off');
    const ok = await sendCommand(ip, 'off');
    setLoading(null);
    if (ok) { setStatus('OFF'); showToast('✅ Motor stopped'); }
    else showToast('❌ Command failed');
  };

  const statusColor = status === 'ON' ? '#00E5FF' : status === 'OFF' ? '#FF3D57' : '#555';
  const connColor = connected ? '#00E676' : '#FF3D57';

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.screenContent}>
      <Text style={styles.pageTitle}>DASHBOARD</Text>

      {/* Device Card */}
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.cardTitle}>ESP32 Motor Controller</Text>
          <View style={[styles.dot, { backgroundColor: connColor }]} />
        </View>
        <Text style={styles.mono}>{ip ? `http://${ip}` : 'No device configured'}</Text>
        <View style={styles.row}>
          <Text style={[styles.badge, { color: connColor }]}>
            {connected ? '● ONLINE' : '● OFFLINE'}
          </Text>
          <Text style={styles.muted}>Last seen: {lastSeen ?? 'Never'}</Text>
        </View>
      </View>

      {/* Status */}
      <View style={[styles.card, styles.statusCard]}>
        <Text style={styles.sectionLabel}>DEVICE STATUS</Text>
        <Text style={[styles.statusBig, { color: statusColor }]}>{status}</Text>
        <View style={[styles.statusBar, { backgroundColor: statusColor }]} />
      </View>

      {/* Controls */}
      <Text style={styles.sectionLabel}>MANUAL CONTROL</Text>
      <View style={styles.btnRow}>
        <TouchableOpacity style={[styles.ctrlBtn, styles.onBtn]} onPress={handleOn} disabled={!!loading}>
          {loading === 'on'
            ? <ActivityIndicator color="#000" />
            : <><Text style={styles.ctrlIcon}>▶</Text><Text style={styles.ctrlLabel}>START</Text></>}
        </TouchableOpacity>
        <TouchableOpacity style={[styles.ctrlBtn, styles.offBtn]} onPress={handleOff} disabled={!!loading}>
          {loading === 'off'
            ? <ActivityIndicator color="#fff" />
            : <><Text style={[styles.ctrlIcon, {color:'#FF3D57'}]}>■</Text><Text style={[styles.ctrlLabel,{color:'#FF3D57'}]}>STOP</Text></>}
        </TouchableOpacity>
      </View>

      {toast && <View style={styles.toast}><Text style={styles.toastText}>{toast}</Text></View>}
    </ScrollView>
  );
}

// ─── SCHEDULES SCREEN ─────────────────────────────────────────────────────────
function SchedulesScreen({ schedules, setSchedules }: {
  schedules: Schedule[]; setSchedules: (s: Schedule[]) => void;
}) {
  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState<string|null>(null);
  const [label, setLabel] = useState('');
  const [startTime, setStartTime] = useState('08:00');
  const [stopTime, setStopTime] = useState('09:00');
  const [recurrence, setRecurrence] = useState<Recurrence>('daily');
  const [days, setDays] = useState<number[]>([1,2,3,4,5]);

  const reset = () => { setEditId(null); setLabel(''); setStartTime('08:00'); setStopTime('09:00'); setRecurrence('daily'); setDays([1,2,3,4,5]); };

  const openEdit = (s: Schedule) => {
    setEditId(s.id); setLabel(s.label); setStartTime(s.startTime);
    setStopTime(s.stopTime); setRecurrence(s.recurrence); setDays(s.days);
    setModal(true);
  };

  const save = () => {
    if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(stopTime)) {
      Alert.alert('Invalid time', 'Use HH:MM format e.g. 08:30'); return;
    }
    const entry: Schedule = {
      id: editId ?? genId(), label: label || 'Unnamed',
      startTime, stopTime, recurrence,
      days: recurrence === 'weekly' ? days : [0,1,2,3,4,5,6],
      enabled: true,
    };
    if (editId) setSchedules(schedules.map(s => s.id === editId ? entry : s));
    else setSchedules([...schedules, entry]);
    setModal(false); reset();
  };

  const toggle = (id: string) =>
    setSchedules(schedules.map(s => s.id === id ? { ...s, enabled: !s.enabled } : s));

  const del = (id: string) =>
    Alert.alert('Delete', 'Remove this schedule?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => setSchedules(schedules.filter(s => s.id !== id)) },
    ]);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.screenContent}>
        <Text style={styles.pageTitle}>SCHEDULES</Text>
        {schedules.length === 0 && (
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>🕐</Text>
            <Text style={styles.emptyText}>No schedules yet</Text>
            <Text style={styles.muted}>Tap + to create one</Text>
          </View>
        )}
        {schedules.map(s => (
          <View key={s.id} style={[styles.card, !s.enabled && { opacity: 0.5 }]}>
            <View style={styles.row}>
              <Text style={styles.cardTitle}>{s.label}</Text>
              <Switch value={s.enabled} onValueChange={() => toggle(s.id)}
                trackColor={{ false: '#222', true: '#004D6B' }}
                thumbColor={s.enabled ? '#00E5FF' : '#444'} />
            </View>
            <View style={styles.timesRow}>
              <View>
                <Text style={styles.sectionLabel}>START</Text>
                <Text style={styles.timeBig}>{formatTime(s.startTime)}</Text>
              </View>
              <Text style={styles.muted}>→</Text>
              <View>
                <Text style={styles.sectionLabel}>STOP</Text>
                <Text style={styles.timeBig}>{formatTime(s.stopTime)}</Text>
              </View>
            </View>
            <Text style={styles.muted}>
              {s.recurrence.toUpperCase()}
              {s.recurrence === 'weekly' ? ' · ' + s.days.map(d => DAY_NAMES[d]).join(', ') : ''}
            </Text>
            <View style={[styles.btnRow, { marginTop: 10 }]}>
              <TouchableOpacity style={styles.editBtn} onPress={() => openEdit(s)}>
                <Text style={styles.editBtnText}>EDIT</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.delBtn} onPress={() => del(s.id)}>
                <Text style={styles.delBtnText}>DELETE</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>

      <TouchableOpacity style={styles.fab} onPress={() => { reset(); setModal(true); }}>
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>

      <Modal visible={modal} animationType="slide" transparent>
        <View style={styles.overlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>{editId ? 'EDIT' : 'NEW'} SCHEDULE</Text>

            <Text style={styles.sectionLabel}>LABEL</Text>
            <TextInput style={styles.input} value={label} onChangeText={setLabel}
              placeholder="e.g. Morning Pump" placeholderTextColor="#444" />

            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionLabel}>START</Text>
                <TextInput style={styles.timeInput} value={startTime} onChangeText={setStartTime}
                  placeholder="08:00" placeholderTextColor="#444" keyboardType="numeric" maxLength={5} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionLabel}>STOP</Text>
                <TextInput style={styles.timeInput} value={stopTime} onChangeText={setStopTime}
                  placeholder="09:00" placeholderTextColor="#444" keyboardType="numeric" maxLength={5} />
              </View>
            </View>

            <Text style={styles.sectionLabel}>REPEAT</Text>
            <View style={styles.btnRow}>
              {(['once','daily','weekly'] as Recurrence[]).map(r => (
                <TouchableOpacity key={r} style={[styles.chipBtn, recurrence === r && styles.chipActive]}
                  onPress={() => setRecurrence(r)}>
                  <Text style={[styles.chipText, recurrence === r && styles.chipTextActive]}>
                    {r.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {recurrence === 'weekly' && (
              <>
                <Text style={styles.sectionLabel}>DAYS</Text>
                <View style={styles.btnRow}>
                  {DAY_SHORT.map((d, i) => (
                    <TouchableOpacity key={i}
                      style={[styles.dayBtn, days.includes(i) && styles.dayBtnActive]}
                      onPress={() => setDays(prev => prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i])}>
                      <Text style={[styles.dayText, days.includes(i) && styles.dayTextActive]}>{d}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}

            <View style={[styles.btnRow, { marginTop: 20 }]}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => { setModal(false); reset(); }}>
                <Text style={styles.cancelText}>CANCEL</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={save}>
                <Text style={styles.saveText}>SAVE</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ─── SETTINGS SCREEN ──────────────────────────────────────────────────────────
function SettingsScreen({ ip, setIp, connected, schedules }: {
  ip: string; setIp: (ip: string) => void; connected: boolean; schedules: Schedule[];
}) {
  const [inputIp, setInputIp] = useState(ip);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<'ok'|'fail'|null>(null);

  const save = () => {
    const t = inputIp.trim();
    if (!t) return Alert.alert('Invalid', 'Enter an IP address');
    setIp(t);
    Alert.alert('Saved', `Device IP set to ${t}`);
  };

  const test = async () => {
    setTesting(true); setTestResult(null);
    const ok = await pingDevice(inputIp.trim());
    setTesting(false);
    setTestResult(ok ? 'ok' : 'fail');
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.screenContent}>
      <Text style={styles.pageTitle}>SETTINGS</Text>

      <View style={styles.card}>
        <Text style={styles.sectionLabel}>ESP32 IP ADDRESS</Text>
        <TextInput style={styles.ipInput} value={inputIp} onChangeText={setInputIp}
          placeholder="e.g. 192.168.1.105" placeholderTextColor="#444"
          keyboardType="decimal-pad" autoCapitalize="none" autoCorrect={false} />
        <Text style={styles.hint}>
          Find this in Arduino Serial Monitor after the ESP32 boots. Your phone and ESP32 must be on the same Wi-Fi.
        </Text>
        <View style={styles.btnRow}>
          <TouchableOpacity style={styles.testBtn} onPress={test} disabled={testing}>
            {testing ? <ActivityIndicator color="#00E5FF" size="small" />
              : <Text style={styles.testBtnText}>TEST</Text>}
          </TouchableOpacity>
          <TouchableOpacity style={styles.saveBtn} onPress={save}>
            <Text style={styles.saveText}>SAVE</Text>
          </TouchableOpacity>
        </View>
        {testResult === 'ok' && <Text style={{ color: '#00E676', marginTop: 10 }}>✅ Device reachable!</Text>}
        {testResult === 'fail' && <Text style={{ color: '#FF3D57', marginTop: 10 }}>❌ Cannot reach device</Text>}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionLabel}>STATUS</Text>
        <InfoRow label="Device IP" value={ip || '—'} mono />
        <InfoRow label="Connection" value={connected ? 'Online' : 'Offline'} color={connected ? '#00E676' : '#FF3D57'} />
        <InfoRow label="Active Schedules" value={String(schedules.filter(s => s.enabled).length)} />
        <InfoRow label="Total Schedules" value={String(schedules.length)} />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionLabel}>ENDPOINTS</Text>
        <EndpointRow path="/status" desc="Get device state" />
        <EndpointRow path="/on" desc="Turn motor ON" />
        <EndpointRow path="/off" desc="Turn motor OFF" />
      </View>
    </ScrollView>
  );
}

function InfoRow({ label, value, mono, color }: { label: string; value: string; mono?: boolean; color?: string }) {
  return (
    <View style={[styles.row, { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#1A1A2A' }]}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={[{ color: color ?? '#fff', fontWeight: '600' }, mono && { fontFamily: 'monospace' }]}>{value}</Text>
    </View>
  );
}

function EndpointRow({ path, desc }: { path: string; desc: string }) {
  return (
    <View style={[styles.row, { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#1A1A2A' }]}>
      <Text style={styles.mono}>{path}</Text>
      <Text style={styles.muted}>{desc}</Text>
    </View>
  );
}

// ─── STYLES ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0A0A0F' },
  content: { flex: 1 },
  screen: { flex: 1, backgroundColor: '#0A0A0F' },
  screenContent: { padding: 16, paddingBottom: 40 },

  pageTitle: { color: '#fff', fontSize: 22, fontWeight: '900', letterSpacing: 2, marginBottom: 16 },

  tabBar: { flexDirection: 'row', backgroundColor: '#0A0A0F', borderTopWidth: 1, borderTopColor: '#1A1A2E', paddingBottom: 8 },
  tabItem: { flex: 1, alignItems: 'center', paddingTop: 10 },
  tabIcon: { fontSize: 20 },
  tabLabel: { color: '#555', fontSize: 11, marginTop: 2 },
  tabLabelActive: { color: '#00E5FF' },

  card: { backgroundColor: '#12121A', borderRadius: 12, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: '#1E1E30' },
  statusCard: { alignItems: 'center', paddingVertical: 28 },

  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  timesRow: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', marginVertical: 12 },

  cardTitle: { color: '#fff', fontSize: 15, fontWeight: '700' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  mono: { color: '#888', fontFamily: 'monospace', fontSize: 13, marginVertical: 4 },
  muted: { color: '#555', fontSize: 12 },
  badge: { fontSize: 12, fontWeight: '700', letterSpacing: 1 },

  sectionLabel: { color: '#555', fontSize: 10, letterSpacing: 2, marginBottom: 4, marginTop: 8 },
  statusBig: { fontSize: 56, fontWeight: '900', letterSpacing: 4 },
  statusBar: { width: 60, height: 3, borderRadius: 2, marginTop: 10, opacity: 0.7 },
  timeBig: { color: '#00E5FF', fontSize: 22, fontWeight: '800' },

  btnRow: { flexDirection: 'row', gap: 10 },
  ctrlBtn: { flex: 1, paddingVertical: 22, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  onBtn: { backgroundColor: '#00E5FF' },
  offBtn: { backgroundColor: '#1A1A2E', borderWidth: 1, borderColor: '#FF3D57' },
  ctrlIcon: { fontSize: 20, color: '#000', marginBottom: 4 },
  ctrlLabel: { color: '#000', fontWeight: '800', fontSize: 13, letterSpacing: 2 },

  toast: { backgroundColor: '#1A1A2E', borderRadius: 8, padding: 12, marginTop: 12, alignItems: 'center', borderWidth: 1, borderColor: '#2A2A44' },
  toastText: { color: '#fff', fontSize: 14 },

  empty: { alignItems: 'center', marginTop: 60 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyText: { color: '#fff', fontSize: 18, fontWeight: '700', marginBottom: 6 },

  fab: { position: 'absolute', bottom: 24, right: 24, width: 58, height: 58, borderRadius: 29, backgroundColor: '#00E5FF', alignItems: 'center', justifyContent: 'center', elevation: 6 },
  fabText: { fontSize: 32, color: '#000', fontWeight: '300', lineHeight: 36 },

  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'flex-end' },
  modalBox: { backgroundColor: '#12121A', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: 40 },
  modalTitle: { color: '#fff', fontSize: 14, fontWeight: '800', letterSpacing: 2, marginBottom: 12 },

  input: { backgroundColor: '#1A1A2E', borderRadius: 8, padding: 12, color: '#fff', fontSize: 15, borderWidth: 1, borderColor: '#2A2A44', marginBottom: 4 },
  timeInput: { backgroundColor: '#1A1A2E', borderRadius: 8, padding: 10, color: '#00E5FF', fontSize: 18, fontWeight: '700', fontFamily: 'monospace', borderWidth: 1, borderColor: '#2A2A44', textAlign: 'center', marginRight: 8 },

  chipBtn: { flex: 1, backgroundColor: '#1A1A2E', borderRadius: 8, padding: 10, alignItems: 'center', borderWidth: 1, borderColor: '#2A2A44' },
  chipActive: { backgroundColor: '#003A4D', borderColor: '#00E5FF' },
  chipText: { color: '#555', fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  chipTextActive: { color: '#00E5FF' },

  dayBtn: { flex: 1, backgroundColor: '#1A1A2E', borderRadius: 6, padding: 8, alignItems: 'center', borderWidth: 1, borderColor: '#2A2A44' },
  dayBtnActive: { backgroundColor: '#003A4D', borderColor: '#00E5FF' },
  dayText: { color: '#555', fontSize: 12, fontWeight: '700' },
  dayTextActive: { color: '#00E5FF' },

  cancelBtn: { flex: 1, backgroundColor: '#1A1A2E', borderRadius: 10, padding: 14, alignItems: 'center' },
  cancelText: { color: '#888', fontWeight: '700', letterSpacing: 1 },
  saveBtn: { flex: 1, backgroundColor: '#00E5FF', borderRadius: 10, padding: 14, alignItems: 'center' },
  saveText: { color: '#000', fontWeight: '800', letterSpacing: 1 },

  editBtn: { flex: 1, backgroundColor: '#1A1A2E', borderRadius: 6, padding: 8, alignItems: 'center' },
  editBtnText: { color: '#00E5FF', fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  delBtn: { flex: 1, backgroundColor: '#1A0A0A', borderRadius: 6, padding: 8, alignItems: 'center' },
  delBtnText: { color: '#FF3D57', fontSize: 11, fontWeight: '700', letterSpacing: 1 },

  ipInput: { backgroundColor: '#1A1A2E', borderRadius: 8, padding: 12, color: '#00E5FF', fontSize: 18, fontWeight: '700', fontFamily: 'monospace', borderWidth: 1, borderColor: '#2A2A44', marginVertical: 8 },
  hint: { color: '#444', fontSize: 12, lineHeight: 18, marginBottom: 14 },
  testBtn: { flex: 1, backgroundColor: '#1A1A2E', borderRadius: 8, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: '#00E5FF', minHeight: 44, justifyContent: 'center' },
  testBtnText: { color: '#00E5FF', fontWeight: '700', fontSize: 12, letterSpacing: 1 },
});


import { registerRootComponent } from 'expo';
registerRootComponent(App);