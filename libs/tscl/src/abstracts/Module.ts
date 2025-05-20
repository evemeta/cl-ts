import { InstanceDestroyedError } from '../errors';
import { observable } from 'mobx';
import { asListenerCreator, Getter, Logger } from '../utils';
import { Plugin } from './Plugin';
import { Subject, Subscription } from 'rxjs';
import { StateToPriorityLevels } from '../types/PriorityLevel';

interface ModuleArgs<TState extends object, TConfig, TData, TEvents, TActions> {
  name: string;
  initialState: TState;
  config: TConfig;
  data: new (...args: any[]) => TData;
  events: new (...args: any[]) => TEvents;
  actions: new (...args: any[]) => TActions;
  plugins?: (new (...args: any[]) => Plugin<any, any>)[];
  statePriority?: StateToPriorityLevels<object>;
  beforeSuper?: (that: any) => void;
}

interface ModuleState {
  plugins?: { [key: string]: Plugin<any, any>['state'] };
}

export abstract class Module<
  TState extends ModuleState | object,
  TConfig,
  TData,
  TEvents,
  TActions
> {
  // core values (different for each instance, implemented by Module class)
  readonly logger = new Logger();
  readonly name: string;
  readonly config: TConfig;
  readonly unlisteners = new Map<string, (() => void) | Subscription>();
  readonly statePriority?: StateToPriorityLevels<object>;
  private readonly initialState: TState;
  readonly state: TState;
  readonly data: TData;
  readonly events: TEvents;
  readonly actions: TActions;
  readonly plugins?: { [key: string]: Plugin<any, any> };

  protected constructor(
    args: ModuleArgs<TState, TConfig, TData, TEvents, TActions>
  ) {
    args.beforeSuper?.(this);
    this.name = args.name;
    this.config = args.config;
    this.initialState = args.initialState;
    this.statePriority = args.statePriority;
    this.state = observable(args.initialState);
    this.data = new args.data(this);
    this.events = new args.events(this);
    this.actions = new args.actions(this);
    this.plugins = (args.plugins || []).reduce((prev, curKey) => {
      const plugin = new curKey(this);
      const state = this.state as ModuleState;
      if (state.plugins === undefined) state.plugins = {};
      state.plugins[plugin.name] = plugin.state;
      return { ...prev, [plugin.name]: plugin };
    }, {} as { [key: string]: Plugin<any, any> });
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
    for (const key in this.plugins) {
      this.plugins[key].destroy();
    }
    // don't set the default state for destroyed modules - it is pointless + it is buggy
    // runInAction(() => {
    //   for (const key in this.state) {
    //     (this.state as any)[key] = (this.initialState as any)[key];
    //   }
    // });
    for (const key of Object.getOwnPropertyNames(Object.getPrototypeOf(this))) {
      const val = (this as any)[key];
      if (typeof val === 'function') {
        (this as any)[key] = () => {
          throw new InstanceDestroyedError();
        };
      }
    }
    for (const key of Object.getOwnPropertyNames(
      Object.getPrototypeOf(this.actions)
    )) {
      const val = (this.actions as any)[key];
      if (typeof val === 'function') {
        (this.actions as any)[key] = () => {
          throw new InstanceDestroyedError();
        };
      }
    }
  }
}

export abstract class ModuleActions<T extends Module<any, any, any, any, any>> {
  protected constructor(protected parent: T) {
    if (!parent.data) {
      throw new Error(`${parent.name}.data is not defined.`);
    }
    if (!parent.events) {
      throw new Error(`${parent.name}.events is not defined.`);
    }
  }
}

export abstract class ModuleEvents<T extends Module<any, any, any, any, any>> {
  readonly onError$ = new Subject<unknown>();

  protected constructor(protected parent: T) {
    if (!parent.data) {
      throw new Error(`${parent.name}.data is not defined.`);
    }
  }

  onError = asListenerCreator(this.onError$);
}

export abstract class ModuleData<T extends Module<any, any, any, any, any>> {
  protected constructor(protected parent: T) {}

  readonly _fullState: Getter<T['state']> = new Getter(() => this.parent.state);
}
