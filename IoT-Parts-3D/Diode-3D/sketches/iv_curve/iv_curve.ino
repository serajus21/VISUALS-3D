// iv_curve: measure an LED's current-voltage curve with an Arduino Uno.
// Wiring: pin 9 -> 10 kOhm -> LED anode (long leg); LED cathode -> GND;
//         A0 -> LED anode; 10 uF capacitor from the anode to GND (minus leg to GND).
// The PWM on pin 9 is smoothed by the 10 kOhm resistor and the capacitor (time constant 0.1 s),
// so the LED sees a steady current: I = (average pin voltage - LED voltage) / 10 kOhm.
// Open the Serial Monitor at 115200 baud, copy the lines into a spreadsheet, plot I against V.
// Accuracy: VCC below assumes 5.00 V; measure your 5V pin with a multimeter and put the real value here.

const byte PWM_PIN = 9;
const byte SENSE = A0;
const float R = 10000.0;     // ohms
const float VCC = 5.00;      // volts: set to your board's measured 5V pin

float readVolts(byte pin) {
  long sum = 0;
  for (int i = 0; i < 64; i++) sum += analogRead(pin);   // average away the PWM ripple
  return sum / 64.0 * VCC / 1023.0;
}

void setup() {
  Serial.begin(115200);
  pinMode(PWM_PIN, OUTPUT);
  Serial.println(F("duty,V_pin_avg,V_led,I_uA"));
  for (int d = 0; d <= 255; d += 3) {
    analogWrite(PWM_PIN, d);
    delay(700);                              // about 7 time constants: settled
    float vPin = VCC * d / 255.0;
    float vLed = readVolts(SENSE);
    float iuA = (vPin - vLed) / R * 1e6;
    Serial.print(d); Serial.print(',');
    Serial.print(vPin, 3); Serial.print(',');
    Serial.print(vLed, 3); Serial.print(',');
    Serial.println(iuA, 1);
  }
  analogWrite(PWM_PIN, 0);
  Serial.println(F("done"));
}

void loop() {}
