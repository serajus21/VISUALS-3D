// main.c

#include<stdio.h>
int main(void) 
{
    int n1 = 0;
    int n2 = 0;

    printf("Enter two numbers: ");
    scanf("%d %d", &n1, &n2);

    int sum = n1+n2;
    printf("Summation: %d\n", sum);
    
    return 0;
}