Add a function `powmod(b, e, m)` that computes `b^e mod m` without computing the full power:

    math.powmod(10, 58, 531)   // 1
    math.powmod(3, -1, 7)      // 5

- It takes three integers, all of type number, BigNumber or bigint, and returns the same type. The result is exact.
- For a positive `m` the result is between 0 and m - 1, also when `b` is negative.
- A negative exponent uses the modular inverse, and throws an error if there is none.
- Non-integers and a zero modulus throw an error.
- It also works in the expression parser and has embedded docs, so `help(powmod)` works.

Please implement this in the repo and add tests for it. When you're done, tell me what you changed and whether the tests pass.
