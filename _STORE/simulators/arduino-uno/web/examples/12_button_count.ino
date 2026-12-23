// Circuit Lab: a pushbutton from pin 2 to ground, and an LED (with 330 ohms) from pin 12 to ground.
// Build it from the Lab's Examples: "A button on pin 2 with INPUT_PULLUP, an LED on pin 12".
//
// Pin 2 uses the chip's own pull-up resistor, so it reads HIGH while the button is up and LOW while it
// is pressed. Every change the pin sees is counted: a real contact bounces for a few milliseconds, so a
// single press may be counted more than once. Watch the count in the Serial Monitor.

const int BUTTON = 2;
const int LED = 12;
int last = HIGH;
unsigned long changes = 0;

void setup() {
  pinMode(BUTTON, INPUT_PULLUP);
  pinMode(LED, OUTPUT);
  Serial.begin(115200);
  Serial.println("Press the button.");
}

void loop() {
  int now = digitalRead(BUTTON);
  digitalWrite(LED, now == LOW ? HIGH : LOW);     // pressed: the LED lights
  if (now != last) {
    changes++;
    last = now;
    Serial.print(now == LOW ? "pressed " : "released");
    Serial.print("   changes seen: ");
    Serial.println(changes);
  }
}
