// main-revised.c
// Secure version of main.c: reads two integers and prints their sum.

#include <stdio.h>
#include <stdlib.h>   // strtol, EXIT_SUCCESS, EXIT_FAILURE
#include <limits.h>   // INT_MAX, INT_MIN
#include <errno.h>    // errno, ERANGE
#include <string.h>   // strlen

// ---------------------------------------------------------------------------
// Security problems found in the original main.c
// ---------------------------------------------------------------------------
// 1. scanf("%d %d") return value was never checked. If the user types letters
//    or nothing, scanf fails silently and the program prints a wrong result.
// 2. scanf("%d") with a value too big for an int is undefined behaviour in C.
//    Input such as 99999999999999 can therefore do anything.
// 3. n1 + n2 can overflow an int. Signed overflow is undefined behaviour, so
//    the compiler may optimize the result in unpredictable ways.
// 4. Input is not reset after a bad entry, so leftover characters remain in
//    the input buffer and can confuse later reads.
// The original format strings are constant, so there is no format-string
// vulnerability, and %d into int variables cannot overflow a buffer.

// Reads one line from stdin into 'line'. Returns 1 on success, 0 on failure.
// Lines longer than the buffer are rejected, and the rest of the line is
// discarded so it cannot be misread later.
static int read_line(char *line, size_t size)
{
    if (fgets(line, (int)size, stdin) == NULL) {   // fgets never writes past 'size'.
        return 0;                                   // End of input or read error.
    }

    size_t len = strlen(line);
    if (len > 0 && line[len - 1] != '\n' && !feof(stdin)) {
        int c;
        while ((c = getchar()) != '\n' && c != EOF) {
            /* discard the rest of the over-long line */
        }
        return 0;
    }
    return 1;
}

// Parses one integer starting at *cursor, skipping leading spaces.
// Rejects non-numbers and values outside the range of an int.
// On success, stores the value, advances *cursor past it, and returns 1.
static int parse_int(const char **cursor, int *out)
{
    char *end = NULL;
    errno = 0;                                      // strtol sets errno on overflow.
    long value = strtol(*cursor, &end, 10);

    if (end == *cursor) {
        return 0;                                   // No digits were found.
    }
    if (errno == ERANGE || value < INT_MIN || value > INT_MAX) {
        return 0;                                   // Too big or too small for an int.
    }

    *out = (int)value;
    *cursor = end;
    return 1;
}

// Adds two ints only if the result fits in an int. Returns 1 on success.
static int safe_add(int a, int b, int *result)
{
    // Check before adding, because the addition itself would overflow.
    if ((b > 0 && a > INT_MAX - b) || (b < 0 && a < INT_MIN - b)) {
        return 0;
    }
    *result = a + b;
    return 1;
}

int main(void)
{
    char line[64];                                  // Fixed-size input buffer.
    int n1 = 0;
    int n2 = 0;
    int sum = 0;

    printf("Enter two numbers: ");
    fflush(stdout);                                 // Show the prompt before waiting.

    if (!read_line(line, sizeof line)) {
        fprintf(stderr, "Error: could not read input (or the line was too long).\n");
        return EXIT_FAILURE;
    }

    const char *cursor = line;
    if (!parse_int(&cursor, &n1)) {
        fprintf(stderr, "Error: the first value is not a valid integer.\n");
        return EXIT_FAILURE;
    }
    if (!parse_int(&cursor, &n2)) {
        fprintf(stderr, "Error: the second value is not a valid integer.\n");
        return EXIT_FAILURE;
    }

    // Reject anything left on the line other than whitespace.
    while (*cursor == ' ' || *cursor == '\t' || *cursor == '\r' || *cursor == '\n') {
        cursor++;
    }
    if (*cursor != '\0') {
        fprintf(stderr, "Error: unexpected extra input after the two numbers.\n");
        return EXIT_FAILURE;
    }

    if (!safe_add(n1, n2, &sum)) {
        fprintf(stderr, "Error: the sum is too large for an int.\n");
        return EXIT_FAILURE;
    }

    printf("Summation: %d\n", sum);
    return EXIT_SUCCESS;
}
