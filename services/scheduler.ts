// services/scheduler.ts
// Evaluates active schedules against current time and fires commands

import { Schedule } from '../store/useStore';
import { sendOn, sendOff } from './deviceApi';

// Track last-fired time to avoid duplicate triggers within the same minute
const lastFired: Record<string, string> = {};

function currentTimeStr(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function currentDayOfWeek(): number {
  return new Date().getDay(); // 0=Sun
}

function shouldRunToday(schedule: Schedule): boolean {
  if (schedule.recurrence === 'once' || schedule.recurrence === 'daily') {
    return true;
  }
  if (schedule.recurrence === 'weekly') {
    return schedule.days.includes(currentDayOfWeek());
  }
  return false;
}

export async function evaluateSchedules(
  schedules: Schedule[],
  ipAddress: string
): Promise<void> {
  if (!ipAddress) return;

  const now = currentTimeStr();

  for (const schedule of schedules) {
    if (!schedule.enabled) continue;
    if (!shouldRunToday(schedule)) continue;

    // Check START time
    const startKey = `${schedule.id}_start`;
    if (schedule.startTime === now && lastFired[startKey] !== now) {
      lastFired[startKey] = now;
      console.log(`[SCHEDULER] Firing ON for schedule: ${schedule.label}`);
      await sendOn(ipAddress);
    }

    // Check STOP time
    const stopKey = `${schedule.id}_stop`;
    if (schedule.stopTime === now && lastFired[stopKey] !== now) {
      lastFired[stopKey] = now;
      console.log(`[SCHEDULER] Firing OFF for schedule: ${schedule.label}`);
      await sendOff(ipAddress);
    }
  }
}

// Format "HH:MM" to human-readable "8:30 AM"
export function formatTime(t: string): string {
  const [h, m] = t.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 || 12;
  return `${hour}:${String(m).padStart(2, '0')} ${period}`;
}

// Next occurrence label
export function nextOccurrenceLabel(schedule: Schedule): string {
  const now = new Date();
  const [h, m] = schedule.startTime.split(':').map(Number);
  const target = new Date();
  target.setHours(h, m, 0, 0);

  if (schedule.recurrence === 'once') {
    return target > now ? `Today at ${formatTime(schedule.startTime)}` : 'Expired';
  }
  if (schedule.recurrence === 'daily') {
    if (target > now) return `Today at ${formatTime(schedule.startTime)}`;
    return `Tomorrow at ${formatTime(schedule.startTime)}`;
  }
  if (schedule.recurrence === 'weekly') {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dayNames = schedule.days.map((d) => days[d]).join(', ');
    return `${dayNames} at ${formatTime(schedule.startTime)}`;
  }
  return '';
}
