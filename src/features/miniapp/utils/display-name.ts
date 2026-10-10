export function displayName(user: {
  first_name?: string | null;
  username?: string | null;
  email?: string | null;
} | null | undefined): string {
  if (!user) return 'Pilot';
  if (user.first_name) return user.first_name;
  if (user.username) return user.username;
  if (user.email) {
    const local = user.email.split('@')[0] || '';
    const cleaned = local.replace(/[._-]+/g, ' ').trim();
    if (cleaned) {
      return cleaned
        .split(/\s+/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
    }
  }
  return 'Pilot';
}
