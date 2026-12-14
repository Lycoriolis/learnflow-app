// Admin authentication service - client-side only
import { getAuth, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { queryDocuments } from '$lib/firebase/databaseUtils'; // Removed getDocument
import { doc, getDoc } from 'firebase/firestore'; // Added doc, getDoc
import { db } from '$lib/firebase'; // Added db
import { secureFetch } from '$lib/utils/secureFetch';

/**
 * Checks if a user is an admin
 * @param userId The user ID to check
 * @returns Promise<boolean> True if the user is an admin
 */
export async function isUserAdmin(userId: string): Promise<boolean> {
  try {
    const userDocRef = doc(db, 'users', userId);
    const userDocSnap = await getDoc(userDocRef);
    if (userDocSnap.exists()) {
      const userData = userDocSnap.data();
      // Check if the user has admin role
      return userData.role === 'admin';
    }
    return false;
  } catch (error) {
    console.error('Error checking admin status:', error);
    return false;
  }
}

/**
 * Login as admin
 * @param email Admin email
 * @param password Admin password
 * @returns Promise with the user credentials
 */
export async function adminLogin(email: string, password: string) {
  const auth = getAuth();
  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);

    // Verify this user is actually an admin
    const isAdmin = await isUserAdmin(userCredential.user.uid);

    if (!isAdmin) {
      // Sign out if not an admin
      await signOut(auth);
      throw new Error('User is not authorized as an admin');
    }

    // Exchange fresh Firebase ID token for a server-verified HttpOnly session cookie
    const idToken = await userCredential.user.getIdToken(true);
    const sessionResponse = await secureFetch<{ authenticated?: boolean; error?: string }>(
      '/api/admin/session',
      {
        method: 'POST',
        body: JSON.stringify({ idToken })
      }
    );

    if (
      sessionResponse.error ||
      sessionResponse.status < 200 ||
      sessionResponse.status >= 300
    ) {
      await signOut(auth);
      throw new Error(
        sessionResponse.data?.error ||
          sessionResponse.error ||
          'Failed to establish admin session'
      );
    }

    return userCredential;
  } catch (error) {
    console.error('Admin login failed:', error);
    throw error;
  }
}

/**
 * Logout admin user: revoke server session cookie and sign out Firebase client
 */
export async function adminLogout(): Promise<void> {
  const auth = getAuth();
  try {
    await secureFetch('/api/admin/session', {
      method: 'DELETE'
    });
  } finally {
    await signOut(auth);
  }
}

/**
 * Get all admin users - client-safe implementation
 * This uses client-side Firebase SDK functions
 * @returns Promise with array of admin users
 */
export async function getAdminUsers() {
  try {
    return await queryDocuments(
      'users',
      [{ field: 'role', operator: '==', value: 'admin' }]
    );
  } catch (error) {
    console.error('Error fetching admin users:', error);
    throw error;
  }
}

/**
 * Check if email is in allowed admin emails list
 * @param email Email to check
 * @returns Boolean indicating if the email is allowed
 */
export function isAllowedAdminEmail(email: string): boolean {
  const allowedEmails = (import.meta.env.VITE_ADMIN_EMAILS || '').split(',');
  return allowedEmails.includes(email.toLowerCase());
}