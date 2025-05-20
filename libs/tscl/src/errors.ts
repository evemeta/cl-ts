export class InstanceDestroyedError extends Error {
  constructor() {
    super('Instance has been destroyed and can no longer be used');
    this.name = 'InstanceDestroyed';
    // Important Note: The line Object.setPrototypeOf(this, InstanceDestroyedError.prototype);
    // is required due to TypeScript transpiling classes down to an ES5 constructor
    // function pattern. Without this line, instanceof checks would fail because the
    // prototype chain is disrupted by this transformation.
    // This line fixes the prototype chain.
    Object.setPrototypeOf(this, InstanceDestroyedError.prototype);
  }
}

export class ActionCallError extends Error {
  constructor(message?: string) {
    super(message);
    this.name = 'ActionCallError';
    Object.setPrototypeOf(this, ActionCallError.prototype);
  }
}
