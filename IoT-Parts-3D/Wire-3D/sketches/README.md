# Wire-3D bench sketches

Three sketches for the bench experiments listed under **⚒ Bench** in Wire-3D. Each is one folder,
as the Arduino IDE expects. Board: Arduino Uno R3. Checked by reading; **not yet compiled and run
on a board** (the build container has no `arduino-cli`).

| Sketch | Experiment | Parts |
|---|---|---|
| `jumper_drop` | 2 · resistance of ten jumpers | 10 jumpers, one 22 Ω **2 W** resistor |
| `antenna_hum` | 6 · a wire is an antenna | 2 jumpers, one 100 kΩ resistor |
| `serial_echo` | extra · the bytes on the cable | none |

The other experiments need no code: the magnet test (1), strip and count (3), watching Linux meet
the Uno with `sudo dmesg -w` and `lsusb -v -d 2341:` (4), and finding a charge-only cable (5).

On Fedora, compile and upload from a terminal with `arduino-cli` (if installed):

```
arduino-cli compile --fqbn arduino:avr:uno jumper_drop
arduino-cli upload  --fqbn arduino:avr:uno -p /dev/ttyACM0 jumper_drop
```

`compile` turns the sketch into machine code; `upload` runs avrdude, which sends it over the very
cable Wire-3D shows. If the port is refused, add yourself to the `dialout` group:
`sudo usermod -aG dialout $USER`, then log out and in.
