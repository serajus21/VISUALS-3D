// pwm_breathe: an LED that breathes, by pulse-width modulation.
// Wiring: pin 9 -> 220 Ohm -> LED anode; LED cathode -> GND.
// analogWrite(9, v) makes Timer1 switch pin 9 fully on and off about 490 times a second;
// v (0..255) sets the share of each period that the pin is HIGH. The LED gets either its full
// current or none; your eye averages the flicker.
// Perceived brightness is far from proportional to light, so v follows a curve: v = 255 * x^2.2.

const byte LED_PIN = 9;

void setup() { pinMode(LED_PIN, OUTPUT); Serial.begin(115200); }

void loop() {
  for (int k = 0; k <= 200; k++) {               // in
    float x = k / 200.0;
    analogWrite(LED_PIN, (int)(255.0 * pow(x, 2.2) + 0.5));
    delay(10);
  }
  for (int k = 200; k >= 0; k--) {               // and out
    float x = k / 200.0;
    analogWrite(LED_PIN, (int)(255.0 * pow(x, 2.2) + 0.5));
    delay(10);
  }
}
