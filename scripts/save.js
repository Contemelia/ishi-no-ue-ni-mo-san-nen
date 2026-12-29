// Everything is kept in this browser and nowhere else. Every site on the same
// github.io address shares one store, so the names carry a prefix.

const PREFIX = 'ishi-no-ue:';

function read(name, fallback) {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + name)) ?? fallback;
  } catch {
    return fallback;
  }
}

function write(name, value) {
  try {
    localStorage.setItem(PREFIX + name, JSON.stringify(value));
  } catch {
    // Private windows may refuse. The sitting still works, it just isn't remembered.
  }
}

export class Save {
  /** With `temporary`, nothing is read or written; used when skipping about in time. */
  constructor(temporary = false) {
    this.temporary = temporary;
    this.runs = temporary ? {} : read('runs', {});
    this.found = temporary ? {} : read('found', {});
    this.settings = temporary ? {} : read('settings', {});
  }

  run(mode) {
    return this.runs[mode] ?? null;
  }

  keepRun(mode, run) {
    this.runs[mode] = run;
    if (!this.temporary) write('runs', this.runs);
  }

  dropRun(mode) {
    delete this.runs[mode];
    if (!this.temporary) write('runs', this.runs);
  }

  /** Returns true the first time an ending is found. */
  find(id) {
    if (this.found[id]) return false;
    this.found[id] = true;
    if (!this.temporary) write('found', this.found);
    return true;
  }

  set(name, value) {
    this.settings[name] = value;
    if (!this.temporary) write('settings', this.settings);
  }
}
