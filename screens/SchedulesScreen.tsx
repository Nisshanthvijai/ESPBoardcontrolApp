// screens/SchedulesScreen.tsx
// View, create, edit, delete, enable/disable schedules

import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Switch,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { useStore, Schedule, RecurrencePattern } from '../store/useStore';
import { formatTime, nextOccurrenceLabel } from '../services/scheduler';

const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function generateId(): string {
  return Math.random().toString(36).slice(2, 10);
}

function TimeInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <View style={styles.timeRow}>
      <Text style={styles.inputLabel}>{label}</Text>
      <TextInput
        style={styles.timeInput}
        value={value}
        onChangeText={onChange}
        placeholder="HH:MM"
        placeholderTextColor="#444"
        keyboardType="numeric"
        maxLength={5}
      />
    </View>
  );
}

export default function SchedulesScreen() {
  const { schedules, addSchedule, updateSchedule, deleteSchedule, toggleSchedule } = useStore();
  const [modalVisible, setModalVisible] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);

  // Form state
  const [label, setLabel] = useState('');
  const [startTime, setStartTime] = useState('08:00');
  const [stopTime, setStopTime] = useState('09:00');
  const [recurrence, setRecurrence] = useState<RecurrencePattern>('daily');
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 2, 3, 4, 5]);

  const resetForm = () => {
    setEditId(null);
    setLabel('');
    setStartTime('08:00');
    setStopTime('09:00');
    setRecurrence('daily');
    setSelectedDays([1, 2, 3, 4, 5]);
  };

  const openCreate = () => {
    resetForm();
    setModalVisible(true);
  };

  const openEdit = (s: Schedule) => {
    setEditId(s.id);
    setLabel(s.label);
    setStartTime(s.startTime);
    setStopTime(s.stopTime);
    setRecurrence(s.recurrence);
    setSelectedDays(s.days);
    setModalVisible(true);
  };

  const validateTime = (t: string) => /^\d{2}:\d{2}$/.test(t);

  const handleSave = () => {
    if (!validateTime(startTime) || !validateTime(stopTime)) {
      Alert.alert('Invalid Time', 'Please use HH:MM format (e.g. 08:30)');
      return;
    }

    const entry: Schedule = {
      id: editId ?? generateId(),
      label: label || 'Unnamed Schedule',
      startTime,
      stopTime,
      recurrence,
      days: recurrence === 'weekly' ? selectedDays : [0, 1, 2, 3, 4, 5, 6],
      enabled: true,
      createdAt: Date.now(),
    };

    if (editId) {
      updateSchedule(editId, entry);
    } else {
      addSchedule(entry);
    }

    setModalVisible(false);
    resetForm();
  };

  const handleDelete = (id: string) => {
    Alert.alert('Delete Schedule', 'Remove this schedule?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteSchedule(id) },
    ]);
  };

  const toggleDay = (d: number) => {
    setSelectedDays((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {schedules.length === 0 && (
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>🕐</Text>
            <Text style={styles.emptyText}>No schedules yet</Text>
            <Text style={styles.emptySubtext}>
              Tap the + button to automate your motor/pump
            </Text>
          </View>
        )}

        {schedules.map((s) => (
          <View key={s.id} style={[styles.scheduleCard, !s.enabled && styles.disabledCard]}>
            <View style={styles.scheduleHeader}>
              <Text style={styles.scheduleLabel}>{s.label}</Text>
              <Switch
                value={s.enabled}
                onValueChange={() => toggleSchedule(s.id)}
                trackColor={{ false: '#222', true: '#004D6B' }}
                thumbColor={s.enabled ? '#00E5FF' : '#444'}
              />
            </View>

            <View style={styles.timesRow}>
              <View style={styles.timeBlock}>
                <Text style={styles.timeBlockLabel}>START</Text>
                <Text style={styles.timeBlockValue}>{formatTime(s.startTime)}</Text>
              </View>
              <Text style={styles.arrow}>→</Text>
              <View style={styles.timeBlock}>
                <Text style={styles.timeBlockLabel}>STOP</Text>
                <Text style={styles.timeBlockValue}>{formatTime(s.stopTime)}</Text>
              </View>
            </View>

            <Text style={styles.nextOccurrence}>{nextOccurrenceLabel(s)}</Text>

            <View style={styles.recurrencePill}>
              <Text style={styles.recurrenceText}>
                {s.recurrence.toUpperCase()}
                {s.recurrence === 'weekly' &&
                  ' · ' + s.days.map((d) => DAY_NAMES[d]).join(', ')}
              </Text>
            </View>

            <View style={styles.scheduleActions}>
              <TouchableOpacity style={styles.editBtn} onPress={() => openEdit(s)}>
                <Text style={styles.editBtnText}>EDIT</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(s.id)}>
                <Text style={styles.deleteBtnText}>DELETE</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>

      {/* Floating Add Button */}
      <TouchableOpacity style={styles.fab} onPress={openCreate}>
        <Text style={styles.fabIcon}>+</Text>
      </TouchableOpacity>

      {/* Create / Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {editId ? 'EDIT SCHEDULE' : 'NEW SCHEDULE'}
            </Text>

            <Text style={styles.inputLabel}>LABEL</Text>
            <TextInput
              style={styles.textInput}
              value={label}
              onChangeText={setLabel}
              placeholder="e.g. Morning Pump"
              placeholderTextColor="#444"
            />

            <TimeInput label="START TIME" value={startTime} onChange={setStartTime} />
            <TimeInput label="STOP TIME" value={stopTime} onChange={setStopTime} />

            <Text style={styles.inputLabel}>RECURRENCE</Text>
            <View style={styles.recurrenceRow}>
              {(['once', 'daily', 'weekly'] as RecurrencePattern[]).map((r) => (
                <TouchableOpacity
                  key={r}
                  style={[styles.recurrenceBtn, recurrence === r && styles.recurrenceBtnActive]}
                  onPress={() => setRecurrence(r)}
                >
                  <Text
                    style={[
                      styles.recurrenceBtnText,
                      recurrence === r && styles.recurrenceBtnTextActive,
                    ]}
                  >
                    {r.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {recurrence === 'weekly' && (
              <>
                <Text style={styles.inputLabel}>DAYS</Text>
                <View style={styles.daysRow}>
                  {DAYS.map((d, i) => (
                    <TouchableOpacity
                      key={i}
                      style={[styles.dayBtn, selectedDays.includes(i) && styles.dayBtnActive]}
                      onPress={() => toggleDay(i)}
                    >
                      <Text
                        style={[
                          styles.dayBtnText,
                          selectedDays.includes(i) && styles.dayBtnTextActive,
                        ]}
                      >
                        {d}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => {
                  setModalVisible(false);
                  resetForm();
                }}
              >
                <Text style={styles.cancelBtnText}>CANCEL</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveBtnText}>SAVE</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0F' },
  content: { padding: 16, paddingBottom: 100 },

  empty: { alignItems: 'center', marginTop: 80 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyText: { color: '#fff', fontSize: 18, fontWeight: '700', marginBottom: 6 },
  emptySubtext: { color: '#555', fontSize: 14, textAlign: 'center' },

  scheduleCard: {
    backgroundColor: '#12121A',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1E1E30',
  },
  disabledCard: { opacity: 0.5 },

  scheduleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  scheduleLabel: { color: '#fff', fontSize: 16, fontWeight: '700' },

  timesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  timeBlock: { flex: 1 },
  timeBlockLabel: { color: '#555', fontSize: 10, letterSpacing: 2, marginBottom: 2 },
  timeBlockValue: { color: '#00E5FF', fontSize: 20, fontWeight: '800' },
  arrow: { color: '#333', fontSize: 18 },

  nextOccurrence: { color: '#888', fontSize: 12, marginBottom: 8 },

  recurrencePill: {
    backgroundColor: '#1A1A2E',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: 'flex-start',
    marginBottom: 12,
  },
  recurrenceText: { color: '#666', fontSize: 10, letterSpacing: 1 },

  scheduleActions: { flexDirection: 'row', gap: 8 },
  editBtn: {
    flex: 1,
    backgroundColor: '#1A1A2E',
    borderRadius: 6,
    padding: 8,
    alignItems: 'center',
  },
  editBtnText: { color: '#00E5FF', fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  deleteBtn: {
    flex: 1,
    backgroundColor: '#1A0A0A',
    borderRadius: 6,
    padding: 8,
    alignItems: 'center',
  },
  deleteBtnText: { color: '#FF3D57', fontSize: 11, fontWeight: '700', letterSpacing: 1 },

  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#00E5FF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#00E5FF',
    shadowOpacity: 0.4,
    shadowRadius: 10,
  },
  fabIcon: { fontSize: 32, color: '#000', fontWeight: '300', lineHeight: 36 },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#12121A',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: 40,
  },
  modalTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 2,
    marginBottom: 20,
  },

  inputLabel: { color: '#555', fontSize: 10, letterSpacing: 2, marginBottom: 6, marginTop: 12 },
  textInput: {
    backgroundColor: '#1A1A2E',
    borderRadius: 8,
    padding: 12,
    color: '#fff',
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#2A2A44',
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  timeInput: {
    backgroundColor: '#1A1A2E',
    borderRadius: 8,
    padding: 10,
    color: '#00E5FF',
    fontSize: 18,
    fontWeight: '700',
    width: 100,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: '#2A2A44',
    fontFamily: 'monospace',
  },

  recurrenceRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  recurrenceBtn: {
    flex: 1,
    backgroundColor: '#1A1A2E',
    borderRadius: 8,
    padding: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2A2A44',
  },
  recurrenceBtnActive: { backgroundColor: '#003A4D', borderColor: '#00E5FF' },
  recurrenceBtnText: { color: '#555', fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  recurrenceBtnTextActive: { color: '#00E5FF' },

  daysRow: { flexDirection: 'row', gap: 6, marginTop: 6 },
  dayBtn: {
    flex: 1,
    backgroundColor: '#1A1A2E',
    borderRadius: 6,
    padding: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2A2A44',
  },
  dayBtnActive: { backgroundColor: '#003A4D', borderColor: '#00E5FF' },
  dayBtnText: { color: '#555', fontSize: 12, fontWeight: '700' },
  dayBtnTextActive: { color: '#00E5FF' },

  modalActions: { flexDirection: 'row', gap: 12, marginTop: 24 },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#1A1A2E',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
  },
  cancelBtnText: { color: '#888', fontWeight: '700', letterSpacing: 1 },
  saveBtn: {
    flex: 1,
    backgroundColor: '#00E5FF',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
  },
  saveBtnText: { color: '#000', fontWeight: '800', letterSpacing: 1 },
});
