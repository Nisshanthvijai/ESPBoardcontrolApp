// store/useStore.ts
// Central state management using Zustand + AsyncStorage persistence

import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type RecurrencePattern = 'once' | 'daily' | 'weekly';

export interface Schedule {
  id: string;
  label: string;
  startTime: string;   // "HH:MM" 24h format
  stopTime: string;    // "HH:MM" 24h format
  days: number[];      // 0=Sun, 1=Mon, ..., 6=Sat (used for weekly)
  recurrence: RecurrencePattern;
  enabled: boolean;
  createdAt: number;
}

interface DeviceState {
  ipAddress: string;
  isConnected: boolean;
  deviceStatus: 'ON' | 'OFF' | 'UNKNOWN';
  lastSeen: number | null;

  schedules: Schedule[];

  // Device config actions
  setIpAddress: (ip: string) => void;
  setConnected: (val: boolean) => void;
  setDeviceStatus: (status: 'ON' | 'OFF' | 'UNKNOWN') => void;
  setLastSeen: (ts: number) => void;

  // Schedule actions
  addSchedule: (s: Schedule) => void;
  updateSchedule: (id: string, updates: Partial<Schedule>) => void;
  deleteSchedule: (id: string) => void;
  toggleSchedule: (id: string) => void;

  // Persistence
  loadFromStorage: () => Promise<void>;
  saveToStorage: () => Promise<void>;
}

export const useStore = create<DeviceState>((set, get) => ({
  ipAddress: '',
  isConnected: false,
  deviceStatus: 'UNKNOWN',
  lastSeen: null,
  schedules: [],

  setIpAddress: (ip) => {
    set({ ipAddress: ip });
    get().saveToStorage();
  },

  setConnected: (val) => set({ isConnected: val }),

  setDeviceStatus: (status) => set({ deviceStatus: status }),

  setLastSeen: (ts) => set({ lastSeen: ts }),

  addSchedule: (s) => {
    set((state) => ({ schedules: [...state.schedules, s] }));
    get().saveToStorage();
  },

  updateSchedule: (id, updates) => {
    set((state) => ({
      schedules: state.schedules.map((s) =>
        s.id === id ? { ...s, ...updates } : s
      ),
    }));
    get().saveToStorage();
  },

  deleteSchedule: (id) => {
    set((state) => ({
      schedules: state.schedules.filter((s) => s.id !== id),
    }));
    get().saveToStorage();
  },

  toggleSchedule: (id) => {
    set((state) => ({
      schedules: state.schedules.map((s) =>
        s.id === id ? { ...s, enabled: !s.enabled } : s
      ),
    }));
    get().saveToStorage();
  },

  loadFromStorage: async () => {
    try {
      const raw = await AsyncStorage.getItem('esp32_store');
      if (raw) {
        const parsed = JSON.parse(raw);
        set({
          ipAddress: parsed.ipAddress || '',
          schedules: parsed.schedules || [],
        });
      }
    } catch (e) {
      console.error('Failed to load storage:', e);
    }
  },

  saveToStorage: async () => {
    try {
      const { ipAddress, schedules } = get();
      await AsyncStorage.setItem(
        'esp32_store',
        JSON.stringify({ ipAddress, schedules })
      );
    } catch (e) {
      console.error('Failed to save storage:', e);
    }
  },
}));
