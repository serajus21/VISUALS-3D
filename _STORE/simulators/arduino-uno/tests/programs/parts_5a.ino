// T35-T42: Phase 5a's test program. The test writes its commands into SRAM, the sketch carries them out:
//   0x0720  bits: 0 D4, 1 D7, 2 D8, 3 D12 (each written HIGH or LOW at every pass)
//   0x0721  analogWrite(9, x)     0x0722  analogWrite(10, x)     0x0723  analogWrite(6, x)
//   0x0724  tone on D5: frequency in Hz, 16 bits (0: noTone)
// Results from 0x0700, as 16-bit words: [0] analogRead(A0)  [1] analogRead(A1)  [2] passes through loop()
volatile uint16_t *const out = (volatile uint16_t *)0x0700;
volatile uint8_t *const cmd = (volatile uint8_t *)0x0720;
uint16_t toneNow = 0;

void setup() {
  pinMode(4, OUTPUT); pinMode(7, OUTPUT); pinMode(8, OUTPUT); pinMode(12, OUTPUT);
}

void loop() {
  uint8_t c = cmd[0];
  digitalWrite(4, c & 1 ? HIGH : LOW);
  digitalWrite(7, c & 2 ? HIGH : LOW);
  digitalWrite(8, c & 4 ? HIGH : LOW);
  digitalWrite(12, c & 8 ? HIGH : LOW);
  analogWrite(9, cmd[1]);
  analogWrite(10, cmd[2]);
  analogWrite(6, cmd[3]);
  uint16_t f = cmd[4] | (uint16_t)cmd[5] << 8;
  if (f != toneNow) { if (f) tone(5, f); else noTone(5); toneNow = f; }
  out[0] = analogRead(A0);
  out[1] = analogRead(A1);
  out[2]++;
}
