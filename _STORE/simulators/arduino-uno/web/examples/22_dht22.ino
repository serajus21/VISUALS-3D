// Circuit Lab: a DHT22 (AM2302) on pin 2 with a 10 kohm pull-up, read with Adafruit's DHT library. Build it from
// the Lab's Examples: "A DHT22 humidity sensor". Set its temperature and humidity in the Lab's panel.
//
// The Uno pulls the line low for about 1 ms to ask; the DHT22 answers with 40 bits, each a 50 us low and then a
// high of 26-28 us for 0 or 70 us for 1: humidity, temperature (tenths), and a checksum. It cannot be read more
// often than every 2 s: asked sooner, the library gives back the last reading.

#include <DHT.h>

DHT dht(2, DHT22);

void setup() {
  Serial.begin(9600);
  dht.begin();
}

void loop() {
  delay(2000);
  float h = dht.readHumidity(), t = dht.readTemperature();
  if (isnan(h) || isnan(t)) { Serial.println("no answer"); return; }
  Serial.print(h, 1);
  Serial.print(" %RH   ");
  Serial.print(t, 1);
  Serial.println(" C");
}
