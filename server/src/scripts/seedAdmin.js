import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { loadEnv } from '../config/env.js';
import { User } from '../models/User.js';
import { hashPassword } from '../services/authService.js';
import { validateEmail, validateName, validatePassword } from '../validators/authValidator.js';

export function parseAdminEnv(source = process.env) {
  const name = validateName(source.ADMIN_NAME, 'ADMIN_NAME');
  const email = validateEmail(source.ADMIN_EMAIL, 'ADMIN_EMAIL');
  const password = validatePassword(source.ADMIN_PASSWORD, 'ADMIN_PASSWORD');

  return { name, email, password };
}

export async function provisionAdmin(source = process.env) {
  const config = loadEnv(source);
  if (!config.mongoUri) {
    throw new Error('MONGODB_URI is required to provision an admin user.');
  }

  const { name, email, password } = parseAdminEnv(source);

  await connectDatabase(config.mongoUri);

  try {
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      if (existingUser.role === 'admin') {
        console.log(
          JSON.stringify({
            level: 'info',
            event: 'admin_already_exists',
            email: existingUser.email,
            timestamp: new Date().toISOString(),
          })
        );
        return { created: false, userId: String(existingUser._id), email: existingUser.email };
      }

      throw new Error(
        `Cannot provision admin: email "${email}" is already registered with role "${existingUser.role}".`
      );
    }

    const passwordHash = await hashPassword(password);
    const adminUser = await User.create({
      name,
      email,
      passwordHash,
      role: 'admin',
      isActive: true,
    });

    console.log(
      JSON.stringify({
        level: 'info',
        event: 'admin_provisioned',
        userId: String(adminUser._id),
        email: adminUser.email,
        role: adminUser.role,
        timestamp: new Date().toISOString(),
      })
    );

    return { created: true, userId: String(adminUser._id), email: adminUser.email };
  } finally {
    await disconnectDatabase();
  }
}

const isDirectExecution = process.argv[1] && process.argv[1].endsWith('seedAdmin.js');
if (isDirectExecution) {
  provisionAdmin().catch((error) => {
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'admin_provisioning_failed',
        message: error.message,
        timestamp: new Date().toISOString(),
      })
    );
    process.exit(1);
  });
}
