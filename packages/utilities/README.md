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
Usage [examples](https://github.com/trofima/borshch/blob/main/packages/utilities/src/state/atom.test.js)

#### `atom.view(map?)`
Read-only view of the atom's state, or of a value derived from it. Hand it out where readers must not write.
```js
const atom = Atom.of({items: ['a', 'b']})
const count = atom.view((state) => state.items.length) // or Atom.view(atom, map)

count.get()                             // 2
count.get((n, extra) => n + extra, 1)   // 3: selector and arguments, like atom.get
const unsubscribe = count.subscribe((derived, previousDerived) => {})
count.unsubscribe(subscriber)           // or unsubscribe()
```
- Without `map`, the view's value is the atom's state itself. In history mode it is the value at the current cursor, as `atom.get()` returns.
- A view exposes only `get`, `subscribe` and `unsubscribe`.
- The derived value is cached by the identity (`===`) of the atom's state: `get()` returns the same object until the state changes, so the view works with React's `useSyncExternalStore`. `reset` and `init` change the state without notifying, and `get()` picks that up too.
- Subscribers are called with `(derived, previousDerived)` whenever the atom notifies (`update`, `undo`, `redo`), even if the derived value is equal. `derived` is the object `get()` returns right after.
- The same function subscribes once. Unsubscribing an unknown function does nothing.
- A view subscribes to the atom only while it has subscribers of its own, so a view without subscribers holds nothing in the atom.
- Errors thrown by `map` or a selector propagate to the caller.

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
