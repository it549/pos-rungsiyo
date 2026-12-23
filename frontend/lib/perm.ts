import type { AuthUser, Permission } from "./types";

// Mirrors backend hasPerm(): admins can do everything, everyone else needs
// the named right.
export const isAdmin = (user: AuthUser | undefined): boolean => user?.role === "admin";

export function can(user: AuthUser | undefined, perm: Permission): boolean {
  if (!user) return false;
  if (isAdmin(user)) return true;
  return user.permissions.includes(perm);
}
