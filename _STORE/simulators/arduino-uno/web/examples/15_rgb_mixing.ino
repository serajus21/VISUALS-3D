// Circuit Lab: an RGB LED (common cathode) with 220 ohm on each colour: red on 9, green on 10, blue on 11.
// Build it from the Lab's Examples: "An RGB LED on pins 9, 10 and 11".
//
// Three LEDs in one lens. analogWrite gives each a share of the time; the eye mixes the three lights.
// With a common-ANODE LED the common leg goes to 5 V and a colour lights when its pin is LOW:
// then write 255 - value instead.

const int R = 9, G = 10, B = 11;

void colour(int r, int g, int b) {
  analogWrite(R, r);
  analogWrite(G, g);
  analogWrite(B, b);
}

void setup() {}

void loop() {
  for (int i = 0; i < 256; i += 5) { colour(255 - i, i, 0); delay(20); }   // red to green
  for (int i = 0; i < 256; i += 5) { colour(0, 255 - i, i); delay(20); }   // green to blue
  for (int i = 0; i < 256; i += 5) { colour(i, 0, 255 - i); delay(20); }   // blue to red
}
