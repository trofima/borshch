# Borshch Utilities
Several utilities used in borshch components

>[!CAUTION]
>package have no typings, so may have troubles with integration to TS projects. Didn't check yet.

>[!CAUTION]
>cjs version is bundled, but has not been tested yet. you are welcome to give feedback or even create PR with a fix. But better stop using cjs. Forever.

## Installation
```
npm i @borshch/utilities
```

### Atom
State holder. Applies supplied function to current value and uses its result as new value (idea borrowed from Clojure Atom)<br>
Usage [examples](https://github.com/trofima/borshch/blob/main/packages/utilities/src/atom.test.js)

### Deferred
Creates deferred promise that you can manually control resolution and rejection<br>
Usage [examples](https://github.com/trofima/borshch/blob/main/packages/utilities/src/deferred.test.js) 

### Spy
Spy wrapper for the function allowing to analyze function calls and stub return values.<br>
It is extendable, meaning you can customize your spies and reuse them across tests.<br>
Usage [examples](https://github.com/trofima/borshch/blob/main/packages/utilities/src/test/spy.test.js)

#### `spy.for(...args).returns(value)`
Stubs the return value for calls that **start with** `args`. Extra trailing arguments in the call are ignored, so the stubbed value is still returned when an optional argument (e.g. an `AbortSignal`) is added.
- The value stubbed for the longest matching arguments wins: with `for('a').returns(1)` and `for('a', 'b').returns(2)`, the call `('a', 'b')` returns `2` and `('a', 'c')` returns `1`.
- A value stubbed for more arguments than the call has is not returned: `for('a', 'b')` does not match `('a')`.
- `for()` without arguments matches only a call without arguments.
- Arguments of any type are compared by deep equality (the same comparison chai's `deepEqual` uses): `for('orders', {offset: 0})` matches `('orders', {offset: 0}, signal)`. Functions are compared by identity.
- Stubbing the same arguments again replaces the stubbed value. `forArg(index, value)` compares `value` the same way.

Precedence: `for` match, then `forArg` match, then `returns` value, then the fake function's result. `calls`, `lastCall`, `theOnlyCall` and `argumentsAt` always record every argument of the call.

### mixin
Mixes Base class with mixins returning new extendable class. Allows kind of multiple inheritance.<br>
Usage [examples](https://github.com/trofima/borshch/blob/main/packages/utilities/src/mixin.test.js)
