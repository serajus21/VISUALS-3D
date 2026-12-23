// T47: a DHT11 on pin 2 and a DHT22 on pin 3, read with Adafruit's DHT library.
// The test writes a request counter into 0x0720. Results (floats): 0x0700 DHT11 humidity, 0x0704 its temperature,
// 0x0708 DHT22 humidity, 0x070C its temperature; 0x0710 readings (16 bits).
#include <DHT.h>
volatile uint8_t *const cmd = (volatile uint8_t *)0x0720;
volatile float *const out = (volatile float *)0x0700;
volatile uint16_t *const n = (volatile uint16_t *)0x0710;
DHT a(2, DHT11), b(3, DHT22);
uint8_t req = 0;
void setup() { a.begin(); b.begin(); }
void loop() {
  if (cmd[0] == req) return;
  req = cmd[0];
  out[0] = a.readHumidity(true); out[1] = a.readTemperature(false, true);
  out[2] = b.readHumidity(true); out[3] = b.readTemperature(false, true);
  (*n)++;
}
