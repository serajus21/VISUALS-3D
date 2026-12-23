# Component catalogue

Parts commonly used with the Arduino Uno, whether Serajus owns them or not. Built in tiers: Tier A first (Phase 4), then B and C (Phase 5).

Phase 5b (2026-12-11, D69-D78) built the SG90 servo, the HC-SR04, the HC-SR501, the DS18B20, the DHT11 and DHT22, a rotary encoder (the Bourns PEC11R, as on the KY-040 module), the L293D and L298 motor drivers with a Mabuchi FA-130 motor, and the 28BYJ-48 stepper with its ULN2003A. Phase 5a (2026-12-11, D61) built the RGB LEDs, both buzzers, the 1N4148, 1N4007 and 5.1 V Zener, BC547 (B group), 2N2222 (P2N2222A) and 2N3906, 2N7000 and IRLZ44N, the 10 kΩ NTC, the LM35 and the bare 5 V relay (SRD-05VDC-SL-C). By D52 (2026-12-09), Phase 4 takes Tier A's infrastructure, passives, single-colour LEDs, pushbutton and instruments; the RGB LED, the buzzers and the SG90 servo go to Phase 5 with Tiers B and C.
For each part, Phase 0 adds its authority: the manufacturer's datasheet (or, for generic modules, the datasheet of the chip inside) in PROVENANCE.md.

## Infrastructure
| Part | Tier |
|---|---|
| Breadboard, full (830 points) and half (400 points) | A |
| Jumper wires (male-male, male-female, female-female) | A |
| USB A-to-B cable | A |
| 9 V battery with barrel plug; AA battery pack | B |

## Passive parts
| Part | Tier |
|---|---|
| Resistors, 1/4 W, E12 series values (10 ohm to 1 Mohm) | A |
| Potentiometer 10 kohm; trimmer 10 kohm | A |
| Ceramic capacitors (10 nF, 100 nF); electrolytic capacitors (10 uF to 1000 uF) | A |
| Photoresistor (LDR) | B |
| NTC thermistor 10 kohm | B |
| Crystal 16 MHz with 22 pF capacitors | C |

## Semiconductors
| Part | Tier |
|---|---|
| LEDs 5 mm: red, green, yellow, blue, white | A |
| RGB LED, common cathode and common anode | A |
| Diodes 1N4148 and 1N4007; Zener diode 5.1 V | B |
| NPN transistors BC547 and 2N2222; PNP 2N3906 | B |
| MOSFETs 2N7000 and IRLZ44N | B |
| Optocoupler PC817 | C |
| Voltage regulator 7805 | C |

## Input
| Part | Tier |
|---|---|
| Tactile pushbutton 6 x 6 mm (with real contact bounce) | A |
| Slide switch; DIP switch | B |
| Rotary encoder (KY-040 module) | B |
| 4 x 4 matrix keypad | B |
| Analogue joystick module | B |

## Output
| Part | Tier |
|---|---|
| Active buzzer; passive buzzer | A |
| 7-segment display, 1 digit and 4 digits | B |
| 16 x 2 character LCD (HD44780), parallel and with I2C backpack (PCF8574) | B |
| OLED 128 x 64, I2C (SSD1306) | C |
| 8 x 8 LED matrix with MAX7219 | C |
| Addressable LED strip (WS2812B) | C |

## Motion and power switching
| Part | Tier |
|---|---|
| Micro servo SG90 | A |
| Servo MG996R | B |
| DC motor with L298N or L293D driver | B |
| Stepper 28BYJ-48 with ULN2003 driver | B |
| 5 V relay module | B |

## Sensors
| Part | Tier |
|---|---|
| Ultrasonic distance HC-SR04 | B |
| Temperature and humidity DHT11, DHT22 | B |
| Temperature DS18B20 (1-Wire); LM35 (analogue) | B |
| PIR motion HC-SR501 | B |
| IR receiver VS1838B with remote | C |
| IMU MPU-6050 (I2C) | C |
| Pressure BMP280 (I2C) | C |
| Sound, soil moisture, IR obstacle modules | C |

## Communication and support ICs
| Part | Tier |
|---|---|
| RFID reader RC522 (MFRC522, SPI) with cards and tags | B |
| Shift register 74HC595 | B |
| Real-time clock DS3231 (I2C) | C |
| Bluetooth HC-05 (UART) | C |
| microSD card module (SPI) | C |

## Instruments (shared by Bench and Circuit Lab)
| Instrument | Tier |
|---|---|
| Multimeter: voltage, current, resistance, continuity, diode test | A |
| Bench power supply, adjustable, with current limit | A |
| Oscilloscope, 2 channels | B |
| Logic analyser, 8 channels, with UART, SPI and I2C decoding | B |

## Bench tools (Part 1)
Temperature-controlled soldering iron, solder and flux, solder wick, desoldering pump, hot-air station, tweezers, IC extractor, magnifier or microscope, side cutters, isopropyl alcohol and brush.
