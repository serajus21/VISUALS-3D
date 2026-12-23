# Try it on your bench: the sketches

Open a sketch's folder in the Arduino IDE (File > Open), choose Board: Arduino Uno, upload, and open
the Serial Monitor at 115200 baud. Each sketch's first lines give its wiring.

| Sketch | What it shows | Level |
|---|---|---|
| (multimeter only) | Forward voltage of red and blue LEDs against 1239.84 / λ | Circuit |
| `pwm_breathe` | PWM brightness on pin 9 (Timer1) | Circuit |
| `led_sensor` | An LED working backwards, as a light sensor | Die |
| `iv_curve` | Your LED's current-voltage curve: the barrier giving way | Junction |
| `droop_ldr` | A rough look at droop (light per milliampere) | Quantum well |
| `planck` | Turn-on voltage of several colours, for Planck's constant | Crystal |

All are safe: the smallest resistor used with a pin is 100 Ω (under 20 mA for a blue LED).
These sketches have been checked by reading, not yet compiled and run on a board: if one misbehaves,
the comment at its top says what it should do.

On Fedora, if the IDE cannot open the port: `sudo usermod -aG dialout $USER`, then log out and in.
