import {assert} from 'chai'
import {Atom} from './atom.js'
import {FunctionSpy} from '../test/spy.js'

suite('Atom', () => {
  suite('initialization', () => {
    test('initialize state', async () => {
      const atom1 = new Atom()
      const state1 = atom1.init()
      assert.deepEqual(state1, undefined)
      assert.deepEqual(atom1.get(), undefined)

      const atom2 = new Atom()
      const state2 = atom2.init('initial value')
      assert.deepEqual(state2, 'initial value')
      assert.deepEqual(atom2.get(), 'initial value')

      const atom3 = new Atom()
      const state3 = atom3.init({prop: 'initial value'})
      assert.deepEqual(state3, {prop: 'initial value'})
      assert.deepEqual(atom3.get(), {prop: 'initial value'})
    })

    test('forbids reinitializing state', () => {
      const atom1 = new Atom()
      atom1.init('initial value')
      assert.throws(() => atom1.init(), Error, 'Atom.init: atom value is already initialized')

      const atom2 = new Atom('initial value')
      assert.throws(() => atom2.init(), Error, 'Atom.init: atom value is already initialized')
    })
  })

  suite('getting state', () => {
    test('get state', async () => {
      const atom = new Atom()
      atom.init('initial value')

      assert.deepEqual(atom.get(), 'initial value')

      atom.update(() => 'updated value')

      assert.deepEqual(atom.get(), 'updated value')
    })

    test('get value from state using a selector function', async () => {
      const atom = new Atom('value')
      const getLength = (value) => value.length
      const getFirstChar = (value) => value[0]

      assert.deepEqual(atom.get(), 'value')
      assert.deepEqual(atom.get(getLength), 5)
      assert.deepEqual(atom.get(getFirstChar), 'v')
    })

    test('get value from state using a selector function when history is enabled', async () => {
      const atom = new Atom('value', {withHistory: true})
      const getLength = (value) => value.length
      const getFirstChar = (value) => value[0]

      assert.deepEqual(atom.get(), 'value')
      assert.deepEqual(atom.get(getLength), 5)
      assert.deepEqual(atom.get(getFirstChar), 'v')
    })

    test('pass additional arguments to a selector function', async () => {
      const atom = new Atom({items: ['a', 'b', 'c']})
      const getItem = (value, index) => value.items[index]
      const getSlice = (value, start, end) => value.items.slice(start, end)

      assert.deepEqual(atom.get(getItem, 1), 'b')
      assert.deepEqual(atom.get(getSlice, 0, 2), ['a', 'b'])
      assert.deepEqual(atom.get(getSlice, 1), ['b', 'c'])
    })

    test('pass additional arguments to a selector function when history is enabled', async () => {
      const atom = new Atom({items: ['a', 'b', 'c']}, {withHistory: true})
      const getItem = (value, index) => value.items[index]
      atom.update(() => ({items: ['x', 'y', 'z']}))

      assert.deepEqual(atom.get(getItem, 2), 'z')
      atom.undo()
      assert.deepEqual(atom.get(getItem, 2), 'c')
    })

    test('get state by index', async () => {
      const atom = new Atom('initial value', {withHistory: true})
      atom.update(() => 'value 1')
      atom.update(() => 'value 2')

      assert.deepEqual(atom.at(0), 'initial value')
      assert.deepEqual(atom.at(1), 'value 1')
      assert.deepEqual(atom.at(2), 'value 2')
    })

    test('throw error on getting state by index without history', async () => {
      const atom = new Atom('initial value')

      assert.throws(() => atom.at(0), Error, 'Atom.at: history is not enabled')
    })
  })

  suite('updating state', () => {
    test('update state', async () => {
      const atom = new Atom()

      const state1 = atom.update(() => 1)
      assert.deepEqual(state1, 1)
      assert.deepEqual(atom.get(), 1)

      const state2 = atom.update((value) => value + 1)
      assert.deepEqual(state2, 2)
      assert.deepEqual(atom.get(), 2)
    })

    test('update state with updater and updates', () => {
      const atom = new Atom({prop: 'value', anotherProp: 'another value'})
      const merge = (model, updates) => ({...model, ...updates})

      const state = atom.update(merge, {anotherProp: 'updated another value'})

      assert.deepEqual(state, {prop: 'value', anotherProp: 'updated another value'})
      assert.deepEqual(atom.get(), {prop: 'value', anotherProp: 'updated another value'})
    })

    test('update state with updater and multiple updates', () => {
      const atom = new Atom({prop: 'value', anotherProp: 'another value'})
      const assign = (model, prop, value) => ({...model, [prop]: value})

      const state = atom.update(assign, 'prop', 'updated value')

      assert.deepEqual(state, {prop: 'updated value', anotherProp: 'another value'})
      assert.deepEqual(atom.get(), {prop: 'updated value', anotherProp: 'another value'})
    })

    test('forbids state mutation (by reference)', () => {
      const atom = new Atom({prop: 'initial value'}, {withHistory: true})

      assert.throws(() => atom.update((model) => (model.prop = 'value')), TypeError)
    })
  })

  suite('resetting state', () => {
    test('reset state to initial value', async () => {
      const atom1 = new Atom()
      atom1.init('initial value')
      atom1.update(() => 'updated value')
      const state1 = atom1.reset()
      assert.deepEqual(state1, 'initial value')
      assert.deepEqual(atom1.get(), 'initial value')

      const atom2 = new Atom()
      atom2.init(1)
      atom2.update(() => 2)
      const state2 = atom2.reset()
      assert.deepEqual(state2, 1)
      assert.deepEqual(atom2.get(), 1)
    })
  })

  suite('subscription', () => {
    test('value update subscription', () => {
      const atom = new Atom('initial value', {withHistory: true})
      const subscriber1 = new FunctionSpy()
      const subscriber2 = new FunctionSpy()

      atom.subscribe(subscriber1)
      const unsubscribe2 = atom.subscribe(subscriber2)

      atom.update(() => 'updated value')
      assert.deepEqual(subscriber1.lastCall, ['updated value', 'initial value'])
      assert.deepEqual(subscriber2.lastCall, ['updated value', 'initial value'])

      atom.update(() => 'another updated value')
      assert.deepEqual(subscriber1.lastCall, ['another updated value', 'updated value'])
      assert.deepEqual(subscriber2.lastCall, ['another updated value', 'updated value'])

      atom.unsubscribe(subscriber1)
      unsubscribe2()

      atom.update(() => 'irrelevant value')
      assert.equal(subscriber1.callCount, 2)
      assert.equal(subscriber2.callCount, 2)
    })

    test('undo/redo subscription', () => {
      const atom = new Atom('initial value', {withHistory: true})
      const subscriber = new FunctionSpy()
      atom.update(() => 'updated value')

      atom.subscribe(subscriber)

      atom.undo()
      assert.deepEqual(subscriber.lastCall, ['initial value', 'updated value'])

      atom.redo()
      assert.deepEqual(subscriber.lastCall, ['updated value', 'initial value'])
    })
  })

  suite('history', () => {
    test('update state with history', async () => {
      const atom = new Atom('initial value', {withHistory: true})

      const state1 = atom.update(() => 'value')
      const state2 = atom.update(() => 'updated value')

      assert.deepEqual(atom.at(0), 'initial value')

      assert.deepEqual(atom.at(1), 'value')
      assert.deepEqual(state1, 'value')

      assert.deepEqual(atom.at(2), 'updated value')
      assert.deepEqual(state2, 'updated value')
      assert.deepEqual(atom.at(), 'updated value')

      assert.throw(() => atom.at(4), Error, 'Atom.get: history entry at index 4 does not exist')
      assert.throw(() => atom.at(5), Error, 'Atom.get: history entry at index 5 does not exist')
    })

    test('clear history on atom reset', async () => {
      const atom = new Atom(undefined, {withHistory: true})
      atom.init('initial value')
      atom.update(() => 'value')

      atom.reset()

      assert.throw(() => atom.at(1), Error, 'Atom.get: history entry at index 1 does not exist')
    })

    test('undo state update', async () => {
      const atom = new Atom('initial value', { withHistory: true })
      atom.update(() => 'value 1')
      atom.update(() => 'value 2')

      const prevState1 = atom.undo()
      assert.deepEqual(prevState1, 'value 1')
      assert.deepEqual(atom.get(), 'value 1')

      const prevState2 = atom.undo()
      assert.deepEqual(prevState2, 'initial value')
      assert.deepEqual(atom.get(), 'initial value')
    })

    test('preserve history after undo', async () => {
      const atom = new Atom('initial value', { withHistory: true })
      atom.update(() => 'value 1')
      atom.update(() => 'value 2')

      atom.undo()
      atom.undo()

      assert.deepEqual(atom.at(1), 'value 1')
      assert.deepEqual(atom.at(2), 'value 2')
    })

    test('update resets further history', () => {
      const atom = new Atom('initial value', { withHistory: true })
      atom.update(() => 'value 1')
      atom.undo()
      atom.update(() => 'history truncating value')

      assert.deepEqual(atom.get(), 'history truncating value')

      atom.undo()

      assert.deepEqual(atom.at(1), 'history truncating value')
      assert.throws(() => atom.at(2), Error, 'Atom.get: history entry at index 2 does not exist')
    })

    test('throw error on undo without history', async () => {
      const atom = new Atom('initial value')

      assert.throws(() => atom.undo(), Error, 'Atom.undo: history is not enabled')
    })

    test('throw error, when there is no more changes to undo', async () => {
      const atom = new Atom('initial value', { withHistory: true })

      assert.throws(() => atom.undo(), Error, 'Atom.undo: no more changes to undo')

      atom.update(() => 'value 1')
      atom.undo()

      assert.throws(() => atom.undo(), Error, 'Atom.undo: no more changes to undo')
    })

    test('redo state update', async () => {
      const atom = new Atom('initial value', { withHistory: true })
      atom.update(() => 'value 1')
      atom.update(() => 'value 2')
      atom.undo()
      atom.undo()

      const redoneState1 = atom.redo()
      assert.deepEqual(redoneState1, 'value 1')
      assert.deepEqual(atom.get(), 'value 1')

      const redoneState2 = atom.redo()
      assert.deepEqual(redoneState2, 'value 2')
      assert.deepEqual(atom.get(), 'value 2')
    })

    test('throw error on redo without history', async () => {
      const atom = new Atom('initial value')

      assert.throws(() => atom.redo(), Error, 'Atom.redo: history is not enabled')
    })

    test('throw error, when there is no more changes to redo', async () => {
      const atom = new Atom('initial value', { withHistory: true })

      assert.throws(() => atom.redo(), Error, 'Atom.redo: no more changes to redo')

      atom.update(() => 'value 1')
      atom.undo()
      atom.redo()

      assert.throws(() => atom.redo(), Error, 'Atom.redo: no more changes to redo')
    })

    test('resets redo history on new update after undo', async () => {
      const atom = new Atom('initial value', { withHistory: true })
      atom.update(() => 'value 1')
      atom.undo()

      atom.update(() => 'history truncating value')

      assert.throws(() => atom.redo(), Error, 'Atom.redo: no more changes to redo')
    })
  })

  suite('view', () => {
    test('get derived value', () => {
      const atom = new Atom({items: ['a', 'b']})
      const view = atom.view((value) => value.items)

      assert.deepEqual(view.get(), ['a', 'b'])

      atom.update(() => ({items: ['c']}))

      assert.deepEqual(view.get(), ['c'])
    })

    test('get state itself without a map', () => {
      const state = {prop: 'value'}
      const atom = new Atom(state)

      assert.equal(atom.view().get(), atom.get())
    })

    test('get derived value at the history cursor', () => {
      const atom = new Atom(1, {withHistory: true})
      const view = atom.view((value) => value * 10)
      atom.update(() => 2)
      atom.update(() => 3)

      atom.undo()
      assert.equal(view.get(), 20)

      atom.undo()
      assert.equal(view.get(), 10)

      atom.redo()
      assert.equal(view.get(), 20)
    })

    test('get value from derived value using a selector function with arguments', () => {
      const atom = new Atom({items: ['a', 'b', 'c']})
      const view = atom.view((value) => value.items)

      assert.equal(view.get((items) => items.length), 3)
      assert.equal(view.get((items, index) => items[index], 1), 'b')
      assert.deepEqual(view.get((items, start, end) => items.slice(start, end), 0, 2), ['a', 'b'])
    })

    test('return the same derived object until the state changes', () => {
      const atom = new Atom({items: ['a']})
      const map = new FunctionSpy((value) => ({count: value.items.length}))
      const view = atom.view(map)

      const derived = view.get()
      assert.equal(view.get(), derived)
      assert.equal(view.get(), derived)
      assert.equal(map.callCount, 1)

      atom.update((value) => ({items: [...value.items, 'b']}))
      const nextDerived = view.get()

      assert.notEqual(nextDerived, derived)
      assert.deepEqual(nextDerived, {count: 2})
      assert.equal(view.get(), nextDerived)
      assert.equal(map.callCount, 2)
    })

    test('recompute derived value after a change without notification', () => {
      const atom = new Atom({items: ['a']})
      const subscriber = new FunctionSpy()
      const view = atom.view((value) => ({count: value.items.length}))
      view.subscribe(subscriber)
      atom.update(() => ({items: ['a', 'b']}))
      assert.deepEqual(view.get(), {count: 2})

      atom.reset()

      assert.equal(subscriber.callCount, 1)
      assert.deepEqual(view.get(), {count: 1})
    })

    test('recompute derived value after initialization', () => {
      const atom = new Atom()
      const view = atom.view((value) => ({value}))
      assert.deepEqual(view.get(), {value: undefined})

      atom.init('initial value')

      assert.deepEqual(view.get(), {value: 'initial value'})
    })

    test('notify subscribers with derived and previous derived values', () => {
      const atom = new Atom({items: ['a']})
      const view = atom.view((value) => ({count: value.items.length}))
      const subscriber = new FunctionSpy()
      view.subscribe(subscriber)
      const initialDerived = view.get()

      atom.update(() => ({items: ['a', 'b']}))

      const [derived, previousDerived] = subscriber.theOnlyCall
      assert.deepEqual(derived, {count: 2})
      assert.equal(previousDerived, initialDerived)
      assert.equal(view.get(), derived)
    })

    test('derived value is the one get returns at notification time', () => {
      const atom = new Atom({items: ['a']})
      const view = atom.view((value) => ({count: value.items.length}))
      const gotValues = []
      view.subscribe((derived) => gotValues.push([derived, view.get()]))

      atom.update(() => ({items: ['a', 'b']}))

      const [[derived, got]] = gotValues
      assert.equal(got, derived)
    })

    test('notify subscribers on every notification, even when derived values are equal', () => {
      const atom = new Atom({prop: 'value', other: 1})
      const view = atom.view((value) => value.prop)
      const subscriber = new FunctionSpy()
      view.subscribe(subscriber)

      atom.update((value) => ({...value, other: 2}))

      assert.deepEqual(subscriber.theOnlyCall, ['value', 'value'])
    })

    test('notify subscribers on undo and redo', () => {
      const atom = new Atom('initial value', {withHistory: true})
      const view = atom.view((value) => value.toUpperCase())
      const subscriber = new FunctionSpy()
      atom.update(() => 'updated value')
      view.subscribe(subscriber)

      atom.undo()
      assert.deepEqual(subscriber.lastCall, ['INITIAL VALUE', 'UPDATED VALUE'])
      assert.equal(view.get(), 'INITIAL VALUE')

      atom.redo()
      assert.deepEqual(subscriber.lastCall, ['UPDATED VALUE', 'INITIAL VALUE'])
      assert.equal(view.get(), 'UPDATED VALUE')
      assert.equal(subscriber.callCount, 2)
    })

    test('previous derived value is derived from the previous state after a change without notification', () => {
      const atom = new Atom('initial value')
      const view = atom.view((value) => value.toUpperCase())
      const subscriber = new FunctionSpy()
      view.subscribe(subscriber)
      atom.update(() => 'updated value')
      view.get()
      atom.reset()

      atom.update(() => 'another value')

      assert.deepEqual(subscriber.lastCall, ['ANOTHER VALUE', 'INITIAL VALUE'])
    })

    test('subscribe the same subscriber only once', () => {
      const atom = new Atom(1)
      const view = atom.view()
      const subscriber = new FunctionSpy()
      view.subscribe(subscriber)
      view.subscribe(subscriber)

      atom.update(() => 2)

      assert.equal(subscriber.callCount, 1)
    })

    test('unsubscribe in both ways, keeping other subscribers', () => {
      const atom = new Atom(1)
      const view = atom.view()
      const subscriber1 = new FunctionSpy()
      const subscriber2 = new FunctionSpy()
      const subscriber3 = new FunctionSpy()
      view.subscribe(subscriber1)
      const unsubscribe2 = view.subscribe(subscriber2)
      view.subscribe(subscriber3)

      view.unsubscribe(subscriber1)
      unsubscribe2()
      atom.update(() => 2)

      assert.equal(subscriber1.callCount, 0)
      assert.equal(subscriber2.callCount, 0)
      assert.deepEqual(subscriber3.theOnlyCall, [2, 1])
    })

    test('unsubscribing from one view keeps other views of the same atom notifying', () => {
      const atom = new Atom(1)
      const view1 = atom.view()
      const view2 = atom.view((value) => value * 10)
      const subscriber = new FunctionSpy()
      const atomSubscriber = new FunctionSpy()
      view1.subscribe(subscriber)
      view2.subscribe(subscriber)
      atom.subscribe(atomSubscriber)

      view1.unsubscribe(subscriber)
      atom.update(() => 2)

      assert.deepEqual(subscriber.theOnlyCall, [20, 10])
      assert.deepEqual(atomSubscriber.theOnlyCall, [2, 1])
    })

    test('unsubscribing an unknown subscriber does nothing', () => {
      const atom = new Atom(1)
      const view = atom.view()
      const subscriber = new FunctionSpy()
      view.subscribe(subscriber)

      assert.doesNotThrow(() => view.unsubscribe(() => {}))
      assert.doesNotThrow(() => view.unsubscribe(subscriber))
      assert.doesNotThrow(() => view.unsubscribe(subscriber))

      const anotherView = atom.view()
      assert.doesNotThrow(() => anotherView.unsubscribe(subscriber))
    })

    test('expose only get, subscribe and unsubscribe', () => {
      const view = new Atom(1, {withHistory: true}).view()

      assert.sameMembers(Object.keys(view), ['get', 'subscribe', 'unsubscribe'])
      for (const method of ['update', 'init', 'reset', 'undo', 'redo', 'at', 'view'])
        assert.notProperty(view, method)
    })

    test('keep no subscription to the atom without view subscribers', () => {
      const atom = new Atom(1)
      const atomSubscribers = new Set()
      const {subscribe, unsubscribe} = atom
      atom.subscribe = (subscriber) => {
        atomSubscribers.add(subscriber)
        return subscribe(subscriber)
      }
      atom.unsubscribe = (subscriber) => {
        atomSubscribers.delete(subscriber)
        return unsubscribe(subscriber)
      }
      const map = new FunctionSpy((value) => value)
      const view = atom.view(map)
      const subscriber1 = new FunctionSpy()
      const subscriber2 = new FunctionSpy()

      const unsubscribe1 = view.subscribe(subscriber1)
      view.subscribe(subscriber2)
      assert.equal(atomSubscribers.size, 1)

      unsubscribe1()
      assert.equal(atomSubscribers.size, 1)
      view.unsubscribe(subscriber2)
      assert.equal(atomSubscribers.size, 0)

      const mapCallCount = map.callCount
      atom.update(() => 2)
      assert.equal(map.callCount, mapCallCount)
      assert.equal(subscriber1.callCount, 0)
      assert.equal(subscriber2.callCount, 0)

      view.subscribe(subscriber1)
      atom.update(() => 3)
      assert.deepEqual(subscriber1.theOnlyCall, [3, 2])
    })

    test('propagate map errors', () => {
      const atom = new Atom(1)
      const view = atom.view((value) => {
        if (value > 1) throw new Error('map failed')
        return value
      })
      view.subscribe(() => {})

      assert.throws(() => atom.update(() => 2), Error, 'map failed')
      assert.throws(() => view.get(), Error, 'map failed')
    })

    test('propagate selector errors', () => {
      const view = new Atom(1).view()

      assert.throws(() => view.get(() => {throw new Error('selector failed')}), Error, 'selector failed')
    })
  })

  suite('static interface', () => {
    test('static interface usage', async () => {
      const atom = Atom.of(undefined, {withHistory: true})

      const initResult = Atom.init(atom, {prop: 'initial value'})
      assert.throw(() => Atom.init([]), 'Atom.init can init only atoms. Got \'Array\' instead')
      assert.deepEqual(initResult, {prop: 'initial value'})
      assert.deepEqual(atom.get(), {prop: 'initial value'})

      const updateResult = Atom.update(atom, () => ({prop: 'value'}))
      assert.throw(() => Atom.update(1), 'Atom.update can update only atoms. Got \'Number\' instead')
      assert.deepEqual(updateResult, {prop: 'value'})
      assert.deepEqual(atom.get(), {prop: 'value'})

      const undoResult = Atom.undo(atom)
      assert.throw(() => Atom.undo(1), 'Atom.undo can undo only atoms. Got \'Number\' instead')
      assert.deepEqual(undoResult, {prop: 'initial value'})
      assert.deepEqual(atom.get(), {prop: 'initial value'})

      const redoResult = Atom.redo(atom)
      assert.throw(() => Atom.redo(1), 'Atom.redo can redo only atoms. Got \'Number\' instead')
      assert.deepEqual(redoResult, {prop: 'value'})
      assert.deepEqual(atom.get(), {prop: 'value'})

      assert.throw(() => Atom.get(''), 'Atom.get can get value only from atoms. Got \'String\' instead')
      assert.deepEqual(Atom.get(atom), {prop: 'value'})
      assert.deepEqual(Atom.get(atom, (value) => value.prop), 'value')
      assert.deepEqual(Atom.get(atom, (value, suffix) => value.prop + suffix, '!'), 'value!')
      assert.throw(() => Atom.at('', 0), 'Atom.at can get value by index only from atoms. Got \'String\' instead')
      assert.deepEqual(Atom.at(atom, 0), {prop: 'initial value'})

      const subscriber1 = new FunctionSpy()
      const subscriber2 = new FunctionSpy()
      const unsubscribe1 = Atom.subscribe(atom, subscriber1)
      Atom.subscribe(atom, subscriber2)
      atom.update(() => ({prop: 'another value'}))
      unsubscribe1()
      Atom.unsubscribe(atom, subscriber2)
      atom.update(() => ({irrelevant: 'irrelevant'}))
      assert.throw(() => Atom.subscribe({}), 'subscribe can subscribe only to atoms. Got \'Object\' instead')
      assert.throw(() => Atom.unsubscribe({}), 'Atom.unsubscribe can unsubscribe only from atoms. Got \'Object\' instead')
      assert.deepEqual(subscriber1.lastCall, [{prop: 'another value'}, {prop: 'value'}])
      assert.deepEqual(subscriber2.lastCall, [{prop: 'another value'}, {prop: 'value'}])

      const view = Atom.view(atom, (value) => value.irrelevant)
      assert.throw(() => Atom.view({}), 'Atom.view can view only atoms. Got \'Object\' instead')
      assert.deepEqual(view.get(), 'irrelevant')
    })
  })

  // TODO: usage example for entity
})