export class UserModel {
  constructor(data = null) { this.set(data); }
  set(data) {
    this.value = data ? {
      id: data.id,
      email: data.email,
      displayName: typeof data.displayName === 'string' ? data.displayName : '',
      username: typeof data.username === 'string' ? data.username : '',
      avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl : '',
      firstName: typeof data.firstName === 'string' ? data.firstName : '',
      lastName: typeof data.lastName === 'string' ? data.lastName : '',
      bio: typeof data.bio === 'string' ? data.bio : '',
      jobTitle: typeof data.jobTitle === 'string' ? data.jobTitle : '',
      company: typeof data.company === 'string' ? data.company : '',
      websiteUrl: typeof data.websiteUrl === 'string' ? data.websiteUrl : '',
      socialUrl: typeof data.socialUrl === 'string' ? data.socialUrl : '',
      phoneCountryCode: typeof data.phoneCountryCode === 'string' ? data.phoneCountryCode : '+57',
      phoneNumber: typeof data.phoneNumber === 'string' ? data.phoneNumber : '',
      phoneVerifiedAt: typeof data.phoneVerifiedAt === 'string' ? data.phoneVerifiedAt : null,
      country: typeof data.country === 'string' ? data.country : '',
      city: typeof data.city === 'string' ? data.city : '',
      address: typeof data.address === 'string' ? data.address : '',
      timezone: typeof data.timezone === 'string' ? data.timezone : 'America/Bogota',
      preferredLanguage: typeof data.preferredLanguage === 'string' ? data.preferredLanguage : 'es',
      notifications: data.notifications && typeof data.notifications === 'object' ? { ...data.notifications } : { email_security: true, email_account_activity: true, email_product_updates: false, push_security: false, push_account_activity: false, push_product_updates: false, sms_security: false, sms_account_activity: false, sms_product_updates: false },
    } : null;
  }
  get authenticated() { return Boolean(this.value?.id); }
  get label() {
    return this.value?.username?.trim() || this.value?.displayName?.trim() || this.value?.email || 'Modo invitado';
  }
}
