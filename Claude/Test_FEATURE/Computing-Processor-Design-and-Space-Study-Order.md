# Computing, Processor Design and Space: Sources and Study Order

Caveat: I could not verify the audio of every episode, nor the current catalogue of any streaming service. Check a title on JustWatch (justwatch.com), with the country set to the US or UK, before relying on it.

## 1. Music-light video and reading (mostly speech or silence)

| Source | Where | What it gives you |
|---|---|---|
| Ben Eater (8-bit computer, 6502 series) | YouTube | A processor built from logic chips on breadboards; to my knowledge no background music |
| Onur Mutlu, Digital Design and Computer Architecture (ETH Zürich) | YouTube | A full university course, rigorous, lecture style |
| Hennessy and Patterson, "A New Golden Age for Computer Architecture" (2018 Turing lecture) | YouTube | History of RISC and the future of processor design |
| CuriousMarc (Apollo Guidance Computer restoration) | YouTube | A computer under severe limits of size, power and reliability; relevant to space |
| Computer History Museum | YouTube | Lectures and oral histories by the builders themselves |
| Computer Chronicles | Internet Archive | 1980s-90s television programme showing technology as it was new |
| Ken Shirriff, righto.com | Web (reading) | Vintage chips examined under the microscope; no audio |

## 2. Documentaries that contain background music

- Triumph of the Nerds (1996); The Machine That Changed the World (1992): YouTube or Internet Archive, when available
- Silicon Cowboys (rise of Compaq): availability varies by country

Tip: use "Show transcript" beneath a YouTube video, mute it, and read.

## 3. Books, in reading order

Foundations of computing and architecture:
1. Charles Petzold, Code
2. Nisan and Schocken, The Elements of Computing Systems (Nand2Tetris)
3. Patterson and Hennessy, Computer Organization and Design (RISC-V edition)
4. Hennessy and Patterson, Computer Architecture: A Quantitative Approach

History:
1. Walter Isaacson, The Innovators
2. Riordan and Hoddeson, Crystal Fire (the transistor)
3. David Mindell, Digital Apollo (guidance computers and the Moon landings)

Preview a few pages of each to confirm the language suits you.

## 4. Suggested study plan

Stage 1: Signals to logic
- Read Code (Petzold), chapters on relays, gates and adders
- Watch Ben Eater's early videos alongside
- Project: build an AND, OR and XOR from transistors or gate chips

Stage 2: Logic to a working computer
- Work through Nand2Tetris, hardware projects first
- Continue Ben Eater's 8-bit computer series
- Project: on the ATmega328P, toggle a pin by writing to the DDRB and PORTB registers directly, without Arduino library calls

Stage 3: Architecture proper
- Patterson and Hennessy (RISC-V edition)
- Mutlu's lectures in parallel
- Project: examine the assembly that avr-gcc produces for a small C function, and trace each instruction to a register change

Stage 4: Space-oriented depth
- Digital Apollo (Mindell)
- CuriousMarc's Apollo computer restoration
- Study: radiation effects (bit flips), error-correcting codes, power and memory limits

Stage 5: Advanced
- Hennessy and Patterson, Quantitative Approach
- Computer History Museum talks for context

## 5. Notes

- Most of the above is free, so no VPN is needed for it.
- Streaming regional restrictions are usually part of a service's terms; use a VPN at your own discretion.
