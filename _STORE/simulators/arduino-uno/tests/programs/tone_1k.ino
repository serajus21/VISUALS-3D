// T9b: tone() on pin 8 (PB0). tone() takes Timer2 in CTC mode and toggles the pin in the
// compare-match interrupt. For 1000 Hz it chooses clk/32 and OCR2A = 249 (Tone.cpp), so the
// pin changes every 250 x 32 = 8000 cycles: the only test of Timer2's clk/32 setting.
void setup() {
  tone(8, 1000);
}

void loop() {
}
