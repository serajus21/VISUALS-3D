// Circuit Lab: a rotary encoder (Bourns PEC11R): A on pin 2, B on pin 3, C to ground, its push switch on pin 4.
// Build it from the Lab's Examples: "A rotary encoder". Turn it with the buttons in the Lab's panel.
//
// Two contacts close and open a quarter of a step apart; which one closes first gives the direction. They bounce,
// so a change is counted only along the valid order of the four states, and a detent only when both are open.

const int8_t MOVE[16] = { 0, -1, 1, 0, 1, 0, 0, -1, -1, 0, 0, 1, 0, 1, -1, 0 };
uint8_t prev = 3;
int8_t steps = 0;
long count = 0;
bool pressed = false;

void setup() {
  Serial.begin(9600);
  pinMode(2, INPUT_PULLUP);
  pinMode(3, INPUT_PULLUP);
  pinMode(4, INPUT_PULLUP);
}

void loop() {
  uint8_t now = digitalRead(2) << 1 | digitalRead(3);
  if (now != prev) {
    steps += MOVE[prev << 2 | now];
    if (now == 3) {
      if (steps >= 4) { count++; Serial.println(count); }
      else if (steps <= -4) { count--; Serial.println(count); }
      steps = 0;
    }
    prev = now;
  }
  bool p = digitalRead(4) == LOW;
  if (p != pressed) { pressed = p; Serial.println(p ? "pressed" : "released"); }
}
