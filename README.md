# CSE 3313 Computer Architecture: study guide

**A study guide for CSE 3313, midterm and final. The final part teaches the single-cycle MIPS datapath from zero with ten slow videos, builds it piece by piece, has a simulator that runs any instruction with your own numbers, and solves the past final questions. The midterm part covers MIPS, performance, machine language and arithmetic, with listings that run in the browser and four midterms solved.**

### [Open the guide: spicyfalcon619.github.io/cse3313-ca-guide](https://spicyfalcon619.github.io/cse3313-ca-guide/)

[![Live site](https://img.shields.io/badge/live%20site-open%20the%20guide-3F7D6C)](https://spicyfalcon619.github.io/cse3313-ca-guide/)
[![Test, build and publish](https://github.com/SpicyFalcon619/cse3313-ca-guide/actions/workflows/pages.yml/badge.svg)](https://github.com/SpicyFalcon619/cse3313-ca-guide/actions/workflows/pages.yml)
![Decks](https://img.shields.io/badge/decks-9-8EADFF)
![Final topics](https://img.shields.io/badge/final%20topics-56-3F7D6C)
![Midterm topics](https://img.shields.io/badge/midterm%20topics-84-2D766E)
![Midterms solved](https://img.shields.io/badge/midterms%20solved-4-A4640A)

Nothing to install and nothing to sign up for: open the link and start with F0 for the final, or Content 01 for the midterm.

![The start page of the CA guide](docs/screenshots/start.png)

## Quick links for the exam

| I want to&hellip; | Go to |
| --- | --- |
| **Final:** learn the datapath from zero, with videos | [F0, from zero](https://spicyfalcon619.github.io/cse3313-ca-guide/#f00) |
| **Final:** run any instruction with my own numbers | [Datapath simulator](https://spicyfalcon619.github.io/cse3313-ca-guide/#sim) |
| **Final:** understand the datapath | [F1, build the datapath](https://spicyfalcon619.github.io/cse3313-ca-guide/#f01) |
| **Final:** trace an instruction and get its control signals | [F2, running instructions](https://spicyfalcon619.github.io/cse3313-ca-guide/#f02) |
| **Final:** practise past final questions | [F3, Fall 2024 to Spring 2026](https://spicyfalcon619.github.io/cse3313-ca-guide/#f03) |
| **Final:** learn it by answering, one small step at a time | [Lessons](https://spicyfalcon619.github.io/cse3313-ca-guide/#lessons) |
| Start the midterm part from the beginning | [Content 01, introduction](https://spicyfalcon619.github.io/cse3313-ca-guide/#c01) |
| Learn performance (CPU time, CPI, Amdahl, power) | [Content 03](https://spicyfalcon619.github.io/cse3313-ca-guide/#c03) and [Content 04](https://spicyfalcon619.github.io/cse3313-ca-guide/#c04) |
| Learn MIPS memory, branches, loops, functions | [Content 05](https://spicyfalcon619.github.io/cse3313-ca-guide/#c05), [06](https://spicyfalcon619.github.io/cse3313-ca-guide/#c06) and [07](https://spicyfalcon619.github.io/cse3313-ca-guide/#c07) |
| Learn machine language and arithmetic | [Content 08](https://spicyfalcon619.github.io/cse3313-ca-guide/#c08) and [Content 09](https://spicyfalcon619.github.io/cse3313-ca-guide/#c09) |
| See the midterms solved | [Midterms 251 to 261](https://spicyfalcon619.github.io/cse3313-ca-guide/#c10) and [class tests](https://spicyfalcon619.github.io/cse3313-ca-guide/#c11) |
| Look up an instruction | [MIPS commands](https://spicyfalcon619.github.io/cse3313-ca-guide/#commands) and the [cheat sheet](https://spicyfalcon619.github.io/cse3313-ca-guide/#cheat) |
| Run my own MIPS program | [MIPS lab](https://spicyfalcon619.github.io/cse3313-ca-guide/#lab) |

## The final part

It follows Lecture 9, with Tasmin Sanjida's Final Content 01 alongside. More chapters will be added as the course reaches them.

| Chapter | Topics |
| --- | --- |
| [F0 · From zero](https://spicyfalcon619.github.io/cse3313-ca-guide/#f00) | Ten slow videos (74 minutes) with the same steps in writing: the basic words, where every bit range comes from, the parts, then `add`, `lw`, `sw`, the control values, `beq`, `addi`, `bne`, `j`, and what to draw when hardware is missing |
| [F1 · Build the datapath](https://spicyfalcon619.github.io/cse3313-ca-guide/#f01) | Single-cycle, multi-cycle and pipelined; fetch, registers, ALU, data memory, sign extension; the three MUXes; branch target and decision; main control and ALU control |
| [F2 · Trace instructions](https://spicyfalcon619.github.io/cse3313-ca-guide/#f02) | A six-question method, then `add`, `sub`, `and`, `or`, `nor`, `sw`, `lw`, `beq`, `bne`, `addi`, `andi`, `ori` and `j`, one stage at a time |
| [F3 · Past finals](https://spicyfalcon619.github.io/cse3313-ca-guide/#f03) | The five latest finals, Fall 2024 to Spring 2026, for the topics covered so far: custom instructions with the hardware they need, and single-cycle execution time |

The [Lessons](https://spicyfalcon619.github.io/cse3313-ca-guide/#lessons) tab teaches the topics of F1 and F2 again in six short lessons, about an hour in total, with a question on almost every step. The last one is a method for the made-up instructions in F3.

Each video can stop after every step, so you can draw the same wire on paper before you go on. Beside the videos there are small tools: count the bit ranges, draw a circuit one wire at a time, flip a MUX, and answer the eight control questions.

![A video page in F0, with a button to stop after every step](docs/screenshots/from-zero.png)

The [simulator](https://spicyfalcon619.github.io/cse3313-ca-guide/#sim) covers 19 instructions: `add`, `sub`, `and`, `or`, `nor`, `slt`, `sll`, `srl`, `jr`, `lw`, `sw`, `beq`, `bne`, `addi`, `slti`, `andi`, `ori`, `j` and `jal`. Pick a type, an instruction, registers and values. It fills in the 32 bits piece by piece, then traces the circuit wire by wire, draws any hardware the normal sheet lacks, and gives the reason for every step and every control value.

![The simulator running sll, with the added shifter in pink](docs/screenshots/simulator.png)

![The Final page, with its own topics in the bar](docs/screenshots/final.png)

![An instruction on the datapath, one stage at a time](docs/screenshots/datapath.png)

![A past final question with the added hardware marked](docs/screenshots/past-final.png)

## How the midterm part is organised

The midterm part is built entirely from Tasmin Sanjida's lecture slides, Content 01 to Content 09. The top bar has two halves, Midterm and Final. Opening one shows its own topics in a second row, with its past questions at the end, and a hero band on every page lists the deck's sub-topics as chips. Each sub-topic is its own page, tagged with the slides it comes from and kept in slide order, so you can read it with the slide deck open beside it. Inside a page the content is a short run of one-idea cards that you step through with Next or the arrow keys, the way you step through slides.

## The nine decks

| Deck | Topics (in slide order) |
| --- | --- |
| [01 · Introduction](https://spicyfalcon619.github.io/cse3313-ca-guide/#c01) | Course map, software and hardware, the operating system, compiler and assembler, the five components, SRAM and DRAM |
| [02 · MIPS basics](https://spicyfalcon619.github.io/cse3313-ca-guide/#c02) | ISA and RISC, the three-operand format, the 32 registers, the instruction table, first translations |
| [03 · Performance 1](https://spicyfalcon619.github.io/cse3313-ca-guide/#c03) | Response time and throughput, relative performance, CPU time, the clock, CPI and weighted CPI |
| [04 · Performance 2](https://spicyfalcon619.github.io/cse3313-ca-guide/#c04) | Power and the power wall, multicore, Amdahl's law (five examples), the MIPS-rate pitfall |
| [05 · Memory and branches](https://spicyfalcon619.github.io/cse3313-ca-guide/#c05) | Shifts, arrays with `lw` and `sw`, spilling, `beq`, `bne`, `slt`, `j`, `jal`, `jr` |
| [06 · Loops](https://spicyfalcon619.github.io/cse3313-ca-guide/#c06) | While, for and do-while loops, remainder by a power of two |
| [07 · Functions and stack](https://spicyfalcon619.github.io/cse3313-ca-guide/#c07) | Argument and result registers, `jal` and `jr`, the 11-step Practice 2, spilling to the stack |
| [08 · Machine language](https://spicyfalcon619.github.io/cse3313-ca-guide/#c08) | R, I and J formats, lookup tables, every encoding from the slides |
| [09 · Arithmetic](https://spicyfalcon619.github.io/cse3313-ca-guide/#c09) | Shift-and-add multiplication, the optimised multiplier, restoring division |

Two exam chapters follow the nine decks: [Midterms 251 to 261](https://spicyfalcon619.github.io/cse3313-ca-guide/#c10) (Spring 2025 to Spring 2026, solved question by question, with the methods they use) and the [two class tests](https://spicyfalcon619.github.io/cse3313-ca-guide/#c11) with the instructor's keys. The midterm answers are this guide's own working, checked by code; the class-test answers follow the official keys.

Two extra pages: an [exam cheat sheet](https://spicyfalcon619.github.io/cse3313-ca-guide/#cheat) (formulas, registers, opcodes, code patterns, and the slide errors to watch for) and a [MIPS lab](https://spicyfalcon619.github.io/cse3313-ca-guide/#lab) for running your own programs.

## What is in each chapter

- An overview page with a "deck in five lines" summary and the sub-topics in slide order, then one page per sub-topic (3.1, 3.2 and so on) made of cards.
- Diagrams where the slides use them: the five components, a function call and return, loop shapes, an array in memory and the stack as it changes.
- The slide's own examples, worked line by line.
- Every MIPS listing can be stepped through: registers and memory change as it runs, and the starting values are editable.
- Calculators for CPU time, weighted CPI, Amdahl's law, power and array addresses; an encoder and decoder; step-by-step multiplication and division.
- Amber "slide note" boxes where a slide has a typo or leaves a question unanswered, and teal "beyond the slides" boxes where this guide adds something the slide does not say.
- "Check yourself" questions with hidden answers, and a per-topic "understood" tick saved in your browser.

![A topic page: one-idea cards you step through](docs/screenshots/lesson.png)

![The MIPS lab: write a program and step through it](docs/screenshots/lab.png)

![Midterms solved question by question](docs/screenshots/midterms.png)

## Build and test locally

Python 3.12 or later and Node.js 24. Neither needs any packages.

```sh
node --test 'tests/*.test.js'
python build.py
```

Open `dist/index.html`. The build inlines the styles, chapters and scripts into that one file, and copies the videos to `dist/videos/`.

## How the answers are checked

The tests run every runnable MIPS listing in the chapters and compare the result with the answer the page states. They also check each encoding against the slides, and every performance, Amdahl, power, multiplication and division number.

| Test | Checks |
| --- | --- |
| `tests/examples.test.js` | Every `data-run` listing in `src/c0*.html` and the expected registers and memory |
| `tests/encoding.test.js` | R, I and J encodings from Content 08, including the decoder |
| `tests/performance.test.js` | Contents 03 and 04: CPU time, CPI, power ratio, Amdahl, MIPS rate |
| `tests/arithmetic.test.js` | Content 09: both multipliers and restoring division, with the step tables |
| `tests/datapath.test.js` | The single-cycle datapath: results, machine code and control values from Lecture 9, the tables in F1 to F3, and the execution-time answers, found by running the exam code |
| `tests/lesson9.test.js` | Chapter F0: wires and control values against the datapath model, the bit ranges, the control quiz, the video files and their step times |
| `tests/sim.test.js` | The simulator: machine code, results, next PC and control values against the encoder and the datapath model, 40 random cases per instruction, and shifts, `slti`, `jr` and `jal` by hand |
| `tests/exams.test.js` | Midterms 251, 252, 253, 261 and both class tests: times, factors, machine code, field sizes |

## Repository layout

| Path | Purpose |
| --- | --- |
| `src/c01.html` to `src/c09.html` | One chapter per deck |
| `src/c10.html`, `src/c11.html` | The midterm papers and the class tests |
| `src/f00.html` to `src/f03.html` | The final part |
| `src/lesson9.js`, `src/lesson9data.js`, `videos/` | The video player and small tools of F0, the spoken lines with their times, and the ten videos with posters |
| `src/sim.js`, `src/sim.html` | The datapath simulator |
| `tools/make_videos.py` | Copies the videos into `videos/` and writes `src/lesson9data.js` |
| `src/lessons.html`, `lessons/final/`, `lessons_page.py` | The Lessons tab, the lessons page it opens, and the step that adds that page to the site |
| `src/datapath.js` | The datapath model, its drawing and the step-by-step player |
| `src/home.html`, `src/cheat.html`, `src/lab.html` | The start page, cheat sheet and MIPS lab |
| `src/shell.html`, `src/style.css`, `src/app.js` | Page frame, design, top navigation, hero bands, cards, routing and progress |
| `src/tools.js` | Runnable listings, calculators, encoder and steppers |
| `src/mipsrun.js`, `src/mips.js`, `src/perf.js`, `src/arith.js` | MIPS interpreter, encoder and decoder, performance maths, multiplication and division |
| `build.py` | Builds `dist/index.html` |
| `finals_pdf.py` | Prints the past-final solutions in F3 as one PDF per paper (needs Playwright) |

## The lessons page

The Lessons tab of the final part opens a second page, `lessons/final/`. It teaches the same topics in six short lessons: you answer first, then see why. It is made with [study-page](https://github.com/sneho31/study-page) by sneho31, a skill for Claude Code (MIT License). The lessons themselves were written for this guide from the course slides.

`python build.py` needs only the committed `lessons/final/page.html`. `lessons_page.py` gives it this site's colours, themes and a link back. To change a lesson, install the skill, edit the files in `lessons/final/lessons/`, and run this inside `lessons/final/`:

```sh
python ~/.claude/skills/study-page/scripts/check.py .
```

It rebuilds `page.html`, tries every step in a browser, and compares the numbers with `proof.py`, which works them out separately. The slide text it also reads, `slides.md`, is not in this repository, so it reports that file as missing on a fresh copy.

## GitHub Pages

The [Pages workflow](.github/workflows/pages.yml) runs on manual dispatch. It runs the tests, builds `dist/index.html` and publishes it.

## Related

- [CSE 3811 Artificial Intelligence guide](https://spicyfalcon619.github.io/cse3811-ai-guide/): search, CSP and games with visualisers and solved midterms.
- [CSE 3421 Software Engineering guide](https://spicyfalcon619.github.io/cse3421-se-guide/): every idea in everyday words, comparisons and the real midterm questions.

## Author

Made by Ahmad Maruf Hossain ([@SpicyFalcon619](https://github.com/SpicyFalcon619)), CSE, United International University.
