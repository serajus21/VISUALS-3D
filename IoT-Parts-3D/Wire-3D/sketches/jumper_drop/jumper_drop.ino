// jumper_drop: measure the resistance of a chain of jumpers (Wire-3D bench experiment 2).
//
// Wiring (all on the breadboard):
//   Uno 5V --- 22 ohm, 2 W resistor --- node A --- jumper 1 --- jumper 2 --- ... --- jumper 10 --- Uno GND
//   Uno A0 --- node A   (A0 sees the voltage across the whole jumper chain)
// Current: about 5 V / 22 ohm = 0.23 A. The resistor dissipates about 1.1 W: it gets warm, which is why
// it must be rated 2 W. Do NOT leave it on for hours, and never use a small 1/4 W resistor here.
//
// Why the 1.1 V internal reference: the chain drops only tens of millivolts. With the default 5 V
// reference one ADC step is 4.9 mV; with INTERNAL it is about 1.07 mV, five times finer.
// The internal reference is only accurate to about +-10 % (datasheet: 1.0 to 1.2 V); measure the
// AREF pin with a multimeter and enter it below for a better answer.

const float VREF = 1.10;      // volts: replace with your measured AREF voltage
const float VSUPPLY = 5.00;   // volts: replace with your measured 5V pin voltage
const float R_SERIES = 22.0;  // ohms: the series resistor
const int N_JUMPERS = 10;     // how many jumpers are in the chain

void setup() {
  Serial.begin(115200);
  analogReference(INTERNAL);
  for (int i = 0; i < 10; i++) { analogRead(A0); delay(10); }  // let the reference settle
  Serial.println(F("jumper_drop: chain voltage, current, resistance per jumper"));
}

void loop() {
  long sum = 0;
  for (int i = 0; i < 256; i++) sum += analogRead(A0);       // average 256 readings to reduce noise
  float counts = sum / 256.0;
  float vChain = counts * VREF / 1024.0;                       // volts across the chain
  float current = (VSUPPLY - vChain) / R_SERIES;               // amperes through the chain
  float rChain = vChain / current;                             // ohms, chain incl. all contacts
  Serial.print(F("V_chain = ")); Serial.print(vChain * 1000, 2); Serial.print(F(" mV   I = "));
  Serial.print(current * 1000, 1); Serial.print(F(" mA   R_chain = ")); Serial.print(rChain * 1000, 1);
  Serial.print(F(" mohm   per jumper = ")); Serial.print(rChain * 1000 / N_JUMPERS, 1); Serial.println(F(" mohm"));
  // Compare: 20 cm of 26 AWG stranded copper alone is about 24 mohm. The rest is contacts.
  delay(1000);
}
