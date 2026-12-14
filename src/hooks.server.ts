// hooks.server.ts - Server-side only hooks
import type { Handle } from '@sveltejs/kit';
import { sequence } from '@sveltejs/kit/hooks';
import { csrfProtect } from './routes/api/csrfMiddleware.server.js';
import { authMiddleware, requireAuth } from './routes/api/authMiddleware.server.js';

// Define API routes that require authentication
const authRequiredPaths = [
  '/api/score',
  '/api/recommendations',
  '/api/activities',
  '/api/progress',
  '/api/users',
  '/api/topic'
];

const READ_ONLY_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function isMutatingForumRequest(path: string, method: string): boolean {
  const isForumApiRoute = path === '/api/forum' || path.startsWith('/api/forum/');
  return isForumApiRoute && !READ_ONLY_METHODS.has(method.toUpperCase());
}

// Chain middleware functions based on route
export const handle: Handle = async ({ event, resolve }) => {
  // For API routes 
  if (event.url.pathname.startsWith('/api')) {
    // Get base route without query parameters
    const path = event.url.pathname;
    
    // For protected API routes and mutating forum routes, apply authentication check after CSRF
    if (
      authRequiredPaths.some(route => path.startsWith(route)) ||
      isMutatingForumRequest(path, event.request.method)
    ) {
      // Apply sequence of middlewares: first CSRF, then require authentication
      return sequence(csrfProtect, requireAuth)({ event, resolve });
    }
    
    // For other API routes like CSRF token refresh or public forum reads, apply CSRF + optional auth
    return sequence(csrfProtect, authMiddleware)({ event, resolve });
  }
  
  // For non-API routes, just pass through
  return resolve(event);
};