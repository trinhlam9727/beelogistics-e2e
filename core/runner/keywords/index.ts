import { Registry } from '../core/registry';
import { click, close, input, open, select, tickKw, untickKw } from './actions';
import { check } from './check';

export function buildRegistry(): Registry {
  return new Registry()
    .register(open)
    .register(input)
    .register(select)
    .register(tickKw)
    .register(untickKw)
    .register(click)
    .register(close)
    .register(check);
}
