// T25-T33: the Circuit Lab's test program. Results in SRAM from 0x0700, as 16-bit words:
//   [0] analogRead(A0), refreshed all the time   [1] falling edges seen on D2 (INT0)
//   [2] passes through loop()                    [3] digitalRead(2)   [4] digitalRead(12)
// Outputs: D12 and D8 high; D9 analogWrite(64): 25 % PWM (Timer1, 490 Hz). D2: input with the pull-up.
volatile uint16_t *const out = (volatile uint16_t *)0x0700;

void edge() { out[1]++; }

void setup() {
  pinMode(12, OUTPUT); digitalWrite(12, HIGH);
  pinMode(8, OUTPUT); digitalWrite(8, HIGH);
  analogWrite(9, 64);
  pinMode(2, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(2), edge, FALLING);
}

void loop() {
  out[0] = analogRead(A0);
  out[3] = digitalRead(2);
  out[4] = digitalRead(12);
  out[2]++;
}
