// Circuit Lab: a DS18B20 thermometer on pin 2, with a 4.7 kohm pull-up, read with the OneWire and
// DallasTemperature libraries. Build it from the Lab's Examples: "A DS18B20 on one wire".
//
// One wire carries everything: the Uno pulls it low in timed slots to send bits, and the DS18B20 pulls it low to
// answer. Each part has a 64-bit serial number, so many can share the wire; the library finds them by a search.
// A conversion at 12 bits takes up to 750 ms; the reading comes in steps of 0.0625 degrees.

#include <OneWire.h>
#include <DallasTemperature.h>

OneWire wire(2);
DallasTemperature sensors(&wire);

void setup() {
  Serial.begin(9600);
  sensors.begin();
  Serial.print("Devices on the wire: ");
  Serial.println(sensors.getDeviceCount());
}

void loop() {
  sensors.requestTemperatures();
  float c = sensors.getTempCByIndex(0);
  if (c == DEVICE_DISCONNECTED_C) Serial.println("no answer (check the wire and the pull-up)");
  else { Serial.print(c, 4); Serial.println(" C"); }
  delay(1000);
}
