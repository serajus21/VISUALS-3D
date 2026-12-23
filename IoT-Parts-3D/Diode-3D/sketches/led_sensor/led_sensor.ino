// led_sensor: an LED used as a light sensor.
// Wiring: LED anode (long leg) -> pin 2; LED cathode (short leg) -> 220 Ohm -> pin 3. Nothing else.
// 1. Light it briefly (anode HIGH, cathode LOW).
// 2. Turn it round: cathode HIGH, anode LOW. This reverse-biases the junction and charges its small
//    capacitance (a few tens of picofarads) to 5 V.
// 3. Make the cathode pin an input (no pull-up) and time how long the charge takes to leak away.
//    Light absorbed in the active layer frees electron-hole pairs that carry the charge across:
//    brighter light, shorter time. Cover the LED with a finger and watch the time grow.
// Technique: P. Dietz, W. Yerazunis, D. Leigh, "Very Low-Cost Sensing and Communication Using
// Bidirectional LEDs", MERL TR2003-35 (2003).

const byte ANODE = 2, CATHODE = 3;
const unsigned long TIMEOUT_US = 2000000UL;   // give up after 2 s (very dark)

void setup() { Serial.begin(115200); }

void loop() {
  // 1. on for a moment, so you can see which LED it is
  pinMode(ANODE, OUTPUT); pinMode(CATHODE, OUTPUT);
  digitalWrite(ANODE, HIGH); digitalWrite(CATHODE, LOW);
  delay(20);
  // 2. reverse bias: charge the junction
  digitalWrite(ANODE, LOW); digitalWrite(CATHODE, HIGH);
  delayMicroseconds(100);
  // 3. let it discharge and time it
  pinMode(CATHODE, INPUT);                 // high impedance, no pull-up
  digitalWrite(CATHODE, LOW);              // make sure the internal pull-up is off
  unsigned long t0 = micros(), t;
  while (digitalRead(CATHODE) == HIGH) {
    t = micros() - t0;
    if (t > TIMEOUT_US) break;
  }
  t = micros() - t0;
  Serial.print(F("discharge time (us): "));
  Serial.println(t);
  delay(200);
}
