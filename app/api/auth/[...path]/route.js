import { auth } from '../../../../lib/auth/server.js';

export const { GET, POST, PUT, PATCH, DELETE } = auth.handler();
