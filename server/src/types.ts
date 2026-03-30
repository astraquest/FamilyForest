import type { FastifyReply, FastifyRequest } from "fastify";
import type { Server as SocketIOServer } from "socket.io";

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
}

declare module "fastify" {
  interface FastifyRequest {
    user: AuthUser | null;
  }

  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    io?: SocketIOServer;
  }
}
