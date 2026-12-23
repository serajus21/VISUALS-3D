// T48: a rotary encoder on pins 2 (A) and 3 (B), common to ground, read by a state table that ignores bounce:
// a change is counted only along the code's valid sequence, and a detent only when both contacts are open again.
// Its push switch on pin 4. Results: 0x0700 the count of detents (16 bits, signed), 0x0702 the switch (0 pressed).
volatile int16_t *const count = (volatile int16_t *)0x0700;
volatile uint8_t *const sw = (volatile uint8_t *)0x0702;
// state: (A closed, B closed) as two bits; 3 is the detent (both open, read HIGH)
int8_t steps = 0;
uint8_t prev = 3;
void setup() { *count = 0; pinMode(2, INPUT_PULLUP); pinMode(3, INPUT_PULLUP); pinMode(4, INPUT_PULLUP); }
void loop() {
  uint8_t now = digitalRead(2) << 1 | digitalRead(3);
  if (now != prev) {
    // the order clockwise from the detent: 3 -> 1 (A closed) -> 0 (both) -> 2 (B only) -> 3
    static const int8_t move[16] = { 0, -1, 1, 0, 1, 0, 0, -1, -1, 0, 0, 1, 0, 1, -1, 0 };
    steps += move[prev << 2 | now];
    if (now == 3) { if (steps >= 4) (*count)++; else if (steps <= -4) (*count)--; steps = 0; }
    prev = now;
  }
  *sw = digitalRead(4);
}
