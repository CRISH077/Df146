import bcrypt from 'bcryptjs';
import { nanoid } from 'nanoid';

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

/**
 * NOTE: This is an in-memory store so the auth flow is fully testable
 * in this milestone. The project spec doesn't define a backend database
 * yet (client data is local-first), so this is intentionally swappable —
 * replace with a real persistence layer (e.g. SQLite/Postgres) behind the
 * same three methods once that decision is made.
 */
class AuthService {
  private users = new Map<string, UserRecord>(); // keyed by email

  async register(email: string, password: string): Promise<UserRecord> {
    if (this.users.has(email)) {
      throw new Error('EMAIL_TAKEN');
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user: UserRecord = {
      id: nanoid(),
      email,
      passwordHash,
      createdAt: new Date().toISOString(),
    };
    this.users.set(email, user);
    return user;
  }

  async validateCredentials(email: string, password: string): Promise<UserRecord> {
    const user = this.users.get(email);
    if (!user) {
      throw new Error('INVALID_CREDENTIALS');
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new Error('INVALID_CREDENTIALS');
    }
    return user;
  }

  findById(id: string): UserRecord | undefined {
    return [...this.users.values()].find((u) => u.id === id);
  }
}

export const authService = new AuthService();
