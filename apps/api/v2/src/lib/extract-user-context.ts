function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export interface RequestWithUserContext {
  user?: unknown;
  organizationId?: unknown;
  team?: unknown;
}

export interface UserContext {
  userId?: string;
  userEmail?: string;
  organizationId?: string;
  teamId?: string;
  userOrgId?: string;
}

export function extractUserContext(request: RequestWithUserContext): UserContext {
  const context: UserContext = {};

  if (isObject(request.user)) {
    const { id, email, profiles } = request.user;
    if (id !== undefined && id !== null) {
      context.userId = String(id);
    }
    if (typeof email === "string") {
      context.userEmail = email;
    }
    if (Array.isArray(profiles) && isObject(profiles[0]) && profiles[0].organizationId) {
      context.userOrgId = String(profiles[0].organizationId);
    }
  }

  if (typeof request.organizationId === "number" && request.organizationId) {
    context.organizationId = String(request.organizationId);
  }

  if (isObject(request.team) && request.team.id !== undefined && request.team.id !== null) {
    context.teamId = String(request.team.id);
  }

  return context;
}
