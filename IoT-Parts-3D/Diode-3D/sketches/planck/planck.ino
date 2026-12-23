// planck: find the voltage at which an LED begins to conduct (10 uA), for Planck's constant.
// Same wiring as iv_curve: pin 9 -> 10 kOhm -> LED anode; cathode -> GND; A0 -> anode; 10 uF anode -> GND.
// Run it once for each LED colour, note the printed voltage, and the LED's wavelength from its datasheet.
// Then plot V against 1/wavelength: slope = h c / q, so h = slope * q / c.
//   q = 1.602e-19 C, c = 2.998e8 m/s. Expect roughly 6.6e-34 J s, within about 20%.
// Why only roughly: at 10 uA heat helps some electrons over the barrier, and blue InGaN LEDs need
// extra voltage for their resistance and built-in fields. The turn-on voltage is not exactly E/q.

const byte PWM_PIN = 9;
const byte SENSE = A0;
const float R = 10000.0;
const float VCC = 5.00;               // set to your board's measured 5V pin
const float I_ON = 10e-6;             // the current we call "just conducting": 10 uA

float readVolts(byte pin) { long s = 0; for (int i = 0; i < 64; i++) s += analogRead(pin); return s / 64.0 * VCC / 1023.0; }

void setup() {
  Serial.begin(115200);
  pinMode(PWM_PIN, OUTPUT);
  for (int d = 0; d <= 255; d++) {
    analogWrite(PWM_PIN, d);
    delay(500);
    float vPin = VCC * d / 255.0, vLed = readVolts(SENSE);
    float i = (vPin - vLed) / R;
    if (i >= I_ON) {
      Serial.print(F("Turn-on (10 uA) at V_led = ")); Serial.print(vLed, 3); Serial.println(F(" V"));
      Serial.print(F("Photon energy estimate E = q V = ")); Serial.print(vLed, 3); Serial.println(F(" eV"));
      Serial.print(F("Wavelength estimate 1239.84 / E = ")); Serial.print(1239.84 / vLed, 0); Serial.println(F(" nm"));
      break;
    }
  }
  analogWrite(PWM_PIN, 0);
}

void loop() {}
