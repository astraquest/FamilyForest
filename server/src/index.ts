import { Server } from "socket.io";
import { buildApp } from "./app.js";
import { env } from "./config.js";
import { verifyAccessToken } from "./lib/auth.js";
import { db } from "./db/index.js";
import { startWorkers } from "./workers/index.js";
import { streamReply } from "./services/chat.js";
import { getTreeForUser } from "./services/access.js";

const app = await buildApp();
const io = new Server(app.server, {
  cors: { origin: env.allowedOrigins },
});

app.io = io;
const workers = startWorkers(io);

io.use((socket, next) => {
  try {
    const token = socket.handshake.auth.token as string | undefined;
    if (!token) {
      return next(new Error("Missing token"));
    }

    socket.data.user = verifyAccessToken(token);
    return next();
  } catch (error) {
    return next(error as Error);
  }
});

io.on("connection", (socket) => {
  const user = socket.data.user as { id: string };
  socket.join(`user:${user.id}`);

  socket.on("chat:message", async (payload) => {
    try {
      const treeId = payload?.treeId as string;
      const message = payload?.message as string;
      const tree = await getTreeForUser(treeId, user.id, true);
      await streamReply({
        socket,
        subjectName: tree.subject_name,
        treeId,
        userMessage: message,
      });
    } catch (error) {
      socket.emit("chat:error", {
        message: error instanceof Error ? error.message : "Chat failed.",
      });
    }
  });
});

await app.listen({
  host: "0.0.0.0",
  port: env.PORT,
});

const shutdown = async () => {
  await Promise.allSettled([workers.storyWorker.close(), workers.mediaWorker.close()]);
  await io.close();
  await app.close();
  await db.end();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
