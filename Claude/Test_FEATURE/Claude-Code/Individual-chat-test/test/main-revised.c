// =============================================================================
// main-revised.c
//
// WHAT THIS PROGRAM DOES (in one sentence):
//   It asks you to type two whole numbers, adds them together, and prints the
//   result. It also checks your input carefully so that bad input is caught
//   instead of giving a wrong answer or crashing.
//
// HOW TO READ THIS FILE:
//   Read it from the top to the bottom. The file is arranged as a journey:
//     STAGE 1  - The "tools" we need (the #include lines).
//     STAGE 2  - Why the first version (main.c) was not safe enough.
//     STAGE 3  - Small helper functions, one job each.
//     STAGE 4  - The main() function, where the program actually starts.
// =============================================================================


// -----------------------------------------------------------------------------
// STAGE 1: THE TOOLS (libraries)
// -----------------------------------------------------------------------------
// C does not know every possible action by default. "#include" tells the
// compiler to bring in a "library": a file that contains ready-made tools.
// Think of it like borrowing tools from a toolbox before you start building.

#include <stdio.h>    // Input and output: printf (print), fgets (read a line), etc.
#include <stdlib.h>   // General tools: strtol (turn text into a number),
                      // and the names EXIT_SUCCESS / EXIT_FAILURE.
#include <limits.h>   // The biggest and smallest values an int can hold:
                      // INT_MAX and INT_MIN.
#include <errno.h>    // errno: a "warning flag" that some functions set when
                      // something goes wrong. ERANGE means "number out of range".
#include <string.h>   // Tools for text (strings): strlen counts characters.


// -----------------------------------------------------------------------------
// STAGE 2: WHY WE NEED THIS (the problems in the original main.c)
// -----------------------------------------------------------------------------
// Before reading the code, here is what was wrong with the first version.
// Each item explains one danger, in plain words.
//
// 1. Nobody checked whether scanf worked.
//    scanf is the function that reads numbers from the keyboard. If you type
//    "hello" instead of a number, scanf fails, but the program kept going and
//    printed a meaningless answer.
//
// 2. Numbers that are too big were not handled.
//    An int can only hold roughly -2 billion to +2 billion. Typing something
//    larger, like 99999999999999, breaks the rules of C. In C this is called
//    "undefined behaviour": the program may do literally anything.
//
// 3. The addition itself could overflow.
//    Two large positive numbers added together can be bigger than an int can
//    hold. This is like a car odometer rolling over from 999999 back to 000000.
//    It is also undefined behaviour in C.
//
// 4. Leftover typing was not cleared.
//    If you type "5 abc", the "abc" stays in the input. The next read might
//    accidentally use it.
//
// Good news: the format text we give to scanf/printf is fixed in the code, so
// a hacker cannot slip in their own format text. That is a different danger we
// do not need to worry about here.


// -----------------------------------------------------------------------------
// STAGE 3: HELPER FUNCTIONS (small tools, each with one job)
// -----------------------------------------------------------------------------
// A "function" is a named block of code you can call whenever you need it.
// Helpers are small functions that make main() easy to read.
// The word "static" just means "this function is only used inside this file".


// ---- Helper 1: read_line -----------------------------------------------------
// JOB: Read one full line of typing from the keyboard into a text box (buffer).
// It returns 1 if it worked, and 0 if it did not.
//
// The parts in this function:
//   char *line   -> the "text box" where the typed characters will be stored.
//   size_t size  -> how big that text box is, so we never write past its edge.
//
// Note: a "pointer" (the * symbol) means "the address where something lives".
// Here, line points to the first slot of our text box.
static int read_line(char *line, size_t size)
{
    // fgets reads one line (up to the newline you get when you press Enter).
    // It will never write more than 'size' characters, so the box is safe.
    // If it returns NULL, nothing could be read: the input ended or failed.
    if (fgets(line, (int)size, stdin) == NULL) {
        return 0;                                   // Failure: nothing read.
    }

    // strlen counts how many characters are in the text we just read.
    size_t len = strlen(line);

    // If the line is long, fgets stops before the Enter key. So if the last
    // character is NOT a newline ('\n'), the line was too long for our box.
    // The check "!feof(stdin)" makes sure we did not simply reach the end.
    if (len > 0 && line[len - 1] != '\n' && !feof(stdin)) {
        // Throw away the rest of the long line, one character at a time,
        // until we reach the Enter key ('\n') or the end of input (EOF).
        int c;
        while ((c = getchar()) != '\n' && c != EOF) {
            /* do nothing: we are only skipping characters */
        }
        return 0;                                   // Failure: line too long.
    }

    return 1;                                       // Success: line is good.
}


// ---- Helper 2: parse_int -----------------------------------------------------
// JOB: Look at text like "42 17" and pull out ONE whole number, safely.
// It returns 1 if it found a valid number, and 0 if not.
//
// "parse" simply means "read and understand the text".
//
// The two parameters:
//   const char **cursor -> a pointer to a pointer. Think of "cursor" as a
//                          bookmark that says "I am reading here right now".
//                          The function moves the bookmark forward.
//   int *out            -> where we will store the number we found.
static int parse_int(const char **cursor, int *out)
{
    char *end = NULL;          // Will be set to the spot just after the number.

    errno = 0;                 // Clear the warning flag before we start.

    // strtol turns text into a "long" (a bigger integer type).
    // Example: if *cursor points at "42 17", value becomes 42 and "end"
    // points at the space right after the 2.
    // The last argument, 10, means "we are using normal base-10 digits".
    long value = strtol(*cursor, &end, 10);

    // If "end" did not move, strtol found no digits at all.
    // Example: the text was "hello", so there was no number to read.
    if (end == *cursor) {
        return 0;              // Failure: no number here.
    }

    // strtol sets errno to ERANGE if the number is too huge for its own type.
    // We also check that the value fits in an int, because that is what we
    // actually want to use.
    if (errno == ERANGE || value < INT_MIN || value > INT_MAX) {
        return 0;              // Failure: the number is too big or too small.
    }

    *out = (int)value;         // Store the number. (int) changes its type to int.
    *cursor = end;             // Move the bookmark past the number we just read.
    return 1;                  // Success.
}


