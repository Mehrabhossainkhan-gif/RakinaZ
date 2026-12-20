const routes = [];
let started = false;

function compilePattern(pattern) {
  if (typeof pattern !== "string" || !pattern.startsWith("/")) {
    throw new TypeError("Route patterns must be absolute paths starting with '/'.");
  }

  const names = [];
  const segments = pattern.split("/").slice(1);
  const expression = segments.map((segment) => {
    if (segment.startsWith(":")) {
      const name = segment.slice(1);
      if (!name || names.includes(name)) {
        throw new TypeError("Route parameters must have unique, non-empty names.");
      }
      names.push(name);
      return "([^/]+)";
    }

    return segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  });

  return {
    names,
    expression: new RegExp(`^/${expression.join("/")}/?$`),
  };
}

export function registerRoute(pattern, handler) {
  if (typeof handler !== "function") {
    throw new TypeError("Route handler must be a function.");
  }

  const compiled = compilePattern(pattern);
  routes.push({ ...compiled, handler });
}

function currentPath() {
  const hashPath = window.location.hash.slice(1);
  return hashPath.startsWith("/") ? hashPath : "/search";
}

function matchRoute(path) {
  for (const route of routes) {
    const match = route.expression.exec(path);
    if (!match) continue;

    try {
      const params = Object.fromEntries(
        route.names.map((name, index) => [name, decodeURIComponent(match[index + 1])]),
      );
      return { handler: route.handler, params };
    } catch {
      return null;
    }
  }

  return null;
}

function renderCurrentRoute() {
  const match = matchRoute(currentPath());
  if (match) {
    match.handler(match.params);
    return;
  }

  window.dispatchEvent(new CustomEvent("route:not-found"));
}

export function navigate(path) {
  if (typeof path !== "string" || !path.startsWith("/")) {
    throw new TypeError("Navigation paths must be absolute paths starting with '/'.");
  }

  const nextHash = `#${path}`;
  if (window.location.hash === nextHash) {
    renderCurrentRoute();
    return;
  }

  window.location.hash = nextHash;
}

export function start() {
  if (started) return;
  started = true;
  window.addEventListener("hashchange", renderCurrentRoute);
  renderCurrentRoute();
}
