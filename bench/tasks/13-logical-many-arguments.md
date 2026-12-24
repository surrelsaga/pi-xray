`and`, `or` and `xor` only take two arguments, while `add` and `multiply` take any number. Let all three accept two or more:

    math.and(1, 1, 0)   // false
    math.or(0, 0, 1)    // true
    math.xor(1, 1, 1)   // true: apply it left to right

Matrices should still work element by element. In the expression parser, `and` and `or` should keep skipping arguments they don't need: `or(true, true, (a = 1))` must not assign `a`.

Please implement this in the repo and add tests for it. When you're done, tell me what you changed and whether the tests pass.
