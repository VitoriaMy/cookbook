import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_PROFILE } from '../src/domain/account.js';
import { emptyIngredients } from '../src/domain/ingredients.js';
import { categories, decodeState, initialState } from '../src/domain/planner.js';
import { closeDueOrderShares } from '../src/domain/orderShares.js';

export function createStorage(directory) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  function read(name) {
    try {
      return readFileSync(join(directory, name), 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      return null;
    }
  }
  function write(name, data) {
    const path = join(directory, name);
    const temporary = `${path}.tmp`;
    writeFileSync(temporary, JSON.stringify(data), { mode: 0o600 });
    renameSync(temporary, path);
  }
  const repository = {
    read() {
      const raw = read('table.json');
      const state = raw ? decodeState(raw) : initialState();
      state.categories = categories(state);
      state.ingredients ??= emptyIngredients();
      if (closeDueOrderShares(state)) write('table.json', state);
      return state;
    },
    mutate(callback) {
      const state = this.read();
      const result = callback(state);
      state.categories = categories(state);
      write('table.json', state);
      return result;
    },
  };
  return {
    repository,
    readAccount: () =>
      JSON.parse(read('account.json')) ?? { profile: { ...DEFAULT_PROFILE }, token: '' },
    saveAccount: (account) => write('account.json', account),
  };
}
