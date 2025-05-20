import { InstanceDestroyedError } from '../errors';
import { observable, runInAction } from 'mobx';
import { Getter } from '../utils';
import { Subscription } from 'rxjs';
import { Module } from './Module';

interface PluginArgs<TState extends object, TConfig> {
  name: string;
  initialState: TState;
  config?: TConfig;
  parent: Module<any, any, any, any, any>;
}

export abstract class Plugin<TState extends object, TConfig> {
  private readonly parent: Module<any, any, any, any, any>;
  readonly name: string;
  readonly config?: TConfig;
  readonly unlisteners = new Map<string, (() => void) | Subscription>();
  private readonly initialState: TState;
  readonly state: TState;

  protected constructor(args: PluginArgs<TState, TConfig>) {
    this.parent = args.parent;
    this.name = args.name;
    this.config = args.config;
    this.initialState = args.initialState;
    this.state = observable(args.initialState);
  }

  public destroy() {
    this.unlisteners.forEach((fn) => {
      if (fn instanceof Subscription) {
        fn.unsubscribe();
      } else {
        fn();
      }
    });
    this.unlisteners.clear();
    runInAction(() => {
      for (const key in this.state) {
        (this.state as any)[key] = (this.initialState as any)[key];
      }
    });
    for (const key of Object.getOwnPropertyNames(Object.getPrototypeOf(this))) {
      const val = (this as any)[key];
      if (typeof val === 'function') {
        (this as any)[key] = () => {
          throw new InstanceDestroyedError();
        };
      }
    }
  }

  readonly _fullState: Getter<Plugin<any, any>['state']> = new Getter(() => {
    return this.state;
  });
}
