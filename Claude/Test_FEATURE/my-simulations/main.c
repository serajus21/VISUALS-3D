/*
 * main.c - simulation template
 *
 * Purpose: a minimal starting point for a simulation program.
 * Structure: include the project header, set up the initial state,
 * run the simulation loop, then report the result.
 */

#include <stdio.h>
#include "main.h"

/* Number of simulation steps to run. */
#define STEPS 100

/* Advance the simulated system by one time step. */
static void step(void)
{
    /* TODO: update the simulated state here. */
}

/* Print the state at the current step. */
static void report(int i)
{
    printf("step %d\n", i);
}

int main(void)
{
    /* TODO: initialise the simulated state here. */

    for (int i = 0; i < STEPS; i++) {
        step();
        report(i);
    }

    return 0;
}
