// T46: two DS18B20s on pin 2 with a 4.7 kohm pull-up, read with the DallasTemperature library.
// The test writes the resolution into 0x0720 (9 to 12) and a request counter into 0x0721.
// Results: 0x0700 devices found (byte); 0x0704, 0x0708: temperatures (float) of devices 0 and 1; 0x070C readings.
#include <OneWire.h>
#include <DallasTemperature.h>
volatile uint8_t *const cmd = (volatile uint8_t *)0x0720;
volatile uint8_t *const found = (volatile uint8_t *)0x0700;
volatile float *const temps = (volatile float *)0x0704;
volatile uint16_t *const n = (volatile uint16_t *)0x070C;
OneWire ow(2);
DallasTemperature ds(&ow);
uint8_t res = 12, req = 0;
void setup() { ds.begin(); *found = ds.getDeviceCount(); }
void loop() {
  if (cmd[1] == req) return;
  req = cmd[1];
  if (cmd[0] >= 9 && cmd[0] <= 12 && cmd[0] != res) { res = cmd[0]; ds.setResolution(res); }
  ds.requestTemperatures();
  temps[0] = ds.getTempCByIndex(0);
  temps[1] = ds.getTempCByIndex(1);
  (*n)++;
}
