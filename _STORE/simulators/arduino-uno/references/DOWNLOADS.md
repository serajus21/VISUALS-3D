# Documents to download by hand

Claude's workspace and the laptop's shell cannot reach arduino.cc or microchip.com, so these come through the browser.
Save every file into this folder (`simulators/arduino-uno/references/`), with any name. Claude will sort and rename them.

## From Arduino (page: https://docs.arduino.cc/hardware/uno-rev3/)

1. Schematics: https://docs.arduino.cc/resources/schematics/A000066-schematics.pdf
2. CAD files (ZIP): https://docs.arduino.cc/static/6bb7a3ca51ebee82a252f60c0b418787/A000066-cad-files.zip
3. Full pinout: https://docs.arduino.cc/resources/pinouts/A000066-full-pinout.pdf
4. Datasheet: on the page above, under "Downloadable resources", click "Datasheet" (no direct link was found).

## From Microchip

5. ATmega328P data sheet (document DS40002061): open https://www.microchip.com/en-us/product/ATmega328P, go to Documentation, and download "ATmega48A/PA/88A/PA/168A/PA/328/P Data Sheet".
6. AVR Instruction Set Manual (document DS40002198): https://www.microchip.com/DS40002198
7. ATmega16U2 data sheet: https://www.microchip.com/content/dam/mchp/documents/OTH/ProductDocuments/DataSheets/doc7799.pdf

Status: all seven received 2026-12-08, in references/requested-downloads/.

## Phase 3a (part data sheets), saved in `references/parts/`

1. NCP1117 (onsemi): https://www.onsemi.com/download/data-sheet/pdf/ncp1117-d.pdf: received 2026-12-08, filed as `parts/onsemi-NCP1117-D.pdf` (NCP1117/D Rev. 31)
2. FDN340P (onsemi): https://www.onsemi.com/download/data-sheet/pdf/fdn340p-d.pdf: received 2026-12-08, filed as `parts/onsemi-FDN340P-D.pdf` (FDN340P/D Rev. 9)
3. LP2985 (TI): received
4. LMV358 (TI): received
5. MF-MSMF (Bourns): received
6. CD1206-S01575 (Bourns): received
7. CG0603MLC-05E (Bourns): received

## Phase 3b (bodies for the Bench in 3D), to save in `references/parts/`

The CAD files name these parts; where they name no maker, a part of the same outline is given as a stand-in.

1. X2, USB-B (Amphenol FCI 61729): https://www.amphenol-cs.com/media/wysiwyg/files/drawing/61729.pdf
2. X1, power jack 2.1 × 5.5 mm (no part number in the CAD or the UDS); stand-in, Same Sky PJ-102A: https://www.sameskydevices.com/product/resource/pj-102a.pdf
3. Y2, Murata CSTCE16M0V53-R0 (obsolete): https://www.murata.com/en-us/products/productdetail?partno=CSTCE16M0V53-R0 (its Data Sheet button)
4. PC1, PC2, Panasonic EEE-1EA470WP, size D (UDS; the CAD says PANASONIC_D, 47u): https://industrial.panasonic.com/ww/products/pt/aluminum-cap-smd/documents (Products Catalog)
5. RESET, TS42031-160R-TR-7260: no maker's data sheet could be found; outline from the CAD (package TS42), height to be measured on a real board
6. RN1 to RN4, Bourns CAY16: https://www.bourns.com/docs/product-datasheets/catcay.pdf
7. ZU4's socket, DIP-28, 0.3 in (not named in the CAD); stand-in, TE 1-2199298-9: https://www.te.com/en/product-1-2199298-9.html (Customer Drawing)
8. POWER, IOH, IOL, AD, female headers 2.54 mm, 8.5 mm high ("8x1F-H8.5"); Samtec SSW: https://suddendocs.samtec.com/catalog_english/ssw_th.pdf
9. Y1, ECS-160-20-4X-DU (UDS; the CAD says package QS, through-hole): https://ecsxtal.com/store/pdf/hc-49usx.pdf

Status: received 2026-12-09 and filed in `parts/`: Amphenol-61729, SameSky-PJ-102A, Murata-CSTCE16M0V53-R0, Panasonic-AlElectrolytic-SMD-catalog, Bourns-CATCAY, TE-2199298-DIP-socket, Samtec-SSW-SSQ-F-226, ECS-HC-49USX (their text in `text/`). The reset switch has no drawing (P-366).

## Phase 4 (Circuit Lab, Tier A parts), to save in `references/parts/`

