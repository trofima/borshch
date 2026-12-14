export class Atom {
  static of(initialValue, {withHistory = false} = {}) {
    return new Atom(initialValue, {withHistory})
  }

  static init(atom, initialValue) {
    assertAtom(atom, 'Atom.init can init only atoms')
    return atom.init(initialValue)
  }

  static reset(atom) {
    assertAtom(atom, 'Atom.reset can reset only atoms')
    return atom.reset()
  }

  static get(atom, getFromValue = (value) => value, ...args) {
    assertAtom(atom, 'Atom.get can get value only from atoms')
    return atom.get(getFromValue, ...args)
  }

  static at(atom, index) {
    assertAtom(atom, 'Atom.at can get value by index only from atoms')
    return atom.at(index)
  }

  static undo(atom) {
    assertAtom(atom, 'Atom.undo can undo only atoms')
    return atom.undo()
  }

  static redo(atom) {
    assertAtom(atom, 'Atom.redo can redo only atoms')
    return atom.redo()
  }

  static update(atom, update, ...updates) {
    assertAtom(atom, 'Atom.update can update only atoms')
    return atom.update(update, ...updates)
  }

  static subscribe(atom, subscriber) {
    assertAtom(atom, 'Atom.subscribe can subscribe only to atoms')
    return atom.subscribe(subscriber)
  }

  static unsubscribe(atom, subscriber) {
    assertAtom(atom, 'Atom.unsubscribe can unsubscribe only from atoms')
    return atom.unsubscribe(subscriber)
  }

  static view(atom, map) {
    assertAtom(atom, 'Atom.view can view only atoms')
    return atom.view(map)
  }

  constructor(initialValue, {withHistory = false} = {}) {
    this.#initialize(initialValue)
    if (withHistory) this.#initializeHistory()
  }

  init = (initialValue) => {
    if (this.#initialValue !== undefined) throw new Error('Atom.init: atom value is already initialized')
    this.#initialize(initialValue)
    return this.get()
  }

  reset = () => {
    this.#value = this.#initialValue
    if (this.#history) this.#initializeHistory()
    return this.get()
  }

  get = (getFromValue = (value) => value, ...args) => {
    const value = this.#history
      ? this.#getFromHistory()
      : this.#value
    return getFromValue(value, ...args)
  }

  at = (index) => {
    this.#assertHistoryEnabled('at')
    return this.#getFromHistory(index)
  }

  update = (applyChanges, ...changes) => {
    if (this.#history) this.#history = History.addEntry(this.#history, [applyChanges, changes])
    const nextValue = this.#transitionToNext(applyChanges, changes)
    return nextValue
  }

  undo = () => {
    this.#assertHistoryEnabled('undo')
    if (!History.hasPreviousEntry(this.#history)) throw new Error('Atom.undo: no more changes to undo')
    this.#history = History.back(this.#history)
    const historyCursor = History.getCursor(this.#history)
    const nextValue = this.#transition(() => this.#replayHistory(historyCursor))
    return nextValue
  }

  redo = () => {
    this.#assertHistoryEnabled('redo')
    if (!History.hasNextEntry(this.#history)) throw new Error('Atom.redo: no more changes to redo')
    this.#history = History.forward(this.#history)
    const [applyChanges, changes] = History.getEntry(this.#history)
    const nextValue = this.#transitionToNext(applyChanges, changes)
    return nextValue
  }

  subscribe = (subscriber) => {
    this.#subscribers.add(subscriber)
    return () => this.unsubscribe(subscriber)
  }

  unsubscribe = (subscriber) => {
    this.#subscribers.delete(subscriber)
  }

  view = (map = (value) => value) => {
    return new AtomView(this, map)
  }

  #initialValue
  #value
  #history
  #subscribers = new Set()

  #initialize = (initialValue) => {
    this.#value = Object.freeze(initialValue)
    this.#initialValue = Object.freeze(initialValue)
  }

  #initializeHistory = () => {
    this.#history = History.make({entries: [[() => this.#initialValue, [undefined]]]})
  }

  #getFromHistory = (index = History.getCursor(this.#history)) => {
    if (!History.hasEntry(this.#history, index)) throw new Error(`Atom.get: history entry at index ${index} does not exist`)
    if (History.isAtCursor(this.#history, index)) return this.#value
    const value = this.#replayHistory(index)
    return value
  }

  #changeValue = (value, applyChanges, changes) => {
    return Object.freeze(applyChanges(value, ...changes))
  }

  #assertHistoryEnabled = (forbiddenAction) => {
    if (!this.#history) throw new Error(`Atom.${forbiddenAction}: history is not enabled`)
  }

  #replayHistory = (to) => {
    const value = History.getEntries(this.#history, 0, to)
      .reduce((acc, [applyChanges, changes]) => this.#changeValue(acc, applyChanges, changes), undefined)
    return value
  }

  #transitionToNext = (applyChanges, changes) => {
    const nextValue = this.#transition((previousValue) => this.#changeValue(previousValue, applyChanges, changes))
    return nextValue
  }

  #transition = (changeValue) => {
    const previousValue = this.#value
    const nextValue = changeValue(previousValue)
    this.#value = nextValue
    for (const subscriber of this.#subscribers) subscriber(nextValue, previousValue)
    return nextValue
  }
}

// Read-only view of an atom: exposes only get, subscribe and unsubscribe.
// The derived value is cached by the identity of the atom's value, and the view
// subscribes to the atom only while it has subscribers of its own.
class AtomView {
  constructor(atom, map) {
    this.#atom = atom
    this.#map = map
  }

  get = (getFromValue = (value) => value, ...args) => {
    return getFromValue(this.#derive(this.#atom.get()), ...args)
  }

  subscribe = (subscriber) => {
    this.#subscribers.add(subscriber)
    if (this.#subscribers.size === 1) this.#atom.subscribe(this.#notify)
    return () => this.unsubscribe(subscriber)
  }

  unsubscribe = (subscriber) => {
    if (!this.#subscribers.delete(subscriber)) return
    if (this.#subscribers.size === 0) this.#atom.unsubscribe(this.#notify)
  }

  #atom
  #map
  #subscribers = new Set()
  #hasCache = false
  #cachedValue
  #cachedDerived

  // Checked on every call, not only on notification: init and reset change
  // the atom's value without notifying subscribers.
  #derive = (value) => {
    if (this.#hasCache && this.#cachedValue === value) return this.#cachedDerived
    const derived = this.#map(value)
    this.#cachedValue = value
    this.#cachedDerived = derived
    this.#hasCache = true
    return derived
  }

  #notify = (nextValue, previousValue) => {
    const previousDerived = this.#hasCache && this.#cachedValue === previousValue
      ? this.#cachedDerived
      : this.#map(previousValue)
    const derived = this.#derive(nextValue)
    for (const subscriber of this.#subscribers) subscriber(derived, previousDerived)
  }
}

const assertAtom = (maybeAtom, errorDescription) => {
  if (!(maybeAtom instanceof Atom))
    throw new Error(`${errorDescription}. Got '${maybeAtom.constructor.name}' instead`)
}

const History = {
  make: ({entries = [], cursor = entries.length - 1} = {}) => ({entries, cursor}),
  getCursor: ({cursor}) => cursor,
  getEntries: ({entries}, from = 0, to) => entries.slice(from, to + 1),
  getEntry: ({entries, cursor}) => entries.at(cursor),
  hasEntry: ({entries}, index) => index in entries,
  hasPreviousEntry: ({cursor}) => cursor > 0,
  hasNextEntry: ({cursor, entries}) => cursor < entries.length - 1,
  isAtCursor: ({cursor}, index) => cursor === index,
  addEntry: ({entries, cursor, ...rest}, entry) => ({
    ...rest,
    entries: [...entries.slice(0, cursor + 1), entry],
    cursor: cursor + 1,
  }),
  back: ({cursor, ...rest}) => ({...rest, cursor: cursor - 1}),
  forward: ({cursor, ...rest}) => ({...rest, cursor: cursor + 1}),
}
