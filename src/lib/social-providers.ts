export const socialProviders = [
  { id: 'google', name: 'Google', icon: '/google.svg' },
  { id: 'github', name: 'GitHub', icon: '/github.svg' },
] as const;
export type SocialProvider = (typeof socialProviders)[number];
