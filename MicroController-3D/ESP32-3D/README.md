# ESP32-3D

An interactive 3D explorer of the **ESP32**, as found on an **ESP32-DevKitC V4** with an
**ESP32-WROOM-32** module: the board, the module under its shield can, the QFN-48 package,
the die, an Xtensa LX6 core, the memory map, the peripherals, the 2.4 GHz radio, the power
domains, down to one 40 nm CMOS transistor pair. Part of **MicroController-3D**, beside
ArduinoUno-3D; same controls and accuracy badges as the other explorers.

**Your board may differ.** Many boards sold as "ESP32 DevKit" are 30-pin copies (often
"DOIT DevKit V1") with a CH340 or CP2102 and a blue LED on GPIO2. Everything from the module
level down is the same chip.

## Run it (Fedora)

```bash
cd ~/Documents/VISUALS-3D/MicroController-3D/ESP32-3D
./run.sh            # then open http://localhost:8201
./run.sh --phone    # also reachable from a phone on the same Wi-Fi
```

`run.sh` starts Python's built-in web server; browsers refuse to load JavaScript modules from
`file://` addresses. Everything (three.js included) is in this folder: no internet needed.

## Levels

| Level | What you can do |
|---|---|
| Board | Explode the board into layers; Power paths (USB, 5V pin, 3V3 pin, Wi-Fi burst); Signal paths (RX, TX, auto-reset, download mode, BOOT button); Silkscreen/Functions pin names |
| Module | Lift the shield can; quad-SPI flash read; transmit through the printed antenna; the 40 MHz clock |
| Package | QFN-48 opened: mould, die, bond wires, lead frame, exposed pad; find the pin groups |
| Die | Floorplan (Illustrative); two cores sharing memory; a Wi-Fi packet arriving by DMA |
| Xtensa core | The 64-register ring and its 16-register window: CALL8, overflow, RETW, underflow; two cores and FreeRTOS |
| Memories | The address map (data bus 0x3F…, instruction bus 0x40…), flash partitions; boot from reset to setup(); a cache miss; IRAM_ATTR |
| Peripherals | About forty blocks; open the GPIO matrix, LEDC, and Touch/ADC |
| GPIO matrix | Route signals to pins with real register addresses and signal numbers |
| LEDC | PWM duty, resolution vs frequency, hardware fade, with oscilloscope and register watch |
| Touch · ADC | A finger as a capacitor; ADC attenuation ranges |
| Radio | Transmit and receive chains; the 13 Wi-Fi channels; BLE advertising channels |
| Power | Seven power modes from 240 mA to 5 µA, with battery-life arithmetic; why a DevKitC still draws milliamps |
| Transistor | A planar 40 nm CMOS inverter; links to CPU-3D's FinFET (8001) and the Uno (8200) |

Header buttons: **➜ digitalWrite** (7 steps, from C to the pin), **➜ Upload** (6 steps, esptool to boot),
**◎ Tour** (12 stops), **❦ History** (6 cards). **✦ Space notes** (key P) add a space-hardware note to every panel.

There is no Bench here: unlike avr8js for the Uno, no small, open, in-browser simulator of the ESP32 exists.

## Controls

Left-drag turns the view, right-drag pans, wheel zooms. Click a part to read about it;
double-click to go inside. Keys: E explode, F flip, X X-ray, S section, L labels,
P space notes, R reset, I / M / T inspect / move / rotate, O spin, Z full screen, V sound,
Backspace up a level.

See SOURCES.md for where every number comes from.
