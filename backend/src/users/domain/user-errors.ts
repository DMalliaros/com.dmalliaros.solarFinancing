export class DuplicateUsernameError extends Error {
  constructor() {
    super('Username already exists');
    this.name = 'DuplicateUsernameError';
  }
}

export class DuplicateEmailError extends Error {
  constructor() {
    super('Email already exists');
    this.name = 'DuplicateEmailError';
  }
}