// ---- Helper 3: safe_add ------------------------------------------------------
// JOB: Add two ints, but ONLY if the answer will fit inside an int.
// It returns 1 if the addition was done, and 0 if it would overflow.
//
// The key idea: we check BEFORE adding. Once an overflow happens, it is too
// late, because the damage is already done.
//
// Two cases to understand:
//   - If b is positive, adding it could push a past INT_MAX (the top limit).
//     So we ask: is a already bigger than INT_MAX - b? If yes, it would overflow.
//   - If b is negative, adding it could push a below INT_MIN (the bottom limit).
//     So we ask: is a already smaller than INT_MIN - b? If yes, it would overflow.
static int safe_add(int a, int b, int *result)
{
    // The "||" symbol means OR, and "&&" means AND.
    // This whole condition is true only when the addition would overflow.
    if ((b > 0 && a > INT_MAX - b) || (b < 0 && a < INT_MIN - b)) {
        return 0;              // Failure: the sum would not fit.
    }

    *result = a + b;           // Safe to add. Store the answer where "result" points.
    return 1;                  // Success.
}


// -----------------------------------------------------------------------------
// STAGE 4: main() - WHERE THE PROGRAM STARTS
// -----------------------------------------------------------------------------
// Every C program begins running at main(). Here is the story of what happens,
// step by step:
//
//   Step A: Ask the user for input.
//   Step B: Read the whole line they typed.
//   Step C: Pull out the first number, then the second number.
//   Step D: Make sure nothing else (except spaces) is left on the line.
//   Step E: Add the two numbers safely.
//   Step F: Print the answer and finish.
//
// At any point, if something is wrong, we print an error message and stop
// with EXIT_FAILURE. If everything works, we finish with EXIT_SUCCESS.
//
// "int main(void)" means: this function returns an int (a status code for the
// operating system), and it takes no extra inputs ("void").

int main(void)
{
    // ---- Step 0: set up our variables (the boxes that hold values) ----------
    char line[64];             // Text box that holds the typed line (max 63 characters + end marker).
    int n1 = 0;                // First number. Starts at 0 until we fill it in.
    int n2 = 0;                // Second number.
    int sum = 0;               // The answer.

    // ---- Step A: ask the user --------------------------------------------
    printf("Enter two numbers: ");
    fflush(stdout);            // Force the prompt to appear on screen NOW,
                               // instead of waiting in a hidden memory buffer.

    // ---- Step B: read the line -------------------------------------------
    // We pass the text box and its size to read_line. If reading failed,
    // we show an error message to the error output (stderr) and stop.
    if (!read_line(line, sizeof line)) {
        fprintf(stderr, "Error: could not read input (or the line was too long).\n");
        return EXIT_FAILURE;
    }

    // ---- Step C: read the two numbers from the line ----------------------
    // "cursor" is our bookmark. It starts at the very beginning of the text.
    // The "const" word means we promise not to change the characters themselves.
    const char *cursor = line;

    // Read the first number. parse_int moves the bookmark past it.
    if (!parse_int(&cursor, &n1)) {
        fprintf(stderr, "Error: the first value is not a valid integer.\n");
        return EXIT_FAILURE;
    }

    // Read the second number, starting from where the bookmark is now.
    if (!parse_int(&cursor, &n2)) {
        fprintf(stderr, "Error: the second value is not a valid integer.\n");
        return EXIT_FAILURE;
    }

    // ---- Step D: check that nothing extra is left ------------------------
    // Skip over any spaces, tabs, or line endings after the second number.
    // The characters '\r' and '\n' are "invisible" line-end characters.
    while (*cursor == ' ' || *cursor == '\t' || *cursor == '\r' || *cursor == '\n') {
        cursor++;              // cursor++ means "move the bookmark one step forward".
    }

    // '\0' is the special "end of text" marker in C.
    // If we are not at the end yet, something unexpected was typed after the numbers.
    if (*cursor != '\0') {
        fprintf(stderr, "Error: unexpected extra input after the two numbers.\n");
        return EXIT_FAILURE;
    }

    // ---- Step E: add the numbers safely ----------------------------------
    // safe_add returns 0 if the answer would not fit in an int.
    if (!safe_add(n1, n2, &sum)) {
        fprintf(stderr, "Error: the sum is too large for an int.\n");
        return EXIT_FAILURE;
    }

    // ---- Step F: show the answer and finish ------------------------------
    printf("Summation: %d\n", sum); // %d is a placeholder that gets replaced by sum.
    return EXIT_SUCCESS;            // Tell the operating system: "everything went well".
}


// =============================================================================
// BONUS: HOW TO COMPILE AND RUN (for beginners)
// =============================================================================
// 1. Compile (turn the text into a program the computer can run):
//        gcc -Wall -Wextra -o main-revised main-revised.c
// 2. Run it:
//        ./main-revised
// 3. Try typing:
//        5 7        -> Summation: 12
//        hello      -> an error message (not a number)
//        2147483647 1 -> an error message (the sum is too large)
// =============================================================================
