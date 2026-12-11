import {assert} from 'chai'
import {AsyncFunctionSpy, FunctionSpy} from './spy.js'

suite('Function Spy', () => {
  for (const Spy of [FunctionSpy, AsyncFunctionSpy]) suite(Spy.name, () => {
    suite('recording calls', () => {
      test('count calls', async () => {
        const fn = new Spy()
        assert.equal(fn.callCount, 0)

        await fn()
        assert.equal(fn.callCount, 1)

        await fn()
        assert.equal(fn.callCount, 2)
      })

      test('determine if has been called', async () => {
        const fn = new Spy()
        assert.equal(fn.called, false)

        await fn()
        assert.equal(fn.called, true)
      })

      test('collect call arguments', async () => {
        const fn = new Spy()
        assert.deepEqual(fn.calls, [])

        await fn('call1Arg1')
        assert.deepEqual(fn.calls, [['call1Arg1']])

        await fn('call2Arg1', 'call1Arg2')
        assert.deepEqual(fn.calls, [['call1Arg1'], ['call2Arg1', 'call1Arg2']])
      })

      test('check that has been called only once and return the call args', async () => {
        const fn = new Spy()

        assert.throws(() => fn.theOnlyCall, Error, 'Spied function has never been called')

        await fn('arg1', 'arg2')
        assert.deepEqual(fn.theOnlyCall, ['arg1', 'arg2'])

        await fn()
        assert.throws(() => fn.theOnlyCall, Error, 'Spied function should have been called once. Called 2 times instead')
      })

      test('get last call arguments', async () => {
        const fn = new Spy()

        assert.throws(() => fn.lastCall, Error, 'Spied function has never been called')

        await fn('arg1', 'arg2')
        assert.deepEqual(fn.lastCall, ['arg1', 'arg2'])
      })

      test('get arguments by index', async () => {
        const fn = new Spy()

        assert.throws(() => fn.argumentsAt(2), Error, 'Spied function has not been called')

        await fn('call1Arg1')
        await fn('call2Arg1', 'call1Arg2')

        assert.deepEqual(fn.argumentsAt(0), ['call1Arg1'])
        assert.deepEqual(fn.argumentsAt(1), ['call2Arg1', 'call1Arg2'])

        assert.throws(() => fn.argumentsAt(2), Error, 'Spied function has not been called 3 times')
      })

      test('record every call argument when stubbed for fewer arguments', async () => {
        const fn = new Spy()
        fn.for('a').returns(1)

        await fn('a', 'b', 'c')

        assert.deepEqual(fn.calls, [['a', 'b', 'c']])
        assert.deepEqual(fn.lastCall, ['a', 'b', 'c'])
        assert.deepEqual(fn.theOnlyCall, ['a', 'b', 'c'])
        assert.deepEqual(fn.argumentsAt(0), ['a', 'b', 'c'])
      })
    })

    suite('stubbing', () => {
      test('stub return value', async () => {
        const fn = new Spy()

        fn.returns('result')
        assert.equal(await fn(), 'result')

        fn.returns('another result')
        assert.equal(await fn(), 'another result')
      })

      test('stub thrown error', async () => {
        const fn = new Spy()

        const error = new Error('oj vej')
        fn.fails(error)
        assert.equal(await callAndCatch(fn), error)

        const anotherError = new Error('oj vavoj')
        fn.fails(anotherError)
        assert.equal(await callAndCatch(fn), anotherError)
      })

      test('stub return value for exact arguments', async () => {
        const fn = new Spy()

        fn.for('arg1').returns('result for arg1')
        fn.for('arg1', 'arg2').returns('result for arg1, arg2')

        assert.equal(await fn('unknown'), undefined)
        assert.equal(await fn('arg1'), 'result for arg1')
        assert.equal(await fn('arg1', 'arg2'), 'result for arg1, arg2')
      })

      test('stub return value for a call that starts with the stubbed arguments', async () => {
        const fn = new Spy()

        fn.for('a').returns(1)

        assert.equal(await fn('a', 'b'), 1)
        assert.equal(await fn('b', 'a'), undefined)
      })

      test('prefer return value stubbed for the longest matching arguments', async () => {
        const fn = new Spy()

        fn.for('a').returns(1)
        fn.for('a', 'b').returns(2)

        assert.equal(await fn('a', 'b'), 2)
        assert.equal(await fn('a', 'c'), 1)
        assert.equal(await fn('a'), 1)
      })

      test('ignore return value stubbed for more arguments than the call has', async () => {
        const fn = new Spy()

        fn.for('a', 'b').returns(2)

        assert.equal(await fn('a'), undefined)
      })

      test('stub return value without arguments only for a call without arguments', async () => {
        const fn = new Spy()

        fn.for().returns(0)

        assert.equal(await fn(), 0)
        assert.equal(await fn('a'), undefined)
      })

      test('match object arguments by deep equality', async () => {
        const fn = new Spy()
        const signal = new AbortController().signal

        fn.for(['array', 'argument'], {dictionary: 'argument'}).returns('result for complex arguments')
        fn.for('orders', {offset: 0}).returns('page')

        assert.equal(await fn(['array', 'argument'], {dictionary: 'argument'}), 'result for complex arguments')
        assert.equal(await fn('orders', {offset: 0}, signal), 'page')
        assert.equal(await fn('orders', {offset: 10}, signal), undefined)
      })

      test('stub return value for arguments of any type', async () => {
        const fn = new Spy()
        const abortedController = new AbortController()
        abortedController.abort()
        const circular = {name: 'circular'}
        circular.self = circular

        fn.for('signal', new AbortController().signal).returns('not aborted')
        fn.for('signal', abortedController.signal).returns('aborted')
        fn.for(10n).returns('bigint')
        fn.for(circular).returns('circular')
        fn.forArg(1, 20n).returns('bigint at index')

        assert.equal(await fn('signal', new AbortController().signal), 'not aborted')
        assert.equal(await fn('signal', abortedController.signal), 'aborted')
        assert.equal(await fn(10n), 'bigint')
        assert.equal(await fn(circular), 'circular')
        assert.equal(await fn('irrelevant', 20n), 'bigint at index')
      })

      test('restub return value for the same arguments', async () => {
        const fn = new Spy()

        fn.for('a', {offset: 0}).returns(1)
        fn.for('a', {offset: 0}).returns(2)
        fn.forArg(0, 'b').returns(3)
        fn.forArg(0, 'b').returns(4)

        assert.equal(await fn('a', {offset: 0}), 2)
        assert.equal(await fn('b'), 4)
      })

      test('stub return value for argument at index', async () => {
        const fn = new Spy()

        fn.forArg(0, 'arg1').returns('result for first arg arg1')
        fn.forArg(1, 'arg2').returns('result for second arg arg2')
        fn.forArg(0, ['complex', 'arg']).returns('result for first of complex arguments')
        fn.forArg(0, 'falsyResult').returns(null)

        assert.equal(await fn('arg1', 'irrelevant'), 'result for first arg arg1')
        assert.equal(await fn('irrelevant', 'arg2'), 'result for second arg arg2')
        assert.equal(await fn('arg1', 'arg2'), 'result for first arg arg1')
        assert.equal(await fn(['complex', 'arg'], ['irrelevant']), 'result for first of complex arguments')
        assert.equal(await fn('falsyResult', 'irrelevant'), null)
      })

      test('call fake function with call arguments', async () => {
        const fakeFn = new FunctionSpy()
        const fn = new Spy(fakeFn)

        await fn('call1Arg1')
        await fn('call2Arg1', 'call1Arg2')

        assert.deepEqual(fakeFn.calls, [
          ['call1Arg1'],
          ['call2Arg1', 'call1Arg2'],
        ])
      })

      test('return fake function result', async () => {
        const fakeFn = new FunctionSpy()
        const fn = new Spy(fakeFn)

        fakeFn.returns('result')
        assert.equal(await fn(), 'result')

        fakeFn.returns('another result')
        assert.equal(await fn(), 'another result')
      })
    })

    suite('precedence', () => {
      test('prefer for over forArg', async () => {
        const fn = new Spy(() => 'fake result')
        fn.for('arg').returns('for result')
        fn.forArg(0, 'arg').returns('for arg result')
        fn.returns('return result')

        assert.equal(await fn('arg'), 'for result')
      })

      test('prefer forArg over returns', async () => {
        const fn = new Spy(() => 'fake result')
        fn.forArg(0, 'arg').returns('for arg result')
        fn.returns('return result')

        assert.equal(await fn('arg'), 'for arg result')
      })

      test('prefer returns over fake', async () => {
        const fn = new Spy(() => 'fake result')
        fn.returns('return result')

        assert.equal(await fn('arg'), 'return result')
      })

      test('call fake function even when its result is overridden', async () => {
        const fakeFn = new FunctionSpy()
        const fn = new Spy(fakeFn)
        fn.returns('overridden result')
        fakeFn.returns('result')

        assert.equal(await fn(), 'overridden result')
        assert(fakeFn.called)
      })

      test('fall back to fake', async () => {
        const fn = new Spy(() => 'fake result')

        assert.equal(await fn('arg'), 'fake result')
      })

      test('fall back to forArg, returns and fake in order when stubbed arguments do not match', async () => {
        const fn = new Spy(() => 'fake result')
        fn.for('a', 'b').returns('for result')
        assert.equal(await fn('a', 'c'), 'fake result')

        fn.returns('return result')
        assert.equal(await fn('a', 'c'), 'return result')

        fn.forArg(1, 'c').returns('for arg result')
        assert.equal(await fn('a', 'c'), 'for arg result')
        assert.equal(await fn('a', 'b', 'c'), 'for result')
      })
    })
  })

  suite('AsyncFunctionSpy only', () => {
    test('return a promise', async () => {
      const fn = new AsyncFunctionSpy()
      fn.returns('result')

      const result = fn()

      assert.instanceOf(result, Promise)
      assert.equal(await result, 'result')
    })

    test('reject instead of throwing when failing', async () => {
      const fn = new AsyncFunctionSpy()
      const error = new Error('oj vej')
      fn.fails(error)

      const result = fn()

      assert.instanceOf(result, Promise)
      assert.equal(await result.catch(rejection => rejection), error)
    })

    test('defer promise resolution', async () => {
      let result0
      let result1
      const fn = new AsyncFunctionSpy()
      const execute = async () => {
        result0 = await fn()
        result1 = await fn()
      }

      fn.defer()
      execute()
      assert.equal(result0, undefined)
      assert.equal(result1, undefined)

      await fn.resolve(0, 'result 0')
      assert.equal(result0, 'result 0')
      assert.equal(result1, undefined)

      await fn.resolve(1, 'result 1')
      assert.equal(result1, 'result 1')
    })

    test('defer promise rejection', async () => {
      let error0
      let error1
      const expectedError0 = new Error('oj vej')
      const expectedError1 = new Error('oj vavoj')
      const fn = new AsyncFunctionSpy()
      const execute = async () => {
        try {
          await fn()
        } catch (error) {
          error0 = error
        }
        try {
          await fn()
        } catch (error) {
          error1 = error
        }
      }

      fn.defer()
      execute()
      assert.equal(error0, undefined)
      assert.equal(error1, undefined)

      await fn.reject(0, expectedError0)
      assert.equal(error0, expectedError0)
      assert.equal(error1, undefined)

      await fn.reject(1, expectedError1)
      assert.equal(error1, expectedError1)
    })
  })
})

// a sync spy throws, an async one rejects: both end up as the returned error
const callAndCatch = async (fn, ...args) => {
  try {
    await fn(...args)
  } catch (error) {
    return error
  }
}
