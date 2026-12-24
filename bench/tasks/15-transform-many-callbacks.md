`node.transform(callback)` on an expression tree takes one callback. Let it take several, as separate arguments or as an array:

    node.transform(f, g)
    node.transform([f, g])

Both should do the same as `node.transform(f).transform(g)`. Passing something that isn't a function should throw a TypeError. Update the TypeScript types too.

Please implement this in the repo and add tests for it. When you're done, tell me what you changed and whether the tests pass.
