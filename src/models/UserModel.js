export class UserModel {
  constructor(data = null) { this.set(data); }
  set(data) {
    this.value = data ? {
      id: data.id,
      email: data.email,
      displayName: typeof data.displayName === 'string' ? data.displayName : '',
      username: typeof data.username === 'string' ? data.username : '',
      avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl : '',
    } : null;
  }
  get authenticated() { return Boolean(this.value?.id); }
  get label() {
    return this.value?.username?.trim() || this.value?.displayName?.trim() || this.value?.email || 'Modo invitado';
  }
}
