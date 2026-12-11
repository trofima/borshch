import deepEqual from 'deep-eql'
import {Deferred} from '../events/deferred.js'

class ExtensibleFunction extends Function {
  constructor(func) {
    return Object.setPrototypeOf(func, new.target.prototype)
  }
}

class FunctionSpyContext {
  callArguments = []
  callCount = 0
  returnValue = undefined
  error = undefined
  argumentsStubs = []
  argumentAtIndexStubs = []

  addCall(args) {
    this.callCount++
    this.callArguments.push(args)
  }
}

class AsyncFunctionSpyContext extends FunctionSpyContext {
  deferred = false
  deferredCalls = []
}

class BaseFunctionSpy extends ExtensibleFunction {
  constructor(spy, context) {
    super(spy)
    this.#context = context
  }

  get calls() {return this.#context.callArguments}
  get called() {return Boolean(this.#context.callCount)}
  get callCount() {return this.#context.callCount}

  get theOnlyCall() {
    const {length} = this.#context.callArguments
    if (length === 0)
      throw new Error('Spied function has never been called')
    if (length > 1)
      throw new Error(`Spied function should have been called once. Called ${length} times instead`)
    return this.#context.callArguments.at(0)
  }

  get lastCall() {
    const {length} = this.#context.callArguments
    if (length === 0)
      throw new Error('Spied function has never been called')
    return this.#context.callArguments.at(-1)
  }

  returns(value) {
    this.#context.returnValue = value
    return this
  }

  fails(error) {
    this.#context.error = error
    return this
  }

  argumentsAt(index) {
    const args = this.#context.callArguments.at(index)
    if (!args)
      throw new Error(`Spied function has not been called${index === 0 ? '' : ` ${index + 1} times`}`)
    return args
  }

  for(...args) {
    const stub = findOrAddStub(this.#context.argumentsStubs, args)
    return {
      returns: (value) => (stub.value = value),
    }
  }

  forArg(index, value) {
    const stub = findOrAddStub(this.#context.argumentAtIndexStubs, [index, value])
    return {
      returns: (returnValue) => (stub.value = returnValue),
    }
  }

  #context
}

export class FunctionSpy extends BaseFunctionSpy {
  constructor(fake) {
    const context = new FunctionSpyContext()

    function spy(...args) {
      context.addCall(args)
      if (context.error) throw context.error
      return execute(context, args, fake)
    }

    super(spy, context)
  }
}

export class AsyncFunctionSpy extends BaseFunctionSpy {
  constructor(fake) {
    const context = new AsyncFunctionSpyContext()

    function spy(...args) {
      const deferred = new Deferred()

      context.addCall(args)
      if (context.deferred) context.deferredCalls.push(deferred)
      else if (context.error) deferred.reject(context.error)
      else deferred.resolve(execute(context, args, fake))

      return deferred.promise
    }

    super(spy, context)

    this.#context = context
  }

  defer() {
    this.#context.deferred = true
  }

  async resolve(index, value) {
    const deferredReturn = new Deferred()
    setImmediate(() => {
      const deferredCall = this.#context.deferredCalls.at(index)
      if (!deferredCall) throw new Error(`Function was not called at ${index}`)
      deferredCall.resolve(value)
      deferredReturn.resolve()
    })
    return deferredReturn.promise
  }

  async reject(index, error) {
    const deferredFail = new Deferred()
    setImmediate(() => {
      const deferredCall = this.#context.deferredCalls.at(index)
      if (!deferredCall) throw new Error(`Function was not called at ${index}`)
      deferredCall.reject(error)
      deferredFail.resolve()
    })
    return deferredFail.promise
  }

  #context
}

const execute = (context, args, fake) => {
  const fakeResult = fake?.(...args)
  return getReturnValueForArgsPrefix(context, args)
    ?? getReturnValueForOneOfArgs(context, args)
    ?? context.returnValue
    ?? fakeResult
}

// stubbing the same arguments again replaces the stubbed value
const findOrAddStub = (stubs, key) => {
  const existing = stubs.find(stub => deepEqual(stub.key, key))
  if (existing) return existing
  const stub = {key, value: undefined}
  stubs.push(stub)
  return stub
}

// the longest stubbed arguments the call starts with win, so an exact match beats a shorter one;
// no stubbed arguments match only a call without arguments, so for() is not a catch-all
const getReturnValueForArgsPrefix = (context, args) => {
  let longest
  for (const stub of context.argumentsStubs)
    if (stub.value !== undefined && stub.value !== null
      && (!longest || stub.key.length > longest.key.length)
      && callStartsWith(args, stub.key))
      longest = stub
  return longest?.value
}

const callStartsWith = (args, stubbedArgs) =>
  stubbedArgs.length <= args.length
  && (stubbedArgs.length > 0 || args.length === 0)
  && stubbedArgs.every((stubbedArg, index) => deepEqual(stubbedArg, args[index]))

const getReturnValueForOneOfArgs = (context, args) => {
  for (const [index, arg] of args.entries()) {
    const stub = context.argumentAtIndexStubs.find(stub => deepEqual(stub.key, [index, arg]))
    if (stub) return stub.value
  }
}