Listed 2026-12-09. Each link was checked to open the maker's own document (some are hosted by a distributor). Save each under the file name given.

| # | Part | Document | Link | Save as |
|---|---|---|---|---|
| 1 | Red LED 5 mm | Kingbright WP7113ID, Rev V.14A | https://www.kingbrightusa.com/images/catalog/SPEC/WP7113ID.pdf | `Kingbright-WP7113ID.pdf` |
| 2 | Green LED 5 mm | Kingbright WP7113GD, Rev V.12B | https://www.kingbrightusa.com/images/catalog/SPEC/WP7113GD.pdf | `Kingbright-WP7113GD.pdf` |
| 3 | Yellow LED 5 mm | Kingbright WP7113YD, Rev V.11B | https://www.kingbrightusa.com/images/catalog/SPEC/WP7113YD.pdf | `Kingbright-WP7113YD.pdf` |
| 4 | Blue LED 5 mm | Kingbright WP7113QBC/D, Rev V.18B | https://www.kingbrightusa.com/images/catalog/SPEC/WP7113QBC-D.pdf | `Kingbright-WP7113QBC-D.pdf` |
| 5 | White LED 5 mm | Kingbright WP7113QWC/D, Rev V.6B | https://www.kingbrightusa.com/images/catalog/SPEC/WP7113QWC-D.pdf | `Kingbright-WP7113QWC-D.pdf` |
| 6 | Pushbutton 6 × 6 mm | Omron B3F (bounce 5 ms max.) | https://assets.rs-online.com/v1698873094/Datasheets/e6136bac08cd3df74e190e2af5cdb4e1.pdf | `Omron-B3F.pdf` |
| 7 | Potentiometer 10 kΩ | Bourns PTV09 | https://www.bourns.com/data/global/pdfs/PTV09.pdf | `Bourns-PTV09.pdf` |
| 8 | Trimmer 10 kΩ | Bourns 3362, Rev 03/25 | https://www.bourns.com/docs/Product-Datasheets/3362.pdf | `Bourns-3362.pdf` |
| 9 | Resistors 1/4 W | Yageo CFR, V.2 (2023-09-27) | https://cdn.sparkfun.com/assets/a/9/3/0/e/yageo-cfr_datasheet.pdf | `Yageo-CFR.pdf` |
| 10 | Ceramic capacitors | Vishay K Series (doc 45171) | https://www.farnell.com/datasheets/4661242.pdf | `Vishay-K-Series.pdf` |
| 11 | Electrolytic capacitors | Nichicon UVR (CAT.8100M) | https://static6.arrow.com/aropdfconversion/b0330b4e862ffdf609d699c559620053342a8fc5/e-uvr.pdf | `Nichicon-UVR.pdf` |
| 12 | Breadboard, full | BusBoard BB830-KIT, Rev 1 (the Rev 7 link first given would not load for Serajus) | https://www.mouser.com/datasheet/2/58/BPS_DAT__BB830_KIT__Datasheet-1282386.pdf | `BusBoard-BB830.pdf` |
| 13 | Breadboard, half | BusBoard BB300 + BB400, Rev 5 | https://www.mouser.com/datasheet/2/58/BPS-DAT-(BB300)-Datasheet-1282427.pdf | `BusBoard-BB400.pdf` |

Known gap: no breadboard maker states a contact resistance (BB830 gives only 36 V, 2 A, 50,000 insertions, 21–26 AWG). The value will be marked typical, or measured on Serajus's own breadboard. Jumper wires need no data sheet: their resistance follows from copper and the wire gauge.

Status: 1–11 and 13 received 2026-12-09 (renamed by Claude to the names above). 12 received 2026-12-10, after the phase was built, as `BusBoard-BB830-KIT.pdf`; it confirms the model (SPEC 8.43, P-383).

## Phase 5 (more parts: Tier A's remainder and Tier B), to save in `references/parts/`

Listed 2026-12-10, before Phase 5 begins in a new chat. Links checked to open the named document unless marked "unchecked". Tier C (OLED, MAX7219 matrix, WS2812B, IR receiver, MPU-6050, BMP280, DS3231, HC-05, microSD, PC817, 7805, crystal) waits for a later list.

