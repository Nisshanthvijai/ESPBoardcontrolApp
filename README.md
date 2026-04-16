# ESP32 Motor/Pump Controller — Mobile App + Firmware

A complete IoT system to control and schedule a motor or pump via ESP32 and Wi-Fi,
operated from a React Native (Expo) mobile application.

---

## 📁 Project Structure

```
esp32-controller/
├── app/                        ← React Native (Expo) mobile app
│   ├── App.tsx                 ← Root component + navigation
│   ├── screens/
│   │   ├── HomeScreen.tsx      ← Dashboard: status + manual control
│   │   ├── SchedulesScreen.tsx ← Create/manage timed automations
│   │   └── SettingsScreen.tsx  ← Device IP config + setup guide
│   ├── store/
│   │   └── useStore.ts         ← Global state (Zustand + AsyncStorage)
│   ├── services/
│   │   ├── deviceApi.ts        ← HTTP calls to ESP32
│   │   └── scheduler.ts        ← Schedule evaluation logic
│   ├── app.json
│   ├── babel.config.js
│   └── package.json
│
└── firmware/
    └── esp32_motor_controller.ino  ← Arduino firmware for ESP32
```

---

## ⚙️ Part 1: ESP32 Firmware Setup

### Requirements
- **Board**: ESP32 (any variant — DevKit, WROOM, etc.)
- **IDE**: Arduino IDE 2.x
- **Library**: ArduinoJson (install via Library Manager)

### Hardware Wiring
```
ESP32 GPIO 26  ──→  Relay Module IN pin
ESP32 GND      ──→  Relay Module GND
ESP32 3.3V/5V  ──→  Relay Module VCC

Relay COM  ──→  Motor/Pump power supply
Relay NO   ──→  Motor/Pump positive terminal
```

### Steps
1. Open `firmware/esp32_motor_controller.ino` in Arduino IDE
2. Edit these two lines with your Wi-Fi credentials:
   ```cpp
   const char* WIFI_SSID     = "YOUR_WIFI_SSID";
   const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
   ```
3. If your relay triggers on LOW (active-low), set:
   ```cpp
   const bool RELAY_ACTIVE_HIGH = false;
   ```
4. Install the **ArduinoJson** library:
   - Tools → Manage Libraries → search "ArduinoJson" → Install
5. Select your board: Tools → Board → ESP32 Arduino → ESP32 Dev Module
6. Upload the sketch
7. Open Serial Monitor at **115200 baud**
8. Note the IP address printed — you'll need this in the app

### REST API Endpoints (served on port 80)
| Method | Endpoint  | Description            | Response                        |
|--------|-----------|------------------------|---------------------------------|
| GET    | /status   | Get device state       | `{"state":"ON","uptime":120}`   |
| GET    | /on       | Turn motor ON          | `{"success":true,"state":"ON"}` |
| GET    | /off      | Turn motor OFF         | `{"success":true,"state":"OFF"}`|

---

## 📱 Part 2: Mobile App Setup

### Requirements
- **Node.js** v18+ → https://nodejs.org
- **VS Code** (you already have this ✓)
- **Expo Go** app installed on your phone (from App Store / Google Play)

### Installation Steps

```bash
# 1. Navigate to the app folder
cd esp32-controller/app

# 2. Install dependencies
npm install

# 3. Start the development server
npx expo start
```

After running `npx expo start`, a QR code will appear in the terminal.
Scan it with the **Expo Go** app on your phone.
Make sure your phone and computer are on the same Wi-Fi network.

### App Usage
1. **Settings tab** → Enter the ESP32 IP address → Save → Test Connection
2. **Home tab** → Tap START/STOP for manual motor control
3. **Schedules tab** → Tap + to create a timed automation

---

## 🔄 How Scheduling Works

- The app checks active schedules every **10 seconds**
- When `startTime` matches the current time (HH:MM), it sends `GET /on`
- When `stopTime` matches, it sends `GET /off`
- Schedules can repeat **once**, **daily**, or **weekly** (choose specific days)
- All schedules are saved to the phone's local storage

> ⚠️ **Important**: The app must be open (foreground or background) for schedules to fire.
> For fully autonomous operation when the app is closed, consider adding time-based logic
> directly into the ESP32 firmware using NTP time sync.

---

## 🛠️ Troubleshooting

| Problem | Solution |
|---|---|
| App can't reach device | Ensure phone + ESP32 on same Wi-Fi. Check IP in Serial Monitor |
| Relay doesn't trigger | Check GPIO 26 wiring. Try toggling `RELAY_ACTIVE_HIGH` |
| Schedule doesn't fire | Keep app open in background. Check time format is HH:MM |
| `npm install` errors | Make sure Node.js 18+ is installed |
| Expo QR not working | Install Expo Go app. Use same Wi-Fi as development PC |

---

## 🔧 Customization

- **Change relay pin**: Edit `const int RELAY_PIN = 26;` in firmware
- **Change polling interval**: Edit `setInterval(poll, 10000)` in `App.tsx` (ms)
- **Add more endpoints**: Add `server.on("/custom", ...)` in firmware + call from `deviceApi.ts`
