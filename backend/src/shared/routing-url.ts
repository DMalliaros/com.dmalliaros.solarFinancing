export class RoutingURL {
  static readonly V1 = '1';

  static readonly health = {
    v1: {
      root: 'health',
    },
  };

  static readonly notes = {
    v1: {
      root: 'notes',
    },
  };

  static readonly users = {
    v1: {
      root: 'users',
    },
  };

  static readonly auth = {
    v1: {
      root: 'auth',
    },
  };

  static readonly swagger = {
    root: 'api/docs',
  };
}
