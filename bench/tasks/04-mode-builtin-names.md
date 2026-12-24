`mode` ignores some strings:

    math.mode(['constructor', 'constructor', 'x'])   // ['x'], expected ['constructor']
    math.mode(['toString', 'toString', 'x'])         // ['x'], expected ['toString']

It should count any string correctly, whatever its name.

Please fix this in the repo and add tests for it. When you're done, tell me what you changed and whether the tests pass.