| # | Part | Document | Link | Save as |
|---|---|---|---|---|
| 1 | RGB LED, common cathode | Kingbright WP154A4SUREQBFZGC, V.11A | https://www.kingbrightusa.com/images/catalog/SPEC/WP154A4SUREQBFZGC.pdf | `Kingbright-WP154A4SUREQBFZGC.pdf` |
| 2 | RGB LED, common anode | Kingbright WP154A4SEJ3VBDZGC/CA, V.5A | https://www.kingbrightusa.com/images/catalog/SPEC/WP154A4SEJ3VBDZGC-CA.pdf | `Kingbright-WP154A4SEJ3VBDZGC-CA.pdf` |
| 3 | Active buzzer (internal drive) | Same Sky CEM-1205-IC | https://www.mouser.com/datasheet/2/670/cem_1205_ic-2474867.pdf | `SameSky-CEM-1205-IC.pdf` |
| 4 | Passive buzzer (external drive) | Same Sky CEM-1206S | https://www.sameskydevices.com/product/resource/cem-1206s.pdf | `SameSky-CEM-1206S.pdf` |
| 5 | Micro servo SG90 | TowerPro SG90 (distributor's sheet; TowerPro publishes none) | https://mouser.com/datasheet/2/1398/Soldered_101246-3507941.pdf | `SG90-Soldered.pdf` |
| 6 | Signal diode 1N4148 | onsemi 1N914/D, Rev. 6 | https://www.onsemi.com/download/data-sheet/pdf/1n914-d.pdf | `onsemi-1N914-1N4148.pdf` |
| 7 | Rectifier 1N4007 | onsemi 1N4001/D, Rev. 18 | https://www.onsemi.com/download/data-sheet/pdf/1n4001-d.pdf | `onsemi-1N4001-1N4007.pdf` |
| 8 | Zener 5.1 V (1N5231B) | onsemi 1N5221B/D, Rev. 5 | https://www.onsemi.com/download/data-sheet/pdf/1n5221b-d.pdf | `onsemi-1N5221B-series.pdf` |
| 9 | NPN BC547 | onsemi BC546/D, Rev. 8 | https://www.onsemi.com/download/data-sheet/pdf/bc546-d.pdf | `onsemi-BC546-BC547.pdf` |
| 10 | NPN 2N2222A | onsemi P2N2222A/D, Rev. 7 | https://www.onsemi.com/download/data-sheet/pdf/p2n2222a-d.pdf | `onsemi-P2N2222A.pdf` |
| 11 | PNP 2N3906 | onsemi 2N3906/D, Rev. 4 | https://www.onsemi.com/download/data-sheet/pdf/2n3906-d.pdf | `onsemi-2N3906.pdf` |
| 12 | MOSFET 2N7000 | onsemi 2N7000/D, Rev. 8 | https://www.onsemi.com/download/data-sheet/pdf/2n7000-d.pdf | `onsemi-2N7000.pdf` |
| 13 | MOSFET IRLZ44N | Infineon IRLZ44NPbF, Rev. 2.1 | https://www.infineon.com/assets/row/public/documents/24/49/infineon-irlz44npbf-datasheet-en.pdf | `Infineon-IRLZ44NPbF.pdf` |
| 14 | NTC thermistor 10 kΩ | Vishay NTCLE100E3 (doc. 29049) | https://www.vishay.com/docs/29049/ntcle100.pdf | `Vishay-NTCLE100E3.pdf` |
| 15 | Temperature sensor LM35 | TI SNIS159H | https://www.ti.com/lit/ds/symlink/lm35.pdf | `TI-LM35.pdf` |
| 16 | Temperature sensor DS18B20 | Analog Devices (Maxim) 19-7487 Rev 6 | https://www.analog.com/media/en/technical-documentation/data-sheets/DS18B20.pdf | `ADI-DS18B20.pdf` |
| 17 | DHT11 | translated maker's sheet (OSEPP) | https://www.mouser.com/datasheet/2/758/DHT11-Technical-Data-Sheet-Translated-Version-1143054.pdf | `DHT11.pdf` |
| 18 | DHT22 / AM2302 | Aosong | https://cdn.sparkfun.com/assets/f/7/d/9/c/DHT22.pdf | `Aosong-DHT22.pdf` |
| 19 | Ultrasonic HC-SR04 | Elecfreaks user guide | https://cdn.sparkfun.com/datasheets/Sensors/Proximity/HCSR04.pdf | `HC-SR04.pdf` |
| 20 | PIR HC-SR501 | Handson Technology user guide | https://handsontec.com/dataspecs/sensor/PIR%20SR501%20Motion%20Sensor.pdf | `HC-SR501.pdf` |
| 21 | PIR controller inside it | BISS0001 | https://www.makerguides.com/wp-content/uploads/2019/07/BISS0001-Datasheet.pdf | `BISS0001.pdf` |
| 22 | LCD controller HD44780U | Hitachi ADE-207-272(Z) | https://cdn.sparkfun.com/assets/9/5/f/7/b/HD44780.pdf | `Hitachi-HD44780U.pdf` |
| 23 | I²C backpack PCF8574 | TI SCPS068K | https://www.ti.com/lit/ds/symlink/pcf8574.pdf | `TI-PCF8574.pdf` |
| 24 | Shift register 74HC595 | TI SCLS041J | https://www.ti.com/lit/ds/symlink/sn74hc595.pdf | `TI-SN74HC595.pdf` |
| 25 | 7-segment, 1 digit | Kingbright SC56-11SRWA (common cathode) | https://www.kingbrightusa.com/images/catalog/SPEC/SC56-11SRWA.pdf | `Kingbright-SC56-11SRWA.pdf` |
| 26 | 7-segment, 4 digits | Kingbright CA56-12SRWA (common anode) | https://www.kingbrightusa.com/images/catalog/SPEC/CA56-12SRWA.pdf | `Kingbright-CA56-12SRWA.pdf` |
| 27 | Motor driver L298 | ST DS0218 Rev 5 | https://www.st.com/resource/en/datasheet/l298.pdf | `ST-L298.pdf` |
| 28 | Motor driver L293D | TI SLRS008D | https://www.ti.com/lit/ds/symlink/l293.pdf | `TI-L293D.pdf` |
| 29 | Stepper driver ULN2003A | TI SLRS027T | https://www.ti.com/lit/ds/symlink/uln2003a.pdf | `TI-ULN2003A.pdf` |
| 30 | Stepper 28BYJ-48 | Kiatronics sheet | https://www.mouser.com/datasheet/2/758/stepd-01-data-sheet-1143075.pdf | `28BYJ-48.pdf` |
| 31 | Relay SRD-05VDC-SL-C | Songle (unchecked) | https://www.circuitbasics.com/wp-content/uploads/2015/11/SRD-05VDC-SL-C-Datasheet.pdf | `Songle-SRD-05VDC-SL-C.pdf` |
| 32 | RFID reader MFRC522 | NXP Rev. 3.9 | https://www.nxp.com/docs/en/data-sheet/MFRC522.pdf | `NXP-MFRC522.pdf` |
| 33 | Rotary encoder (KY-040 type) | Bourns PEC11R, REV. 04/26 | https://www.bourns.com/docs/Product-Datasheets/PEC11R.pdf | `Bourns-PEC11R.pdf` |
| 34 | DIP switch | C&K SDA | https://www.ckswitches.com/media/1327/sda.pdf | `CK-SDA.pdf` |
| 35 | Slide switch | C&K OS (redirects to Littelfuse; unchecked) | https://www.ckswitches.com/media/1428/os.pdf | `CK-OS.pdf` |
| 36 | 9 V battery | Energizer 522 | https://data.energizer.com/pdfs/522.pdf | `Energizer-522.pdf` |

No maker's sheet exists (or none could be reached) for: the photoresistor (GL5528 and the like), the 4 × 4 membrane keypad, the joystick module (two 10 kΩ potentiometers and a switch), the MG996R servo, small DC motors, and the AA cell (Energizer's E91 page would not open here). These will be modelled as "typical", as D8 says, or measured on Serajus's own parts.

Status: all 36 received 2026-12-10, each checked to be a genuine PDF, and renamed to the "Save as" names above. The C&K sheets (34, 35) now come under the Littelfuse name (file names "Littelfuse-CK-DIP-SDA-Series" and "Littelfuse-CK-Slide-OS-Series"); their contents are to be confirmed when Phase 5 reads them. Phase 5a (2026-12-11) read sheets 1-15 and 31 (P-384 to P-398).

## Phase 5b: two more, when convenient (not needed to run anything)

| # | Part | Document | Address | Save as |
|---|---|---|---|---|
| 37 | DC motor FA-130RA | Mabuchi's own FA-130RA sheet (P-411 is read from a copy Parallax hosts) | https://forums.parallax.com/uploads/attachments/53807/56129.pdf, or Mabuchi's product page | `Mabuchi-FA-130RA.pdf` |
| 38 | DHT22 / AM2302 | Aosong's AM2302 manual (to settle SPEC 8.54 from the maker's newer document) | search "AM2302 Aosong product manual" on aosong.com | `Aosong-AM2302.pdf` |
