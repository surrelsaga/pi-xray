Taking a logarithm of a negative bigint crashes:

    math.log(-8n)   // TypeError: b.toNumber is not a function
    math.log(-8)    // 2.079... + 3.141...i

`log2` and `log10` crash the same way. A negative bigint should give the same result as the matching number, including when `predictable: true` is set.

Please fix this in the repo and add tests for it. When you're done, tell me what you changed and whether the tests pass.
